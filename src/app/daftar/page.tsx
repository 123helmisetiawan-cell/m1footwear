"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Checkbox, Field, Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { SectionHeading } from "@/components/ui/section-heading";
import { useToast } from "@/components/ui/toast";
import { authClient } from "@/lib/auth-client";

const registerSchema = z.object({
  name: z.string().trim().min(1, "Nama wajib diisi.").max(100),
  email: z.string().trim().email("Format email tidak valid."),
  password: z.string().min(8, "Kata sandi minimal 8 karakter.").max(128),
  consent: z.literal(true, {
    message: "Anda harus menyetujui Kebijakan Privasi & Syarat Ketentuan.",
  }),
});

export default function DaftarPage() {
  const router = useRouter();
  const { notify } = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = registerSchema.safeParse({ name, email, password, consent });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Data pendaftaran tidak valid.");
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const res = await authClient.signUp.email({
        name: parsed.data.name,
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (res.error) {
        setError(res.error.message ?? "Pendaftaran gagal.");
        return;
      }

      notify({
        tone: "success",
        title: "Akun Berhasil Dibuat",
        description: "Silakan masuk menggunakan email dan kata sandi Anda.",
      });
      router.push("/masuk");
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
        eyebrow="Akun Baru"
        title="Daftar Akun M1"
        lead="Buat akun M1 Footwear untuk menyimpan wishlist, alamat pengiriman, dan memantau riwayat pesanan Anda."
      />

      <form
        onSubmit={handleSubmit}
        noValidate
        className="mt-8 max-w-md space-y-5 border border-border bg-surface p-6 md:p-8"
      >
        <Field id="reg-name" label="Nama Lengkap" required>
          <Input
            id="reg-name"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>

        <Field id="reg-email" label="Email" required>
          <Input
            id="reg-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>

        <Field
          id="reg-password"
          label="Kata Sandi"
          required
          hint="Minimal 8 karakter."
        >
          <PasswordInput
            id="reg-password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>

        <Checkbox
          id="reg-consent"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          label={
            <>
              Saya menyetujui{" "}
              <Link href="/kebijakan-privasi" className="underline underline-offset-2">
                Kebijakan Privasi
              </Link>{" "}
              dan{" "}
              <Link href="/syarat-ketentuan" className="underline underline-offset-2">
                Syarat & Ketentuan
              </Link>
              .
            </>
          }
        />

        {error ? (
          <p role="alert" className="text-xs text-danger">
            {error}
          </p>
        ) : null}

        <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
          Buat Akun
        </Button>

        <p className="text-xs text-muted">
          Sudah punya akun?{" "}
          <Link href="/masuk" className="underline underline-offset-4 hover:text-accent">
            Masuk di sini
          </Link>
        </p>
      </form>
    </Container>
  );
}
