"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { z } from "zod";
import {
  BRAND_META,
  FOOTER_COLUMNS,
} from "@/components/layout/navigation-config";
import { Button } from "@/components/ui/button";
import { Checkbox, Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

const newsletterSchema = z.object({
  email: z.string().trim().email("Masukkan alamat email yang valid."),
  consent: z.literal(true, {
    message: "Anda harus menyetujui kebijakan privasi untuk berlangganan.",
  }),
});

export function SiteFooter() {
  const { notify } = useToast();
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatusMessage(null);

    const parsed = newsletterSchema.safeParse({ email, consent });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Input tidak valid.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: parsed.data.email,
          consent: true,
          source: "footer",
        }),
      });
      const data = (await res.json()) as { message?: string; error?: string };

      if (res.ok) {
        setEmail("");
        setConsent(false);
        setStatusMessage(data.message ?? "Berhasil mendaftar newsletter.");
        notify({
          tone: "success",
          title: "Newsletter Terdaftar",
          description: data.message,
        });
      } else {
        const msg = data.error ?? "Gagal mendaftarkan email.";
        setError(msg);
        notify({
          tone: res.status === 503 ? "warning" : "danger",
          title: res.status === 503 ? "Layanan Belum Tersedia" : "Gagal Mendaftar",
          description: msg,
        });
      }
    } catch {
      setError("Terjadi gangguan jaringan saat mengirim permintaan.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="border-t border-border-strong bg-surface-inverse pb-[calc(3.75rem+env(safe-area-inset-bottom))] text-inverse lg:pb-0">
      <div className="mx-auto max-w-[90rem] px-4 py-14 sm:px-6 md:py-20 lg:px-10">
        <div className="grid gap-12 lg:grid-cols-12">
          {/* Brand manifesto + Newsletter */}
          <div className="lg:col-span-5">
            <p className="font-serif text-3xl font-semibold tracking-[0.14em] text-inverse">
              {BRAND_META.name}
            </p>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-inverse-muted">
              Jelajahi koleksi sepatu M1 Footwear melalui katalog dan informasi produk yang tersedia.
            </p>
            <address className="mt-3 max-w-sm not-italic text-xs leading-relaxed text-inverse-muted">
              Wonosobo, Jawa Tengah, Indonesia
              <br />
              <a
                href="mailto:m1footwear@gmail.com"
                className="underline underline-offset-2 transition-colors hover:text-inverse"
              >
                m1footwear@gmail.com
              </a>
            </address>

            <form
              onSubmit={handleSubmit}
              noValidate
              className="mt-8 max-w-md border-t border-inverse/20 pt-6"
            >
              <p className="text-[11px] font-semibold tracking-[0.2em] text-inverse uppercase">
                Newsletter
              </p>
              <p className="mt-2 text-xs leading-relaxed text-inverse-muted">
                Dapatkan informasi rilis koleksi terbaru M1. Kami hanya mengirim
                email dengan persetujuan eksplisit Anda.
              </p>

              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                <label htmlFor="footer-newsletter-email" className="sr-only">
                  Alamat email newsletter
                </label>
                <Input
                  id="footer-newsletter-email"
                  type="email"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Alamat email Anda"
                  autoComplete="email"
                  hasError={Boolean(error)}
                />
                <Button
                  type="submit"
                  variant="accent"
                  size="md"
                  loading={submitting}
                >
                  Daftar
                </Button>
              </div>

              <div className="mt-3">
                <Checkbox
                  id="footer-newsletter-consent"
                  checked={consent}
                  className="text-inverse-muted"
                  onChange={(event) => {
                    setConsent(event.target.checked);
                    if (error) setError(null);
                  }}
                  label={
                    <>
                      Saya menyetujui{" "}
                      <Link
                        href="/kebijakan-privasi"
                        className="underline underline-offset-2 hover:text-inverse"
                      >
                        Kebijakan Privasi
                      </Link>{" "}
                      dan menerima pembaruan dari {BRAND_META.fullName}.
                    </>
                  }
                />
              </div>

              {error ? (
                <p role="alert" className="mt-2.5 text-xs text-[#f3b4b8]">
                  {error}
                </p>
              ) : null}

              {statusMessage ? (
                <p role="status" className="mt-2.5 text-xs text-[#b8e4c9]">
                  {statusMessage}
                </p>
              ) : null}
            </form>
          </div>

          {/* Link columns */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 lg:col-span-7">
            {FOOTER_COLUMNS.map((col) => (
              <div key={col.heading}>
                <h2 className="text-[11px] font-semibold tracking-[0.2em] text-inverse-muted uppercase">
                  {col.heading}
                </h2>
                <ul className="mt-4 flex flex-col gap-2.5">
                  {col.links.map((link) => (
                    <li key={`${col.heading}-${link.href}`}>
                      <Link
                        href={link.href}
                        className="editorial-link text-sm text-inverse transition-colors hover:text-inverse-muted"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-3 border-t border-inverse/20 pt-6 text-xs text-inverse-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 {BRAND_META.fullName}. Seluruh hak dilindungi.</p>
          <p className="tracking-wide">
            {BRAND_META.locale} · Rupiah ({BRAND_META.currency})
          </p>
        </div>
      </div>
    </footer>
  );
}
