"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useCart } from "@/components/cart/cart-context";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { formatIdr } from "@/lib/currency";

export function CartPageClient() {
  const { cart, loading, dbUnavailable, updateQty, removeItem } = useCart();
  const { notify } = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleQtyChange = async (itemId: string, nextQty: number) => {
    setBusyId(itemId);
    const result = await updateQty(itemId, nextQty);
    setBusyId(null);
    if (!result.ok) {
      notify({
        tone: "danger",
        title: "Stok Terbatas",
        description: result.message,
      });
    }
  };

  const handleRemove = async (itemId: string) => {
    setBusyId(itemId);
    const result = await removeItem(itemId);
    setBusyId(null);
    if (!result.ok) {
      notify({
        tone: "danger",
        title: "Gagal Menghapus",
        description: result.message,
      });
    }
  };

  if (loading && cart.items.length === 0) {
    return <p className="mt-8 text-sm text-subtle">Memuat keranjang...</p>;
  }

  if (cart.items.length === 0) {
    return (
      <div className="mt-8">
        <EmptyState
          eyebrow={dbUnavailable ? "Layanan Terbatas" : "Keranjang Kosong"}
          title="Belum ada produk di keranjang Anda"
          description={
            dbUnavailable
              ? "Layanan penyimpanan keranjang sedang tidak tersedia saat ini. Silakan coba beberapa saat lagi atau telusuri katalog kami."
              : "Mulai dari koleksi sneakers, formal, atau running M1 Footwear."
          }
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
    <div className="mt-8 grid gap-10 lg:grid-cols-12">
      <div className="lg:col-span-8">
        <div className="mb-4 flex justify-end">
          <ButtonLink href="/katalog" variant="secondary" size="sm">
            Lanjut Belanja
          </ButtonLink>
        </div>
        <ul className="divide-y divide-border border-y border-border">
          {cart.items.map((item) => (
            <li
              key={item.id}
              className="flex flex-col gap-4 py-6 sm:flex-row sm:items-center"
            >
              <div className="relative h-28 w-22 shrink-0 overflow-hidden border border-border bg-surface-muted">
                {item.imageUrl ? (
                  <Image
                    src={item.imageUrl}
                    alt={item.productName}
                    fill
                    sizes="88px"
                    className="object-cover"
                  />
                ) : null}
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-[11px] tracking-[0.16em] text-subtle uppercase">
                  {item.categoryName} · {item.sku}
                </p>
                <Link
                  href={`/produk/${item.productSlug}`}
                  className="font-serif text-2xl font-medium text-foreground hover:text-accent"
                >
                  {item.productName}
                </Link>
                <p className="mt-1 text-xs text-muted">
                  Warna {item.colorName} · EU {item.euSize} · Stok tersedia:{" "}
                  {item.availableStock}
                </p>
                <p className="mt-2 text-sm font-medium text-foreground tabular-nums">
                  {formatIdr(item.finalUnitPriceIdr)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center border border-border bg-surface">
                  <button
                    type="button"
                    aria-label={`Kurangi jumlah ${item.productName}`}
                    disabled={busyId === item.id}
                    onClick={() => void handleQtyChange(item.id, item.quantity - 1)}
                    className="h-9 w-9 cursor-pointer text-sm hover:bg-surface-muted disabled:opacity-40"
                  >
                    −
                  </button>
                  <span
                    aria-live="polite"
                    className="min-w-9 text-center text-xs font-medium tabular-nums"
                  >
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    aria-label={`Tambah jumlah ${item.productName}`}
                    disabled={
                      busyId === item.id || item.quantity >= item.availableStock
                    }
                    onClick={() => void handleQtyChange(item.id, item.quantity + 1)}
                    className="h-9 w-9 cursor-pointer text-sm hover:bg-surface-muted disabled:opacity-40"
                  >
                    +
                  </button>
                </div>

                <p
                  aria-live="polite"
                  className="min-w-24 text-right text-sm font-medium text-foreground tabular-nums"
                >
                  {formatIdr(item.lineTotalIdr)}
                </p>

                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busyId === item.id}
                  onClick={() => void handleRemove(item.id)}
                >
                  Hapus
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <aside className="lg:col-span-4">
        <div className="border border-border bg-surface p-6">
          <h2 className="border-b border-border pb-3 font-serif text-2xl font-medium">
            Ringkasan Keranjang
          </h2>
          <dl className="mt-4 space-y-2.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">Subtotal ({cart.totalQuantity} item)</dt>
              <dd className="tabular-nums">{formatIdr(cart.subtotalIdr)}</dd>
            </div>
            {cart.discountIdr > 0 ? (
              <div className="flex justify-between text-success">
                <dt>Diskon Produk</dt>
                <dd className="tabular-nums">−{formatIdr(cart.discountIdr)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between">
              <dt className="text-muted">Ongkir</dt>
              <dd className="text-xs text-subtle">Dihitung saat checkout</dd>
            </div>
            <div className="flex justify-between border-t border-border pt-3 font-medium">
              <dt>Estimasi Sementara</dt>
              <dd className="tabular-nums">{formatIdr(cart.totalIdr)}</dd>
            </div>
          </dl>

          <p className="mt-4 text-xs leading-relaxed text-subtle">
            Total akhir, diskon voucher, ongkos kirim, dan ketersediaan stok
            divalidasi otomatis saat Anda membuat pesanan.
          </p>

          <ButtonLink
            href="/checkout"
            variant="primary"
            size="lg"
            className="mt-6 w-full"
          >
            Lanjut ke Checkout
          </ButtonLink>
        </div>
      </aside>
    </div>
  );
}
