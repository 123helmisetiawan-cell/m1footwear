"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useCart } from "@/components/cart/cart-context";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Field, Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { SectionHeading } from "@/components/ui/section-heading";
import { useToast } from "@/components/ui/toast";
import { authClient, useSession } from "@/lib/auth-client";

export default function MasukPage() {
  const router = useRouter();
  const { refresh } = useCart();
  const { notify } = useToast();
  const { data: existingSession, isPending: sessionPending, refetch: refetchSession } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (sessionPending || !existingSession?.user) return;
    const roleKey = (existingSession.user as typeof existingSession.user & {
      roleKey?: string;
    }).roleKey;
    if (roleKey === "ADMIN" || roleKey === "SUPER_ADMIN") {
      router.replace("/admin/dashboard");
      router.refresh();
    }
  }, [existingSession, router, sessionPending]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await authClient.signIn.email({
        email: email.trim(),
        password,
      });

       if (res.error) {
         setError(res.error.message ?? "Email atau kata sandi tidak sesuai.");
         return;
       }

       // Sinkronkan sesi client setelah sign-in agar cookie terbaca
       await refetchSession();

       // Gabungkan keranjang tamu ke keranjang akun secara otomatis
      try {
        const mergeRes = await fetch("/api/cart/merge", { method: "POST" });
        if (mergeRes.ok) {
          const mergeData = (await mergeRes.json()) as {
            merged?: boolean;
            adjustments?: Array<{
              requestedQuantity: number;
              finalQuantity: number;
              reason: string;
            }>;
          };
          if (mergeData.adjustments && mergeData.adjustments.length > 0) {
            notify({
              tone: "warning",
              title: "Keranjang Disesuaikan ke Stok",
              description: `${mergeData.adjustments.length} item keranjang tamu disesuaikan atau dihapus karena stok berubah.`,
            });
          }
        }
      } catch {
        // Jangan blokir login bila merge gagal sementara
      }

      await refresh();
      let isAdmin = false;
      try {
         const sessionRes = await fetch("/api/admin/session", { cache: "no-store", credentials: "include" });
        const sessionData = (await sessionRes.json()) as {
          isAdmin?: boolean;
          roleKey?: "ADMIN" | "SUPER_ADMIN" | "CUSTOMER";
        };
        isAdmin =
          sessionRes.ok &&
          (sessionData.isAdmin === true ||
            sessionData.roleKey === "ADMIN" ||
            sessionData.roleKey === "SUPER_ADMIN");
      } catch {
        isAdmin = false;
      }
      router.push(isAdmin ? "/admin/dashboard" : "/akun");
      router.refresh();
    } catch {
      setError("Layanan autentikasi belum aktif atau terjadi gangguan jaringan.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container size="narrow" className="py-14 md:py-20">
      <SectionHeading
        as="h1"
        eyebrow="Akun Pelanggan"
        title="Masuk ke M1 Footwear"
        lead="Akses riwayat pesanan, wishlist tersimpan, dan keranjang lintas perangkat."
      />

      <form
        onSubmit={handleSubmit}
        noValidate
        className="mt-8 max-w-md space-y-5 border border-border bg-surface p-6 md:p-8"
      >
        <Field id="login-email" label="Email" required>
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Alamat email Anda"
          />
        </Field>

        <Field id="login-password" label="Kata Sandi" required>
          <PasswordInput
            id="login-password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>

        {error ? (
          <p role="alert" className="text-xs text-danger">
            {error}
          </p>
        ) : null}

        <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
          Masuk
        </Button>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-muted">
          <Link href="/lupa-password" className="underline underline-offset-4 hover:text-accent">
            Lupa kata sandi?
          </Link>
          <Link href="/daftar" className="underline underline-offset-4 hover:text-accent">
            Buat akun baru
          </Link>
        </div>
      </form>
    </Container>
  );
}
