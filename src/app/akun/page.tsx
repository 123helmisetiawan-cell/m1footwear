"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeading } from "@/components/ui/section-heading";
import { authClient, useSession } from "@/lib/auth-client";

export default function AkunPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();

  useEffect(() => {
    if (isPending || !session?.user) return;
    const roleKey = (session.user as typeof session.user & {
      roleKey?: string;
    }).roleKey;
    if (roleKey === "ADMIN" || roleKey === "SUPER_ADMIN") {
      router.replace("/admin/dashboard");
      router.refresh();
    }
  }, [isPending, router, session]);

  const handleSignOut = async () => {
    await authClient.signOut();
    router.push("/");
    router.refresh();
  };

  if (isPending) {
    return (
      <Container className="py-14">
        <p className="text-sm text-subtle">Memeriksa sesi akun...</p>
      </Container>
    );
  }

  if (!session?.user) {
    return (
      <Container size="narrow" className="py-14 md:py-20">
        <SectionHeading
          as="h1"
          eyebrow="Akun"
          title="Masuk ke Akun Anda"
          lead="Kelola pesanan, wishlist, dan profil pelanggan M1 Footwear."
        />
        <div className="mt-8">
          <EmptyState
            eyebrow="Belum Masuk"
            title="Sesi pelanggan tidak ditemukan"
            description="Masuk untuk melihat riwayat pesanan akun Anda, atau gunakan halaman Lacak Pesanan jika Anda berbelanja sebagai tamu."
            action={
              <div className="flex flex-wrap gap-3">
                <ButtonLink href="/masuk" variant="primary" size="md">
                  Masuk
                </ButtonLink>
                <ButtonLink href="/daftar" variant="secondary" size="md">
                  Daftar Akun
                </ButtonLink>
                <ButtonLink href="/lacak-pesanan" variant="ghost" size="md">
                  Lacak Pesanan Tamu
                </ButtonLink>
              </div>
            }
          />
        </div>
      </Container>
    );
  }

  return (
    <Container className="py-10 md:py-14">
      <SectionHeading
        as="h1"
        eyebrow="Akun Pelanggan"
        title={`Halo, ${session.user.name}`}
        lead={session.user.email}
      />

      <div className="mt-8 grid gap-6 md:grid-cols-3">
        <Link
          href="/akun/pesanan"
          className="border border-border bg-surface p-6 transition-colors hover:border-border-strong"
        >
          <h2 className="font-serif text-2xl font-medium">Riwayat Pesanan</h2>
          <p className="mt-2 text-xs text-muted">
            Lihat status pembayaran, nomor resi, ajukan retur, atau tulis ulasan terverifikasi.
          </p>
        </Link>

        <Link
          href="/wishlist"
          className="border border-border bg-surface p-6 transition-colors hover:border-border-strong"
        >
          <h2 className="font-serif text-2xl font-medium">Wishlist</h2>
          <p className="mt-2 text-xs text-muted">
            Akses daftar sepatu favorit yang Anda simpan di akun.
          </p>
        </Link>

        <Link
          href="/keranjang"
          className="border border-border bg-surface p-6 transition-colors hover:border-border-strong"
        >
          <h2 className="font-serif text-2xl font-medium">Keranjang</h2>
          <p className="mt-2 text-xs text-muted">
            Periksa item keranjang dan lanjutkan ke checkout.
          </p>
        </Link>
      </div>

      <div className="mt-10 border-t border-border pt-6">
        <Button variant="secondary" size="md" onClick={() => void handleSignOut()}>
          Keluar dari Akun
        </Button>
      </div>
    </Container>
  );
}
