"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeading } from "@/components/ui/section-heading";
import { formatIdr } from "@/lib/currency";

const ORDER_STATUS_LABELS: Record<string, string> = {
  MENUNGGU_PEMBAYARAN: "Menunggu Pembayaran",
  DIBAYAR: "Dibayar",
  DIPROSES: "Diproses",
  DIKIRIM: "Dikirim",
  SELESAI: "Selesai",
  DIBATALKAN: "Dibatalkan",
  KEDALUWARSA: "Kedaluwarsa",
};

interface OrderListItem {
  id: string;
  orderNumber: string;
  status: string;
  totalIdr: number;
  createdAt: string;
  _count: { items: number };
}

export default function RiwayatPesananPage() {
  const [orders, setOrders] = useState<OrderListItem[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "unauth" | "no_db">(
    "loading"
  );

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const res = await fetch("/api/orders", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (res.status === 503) {
          setState("no_db");
          return;
        }
        if (res.status === 401) {
          setState("unauth");
          return;
        }
        if (res.ok) {
          const data = (await res.json()) as { orders?: OrderListItem[] };
          setOrders(data.orders ?? []);
          setState("ready");
        }
      } catch {
        if (!controller.signal.aborted) setState("no_db");
      }
    })();
    return () => controller.abort();
  }, []);

  return (
    <Container className="py-10 md:py-14">
      <Breadcrumb
        items={[
          { label: "Beranda", href: "/" },
          { label: "Akun", href: "/akun" },
          { label: "Riwayat Pesanan" },
        ]}
      />
      <div className="mt-6">
        <SectionHeading
          as="h1"
          eyebrow="Pesanan"
          title="Riwayat Pesanan"
          lead="Daftar transaksi yang terkait dengan akun Anda."
        />
      </div>

      {state === "loading" ? (
        <p className="mt-8 text-sm text-subtle">Memuat pesanan...</p>
      ) : state === "no_db" ? (
        <div className="mt-8">
          <EmptyState
            eyebrow="Layanan Terbatas"
            title="Riwayat pesanan sedang tidak tersedia"
            description="Layanan data pesanan sedang tidak dapat diakses saat ini. Silakan coba beberapa saat lagi."
          />
        </div>
      ) : state === "unauth" ? (
        <div className="mt-8">
          <EmptyState
            eyebrow="Autentikasi Diperlukan"
            title="Silakan masuk untuk melihat riwayat pesanan"
            description="Berbelanja sebagai tamu? Gunakan tautan bertoken di halaman Lacak Pesanan."
            action={
              <div className="flex gap-3">
                <ButtonLink href="/masuk" variant="primary" size="md">
                  Masuk
                </ButtonLink>
                <ButtonLink href="/lacak-pesanan" variant="secondary" size="md">
                  Lacak Pesanan Tamu
                </ButtonLink>
              </div>
            }
          />
        </div>
      ) : orders.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            eyebrow="Kosong"
            title="Belum ada pesanan tercatat"
            description="Pesanan yang Anda buat melalui checkout akan muncul di sini."
            action={
              <ButtonLink href="/katalog" variant="primary" size="md">
                Mulai Belanja
              </ButtonLink>
            }
          />
        </div>
      ) : (
        <ul className="mt-8 divide-y divide-border border-y border-border">
          {orders.map((order) => (
            <li
              key={order.id}
              className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <Link
                  href={`/pesanan/${order.orderNumber}`}
                  className="font-serif text-2xl font-medium text-foreground hover:text-accent"
                >
                  {order.orderNumber}
                </Link>
                <p className="mt-1 text-xs text-subtle">
                  {new Date(order.createdAt).toLocaleDateString("id-ID")} ·{" "}
                  {order._count.items} item
                </p>
              </div>
              <div className="flex items-center gap-4">
                <Badge variant="outline">
                  {ORDER_STATUS_LABELS[order.status] ?? order.status}
                </Badge>
                <span className="text-sm font-medium tabular-nums">
                  {formatIdr(order.totalIdr)}
                </span>
                <ButtonLink
                  href={`/pesanan/${order.orderNumber}`}
                  variant="secondary"
                  size="sm"
                >
                  Detail
                </ButtonLink>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Container>
  );
}
