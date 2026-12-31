"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Field, Input } from "@/components/ui/input";
import { SectionHeading } from "@/components/ui/section-heading";

export default function LupaPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/request-password-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          redirectTo: "/reset-password",
        }),
      });
      if (res.status === 503) {
        setError("Layanan autentikasi/email belum dikonfigurasi di server.");
        return;
      }
      setMessage(
        "Jika email terdaftar, tautan pengaturan ulang kata sandi telah dikirim ke inbox Anda."
      );
    } catch {
      setError("Terjadi gangguan jaringan.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container size="narrow" className="py-14 md:py-20">
      <SectionHeading
        as="h1"
        eyebrow="Pemulihan Akun"
        title="Lupa Kata Sandi"
        lead="Masukkan email akun Anda untuk menerima tautan pengaturan ulang kata sandi."
      />

      <form
        onSubmit={handleSubmit}
        className="mt-8 max-w-md space-y-5 border border-border bg-surface p-6 md:p-8"
      >
        <Field id="fp-email" label="Email Terdaftar" required>
          <Input
            id="fp-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Alamat email Anda"
          />
        </Field>

        {error ? <p role="alert" className="text-xs text-danger">{error}</p> : null}
        {message ? <p role="status" className="text-xs text-success">{message}</p> : null}

        <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
          Kirim Tautan Reset
        </Button>
        <p className="text-xs text-muted">
          <Link href="/masuk" className="underline underline-offset-4 hover:text-accent">
            Kembali ke halaman masuk
          </Link>
        </p>
      </form>
    </Container>
  );
}
