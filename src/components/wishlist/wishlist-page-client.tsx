"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { formatIdr } from "@/lib/currency";

interface WishlistItemDTO {
  id: string;
  productId: string;
  productName: string;
  productSlug: string;
  categoryName: string;
  basePriceIdr: number;
  imageUrl: string | null;
}

export function WishlistPageClient() {
  const [items, setItems] = useState<WishlistItemDTO[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "unauth" | "no_db">(
    "loading"
  );

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const res = await fetch("/api/wishlist", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (res.status === 503) {
          setStatus("no_db");
          return;
        }
        if (res.status === 401) {
          setStatus("unauth");
          return;
        }
        if (res.ok) {
          const data = (await res.json()) as { items?: WishlistItemDTO[] };
          setItems(data.items ?? []);
          setStatus("ready");
        }
      } catch {
        if (!controller.signal.aborted) {
          setStatus("no_db");
        }
      }
    })();
    return () => controller.abort();
  }, []);

  const handleRemove = async (productId: string) => {
    const res = await fetch(`/api/wishlist/${encodeURIComponent(productId)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      const data = (await res.json()) as { items?: WishlistItemDTO[] };
      setItems(data.items ?? []);
    }
  };

  if (status === "loading") {
    return <p className="mt-8 text-sm text-subtle">Memuat wishlist...</p>;
  }

  if (status === "no_db") {
    return (
      <div className="mt-8">
        <EmptyState
          eyebrow="Layanan Terbatas"
          title="Wishlist sedang tidak tersedia"
          description="Layanan wishlist belum dapat diakses saat ini. Silakan coba beberapa saat lagi atau jelajahi katalog."
          action={
            <ButtonLink href="/katalog" variant="primary" size="md">
              Kembali ke Katalog
            </ButtonLink>
          }
        />
      </div>
    );
  }

  if (status === "unauth") {
    return (
      <div className="mt-8">
        <EmptyState
          eyebrow="Autentikasi Diperlukan"
          title="Masuk untuk melihat wishlist tersimpan"
          description="Wishlist disimpan aman per akun pelanggan sehingga dapat diakses lintas perangkat."
          action={
            <ButtonLink href="/katalog" variant="primary" size="md">
              Jelajahi Katalog
            </ButtonLink>
          }
        />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mt-8">
        <EmptyState
          eyebrow="Wishlist Kosong"
          title="Belum ada produk favorit"
          description="Klik tombol Simpan ke Wishlist pada halaman detail produk untuk menyimpan siluet pilihan Anda."
          action={
            <ButtonLink href="/katalog" variant="primary" size="md">
              Jelajahi Katalog
            </ButtonLink>
          }
        />
      </div>
    );
  }

  return (
    <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <article
          key={item.id}
          className="flex flex-col border border-border bg-surface"
        >
          <Link
            href={`/produk/${item.productSlug}`}
            className="relative aspect-[3/4] overflow-hidden border-b border-border bg-surface-muted"
          >
            {item.imageUrl ? (
              <Image
                src={item.imageUrl}
                alt={item.productName}
                fill
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                className="object-cover"
              />
            ) : null}
          </Link>
          <div className="flex flex-1 flex-col p-5">
            <p className="text-[11px] tracking-[0.16em] text-subtle uppercase">
              {item.categoryName}
            </p>
            <Link
              href={`/produk/${item.productSlug}`}
              className="mt-1 font-serif text-xl font-medium hover:text-accent"
            >
              {item.productName}
            </Link>
            <p className="mt-2 text-sm font-medium tabular-nums">
              {formatIdr(item.basePriceIdr)}
            </p>
            <div className="mt-auto flex gap-2 pt-4">
              <ButtonLink
                href={`/produk/${item.productSlug}`}
                variant="primary"
                size="sm"
                className="flex-1"
              >
                Pilih Ukuran
              </ButtonLink>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void handleRemove(item.productId)}
              >
                Hapus
              </Button>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
