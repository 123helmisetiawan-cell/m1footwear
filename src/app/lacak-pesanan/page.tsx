"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Field, Input } from "@/components/ui/input";
import { SectionHeading } from "@/components/ui/section-heading";

export default function LacakPesananPage() {
  const router = useRouter();
  const [orderNumber, setOrderNumber] = useState("");
  const [token, setToken] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanOrder = orderNumber.trim().toUpperCase();
    const cleanToken = token.trim();

    if (!cleanOrder) {
      setError("Masukkan nomor pesanan Anda (contoh: M1-20261227-ABC123).");
      return;
    }

    setError(null);
    const qs = cleanToken ? `?token=${encodeURIComponent(cleanToken)}` : "";
    router.push(`/pesanan/${encodeURIComponent(cleanOrder)}${qs}`);
  };

  return (
    <Container size="narrow" className="py-14 md:py-20">
      <SectionHeading
        as="h1"
        eyebrow="Pesanan Tamu & Pelanggan"
        title="Lacak Pesanan"
        lead="Pesanan tamu dilacak secara aman menggunakan nomor pesanan dan token rahasia yang dikirim ke email Anda."
      />

      <form
        onSubmit={handleSubmit}
        className="mt-8 max-w-lg space-y-5 border border-border bg-surface p-6 md:p-8"
      >
        <Field id="trk-order" label="Nomor Pesanan" required>
          <Input
            id="trk-order"
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            placeholder="M1-20261227-XXXXXX"
          />
        </Field>

        <Field
          id="trk-token"
          label="Token Pelacakan (Wajib untuk pesanan tamu)"
          hint="Kosongkan jika Anda sudah masuk ke akun pemilik pesanan."
        >
          <Input
            id="trk-token"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Tempel token dari email..."
          />
        </Field>

        {error ? <p role="alert" className="text-xs text-danger">{error}</p> : null}

        <Button type="submit" variant="primary" size="lg" className="w-full">
          Lihat Status Pesanan
        </Button>
      </form>
    </Container>
  );
}
