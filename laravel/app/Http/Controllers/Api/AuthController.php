<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Account;
use App\Models\Session as AuthSession;
use App\Models\User;
use App\Models\Verification;
use App\Services\BetterAuthPasswordService;
use App\Services\BetterAuthSessionService;
use App\Services\TransactionalEmailService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    public function signUp(
        Request $request,
        BetterAuthPasswordService $passwords
    ): JsonResponse {
        $validator = Validator::make($request->all(), [
            'name' => ['required', 'string', 'min:1', 'max:100'],
            'email' => ['required', 'email', 'max:191'],
            'password' => ['required', 'string', 'min:8', 'max:128'],
            'phone' => ['nullable', 'string', 'max:191'],
        ]);

        if ($validator->fails()) {
            return $this->validationError($validator->errors()->first(), $validator->errors()->toArray());
        }

        $data = $validator->validated();
        $email = Str::lower(trim($data['email']));
        if (User::query()->where('email', $email)->exists()) {
            return response()->json([
                'code' => 'USER_ALREADY_EXISTS',
                'message' => 'Email sudah terdaftar.',
            ], 422);
        }

        $passwordHash = $passwords->hash($data['password']);
        $user = DB::transaction(function () use ($data, $email, $passwordHash): User {
            $user = new User;
            $user->setAttribute('name', trim($data['name']));
            $user->setAttribute('email', $email);
            $user->setAttribute('emailVerified', false);
            $user->setAttribute('phone', $data['phone'] ?? null);
            $user->setAttribute('roleKey', 'CUSTOMER');
            $user->setAttribute('marketingConsent', false);
            $user->setAttribute('analyticsConsent', false);
            $user->setAttribute('banned', false);
            $user->setAttribute('createdAt', now());
            $user->setAttribute('updatedAt', now());
            $user->save();

            $account = new Account;
            $account->setAttribute('accountId', $user->getKey());
            $account->setAttribute('providerId', 'credential');
            $account->setAttribute('userId', $user->getKey());
            $account->setAttribute('password', $passwordHash);
            $account->setAttribute('createdAt', now());
            $account->setAttribute('updatedAt', now());
            $account->save();

            return $user;
        });

        return response()->json([
            'token' => null,
            'user' => $this->userPayload($user),
        ]);
    }

    public function signIn(
        Request $request,
        BetterAuthPasswordService $passwords,
        BetterAuthSessionService $sessions
    ): JsonResponse {
        $validator = Validator::make($request->all(), [
            'email' => ['required', 'email', 'max:191'],
            'password' => ['required', 'string', 'max:128'],
        ]);

        if ($validator->fails()) {
            return $this->validationError($validator->errors()->first(), $validator->errors()->toArray());
        }

        $data = $validator->validated();
        $email = Str::lower(trim($data['email']));
        $account = Account::query()
            ->with('user.role.permissions.permission')
            ->where('providerId', 'credential')
            ->whereHas('user', static fn ($query) => $query->where('email', $email))
            ->first();
        $user = $account?->user;

        if (
            ! $user
            || $user->banned
            || $user->deletedAt !== null
            || ! $passwords->verify($data['password'], $account->password)
        ) {
            return response()->json([
                'code' => 'INVALID_EMAIL_OR_PASSWORD',
                'message' => 'Email atau kata sandi tidak sesuai.',
            ], 401);
        }

        $session = $sessions->createSession($user, $request);

        return response()->json([
            'redirect' => false,
            'user' => $this->userPayload($user),
        ])->withCookie($sessions->cookie($session->token));
    }

    public function signOut(Request $request, BetterAuthSessionService $sessions): JsonResponse
    {
        $sessions->revokeSession($request);

        return response()->json(['success' => true])
            ->withCookie($sessions->forgetCookie());
    }

    public function getSession(Request $request, BetterAuthSessionService $sessions): JsonResponse
    {
        $session = $request->attributes->get('better_auth.session');
        $user = $request->attributes->get('better_auth.user');
        if (! $session instanceof AuthSession || ! $user instanceof User) {
            return response()->json(null);
        }

        if ($session->updatedAt?->lt(now()->subDay())) {
            $session->setAttribute('expiresAt', now()->addDays(7));
            $session->setAttribute('updatedAt', now());
            $session->save();
        }

        $response = response()->json([
            'session' => [
                'id' => $session->getKey(),
                'expiresAt' => $session->expiresAt?->toISOString(),
                'createdAt' => $session->createdAt?->toISOString(),
                'updatedAt' => $session->updatedAt?->toISOString(),
                'userId' => $session->userId,
            ],
            'user' => $this->userPayload($user),
        ]);

        if ($session->wasChanged('expiresAt')) {
            $response->withCookie($sessions->cookie($session->token));
        }

        return $response;
    }

    public function requestPasswordReset(
        Request $request,
        TransactionalEmailService $emails
    ): JsonResponse {
        $validator = Validator::make($request->all(), [
            'email' => ['required', 'email', 'max:191'],
            'redirectTo' => ['nullable', 'string', 'max:2048'],
        ]);

        if ($validator->fails()) {
            return $this->validationError($validator->errors()->first(), $validator->errors()->toArray());
        }

        $email = Str::lower(trim($validator->validated()['email']));
        $user = User::query()->where('email', $email)->first();

        if ($user) {
            $token = Str::random(24);
            $verification = new Verification;
            $verification->setAttribute('identifier', 'reset-password:'.$token);
            $verification->setAttribute('value', $user->getKey());
            $verification->setAttribute('expiresAt', now()->addHour());
            $verification->setAttribute('createdAt', now());
            $verification->setAttribute('updatedAt', now());
            $verification->save();

            $resetUrl = rtrim((string) config('app.url'), '/')
                .'/reset-password?token='.rawurlencode($token);
            $emailContent = $emails->buildPasswordResetEmail(
                $user->name ?: 'Pelanggan M1',
                $resetUrl
            );
            $emails->send(
                $user->email,
                $emailContent['subject'],
                $emailContent['html'],
                $emailContent['text']
            );
        }

        return response()->json([
            'status' => true,
            'message' => 'Jika email terdaftar, tautan pengaturan ulang kata sandi telah dikirim.',
        ]);
    }

    public function resetPassword(
        Request $request,
        BetterAuthPasswordService $passwords
    ): JsonResponse {
        $validator = Validator::make($request->all(), [
            'token' => ['required', 'string', 'max:191'],
            'newPassword' => ['required', 'string', 'min:8', 'max:128'],
        ]);

        if ($validator->fails()) {
            return $this->validationError($validator->errors()->first(), $validator->errors()->toArray());
        }

        $data = $validator->validated();
        $passwordHash = $passwords->hash($data['newPassword']);
        $updated = DB::transaction(function () use ($data, $passwordHash): bool {
            $identifier = 'reset-password:'.$data['token'];
            $verification = Verification::query()
                ->where('identifier', $identifier)
                ->where('expiresAt', '>', now())
                ->lockForUpdate()
                ->first();

            if (! $verification) {
                return false;
            }

            $user = User::query()->find($verification->value);
            if (! $user) {
                return false;
            }

            $account = Account::query()
                ->where('providerId', 'credential')
                ->where('userId', $user->getKey())
                ->lockForUpdate()
                ->first();

            if (! $account) {
                $account = new Account;
                $account->setAttribute('accountId', $user->getKey());
                $account->setAttribute('providerId', 'credential');
                $account->setAttribute('userId', $user->getKey());
                $account->setAttribute('createdAt', now());
            }

            $account->setAttribute('password', $passwordHash);
            $account->setAttribute('updatedAt', now());
            $account->save();
            $verification->delete();

            return true;
        });

        if (! $updated) {
            return response()->json([
                'code' => 'INVALID_TOKEN',
                'message' => 'Token reset tidak valid atau telah kedaluwarsa.',
            ], 400);
        }

        return response()->json(['status' => true]);
    }

    /**
     * @param  array<string, array<int, string>>  $errors
     */
    private function validationError(string $message, array $errors): JsonResponse
    {
        return response()->json([
            'code' => 'VALIDATION_ERROR',
            'message' => $message,
            'errors' => $errors,
        ], 422);
    }

    /**
     * @return array<string, mixed>
     */
    private function userPayload(User $user): array
    {
        return [
            'id' => $user->getKey(),
            'name' => $user->name,
            'email' => $user->email,
            'emailVerified' => (bool) $user->emailVerified,
            'image' => $user->image,
            'phone' => $user->phone,
            'roleKey' => $user->role?->key ?? $user->roleKey,
            'marketingConsent' => (bool) $user->marketingConsent,
            'analyticsConsent' => (bool) $user->analyticsConsent,
            'createdAt' => $user->createdAt?->toISOString(),
            'updatedAt' => $user->updatedAt?->toISOString(),
        ];
    }
}
