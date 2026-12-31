"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Field } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { SectionHeading } from "@/components/ui/section-heading";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) {
      setError("Token reset tidak ditemukan pada tautan.");
      return;
    }
    if (newPassword.length < 8) {
      setError("Kata sandi baru minimal 8 karakter.");
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword, token }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { message?: string; error?: string };
        setError(data.message ?? data.error ?? "Token tidak valid atau kedaluwarsa.");
        return;
      }
      setSuccess(true);
    } catch {
      setError("Terjadi gangguan jaringan.");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="mt-8 max-w-md border border-border-strong bg-surface p-6">
        <p className="text-sm text-success">
          Kata sandi berhasil diperbarui. Silakan masuk dengan kata sandi baru Anda.
        </p>
        <Link
          href="/masuk"
          className="mt-4 inline-block text-xs font-medium uppercase underline underline-offset-4"
        >
          Menuju Halaman Masuk
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-8 max-w-md space-y-5 border border-border bg-surface p-6 md:p-8"
    >
      <Field id="rp-password" label="Kata Sandi Baru" required hint="Minimal 8 karakter.">
        <PasswordInput
          id="rp-password"
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
        />
      </Field>

      {error ? <p role="alert" className="text-xs text-danger">{error}</p> : null}

      <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
        Simpan Kata Sandi Baru
      </Button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <Container size="narrow" className="py-14 md:py-20">
      <SectionHeading
        as="h1"
        eyebrow="Pemulihan Akun"
        title="Atur Ulang Kata Sandi"
      />
      <Suspense fallback={<p className="mt-6 text-sm text-subtle">Memuat...</p>}>
        <ResetPasswordForm />
      </Suspense>
    </Container>
  );
}
