"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type SummaryPeriod = "minggu" | "bulan" | "tahun";

interface DashboardSummary {
  period: SummaryPeriod;
  from: string;
  to: string;
  grossRevenueIdr: number;
  netRevenueIdr: number;
  refundsIdr: number;
  transactionCount: number;
  averageOrderValueIdr: number;
  statusCounts: Record<string, number>;
  salesSeries: Array<{ key: string; label: string; revenueIdr: number }>;
  bestSelling: Array<{ productName: string; productSlug: string; quantity: number }>;
  lowStock: Array<{
    productName: string;
    productSlug: string;
    color: string;
    size: string;
    available: number;
    threshold: number;
  }>;
  pendingNotifications: number;
}

const money = (amount: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);

const STATUS_CARDS = [
  ["MENUNGGU_PEMBAYARAN", "Menunggu Bayar"],
  ["DIPROSES", "Diproses"],
  ["DIKIRIM", "Dikirim"],
  ["SELESAI", "Selesai"],
  ["DIBATALKAN", "Dibatalkan/Refund"],
] as const;

export function AdminDashboard() {
  const [period, setPeriod] = useState<SummaryPeriod>("bulan");
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/admin/overview?period=${period}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "Gagal memuat dashboard.");
        setError(null);
        setSummary(payload);
      })
      .catch((caught: unknown) => {
        if (!controller.signal.aborted) {
          setError(caught instanceof Error ? caught.message : "Gagal memuat dashboard.");
        }
      });
    return () => controller.abort();
  }, [period]);

  const dateRange = summary
    ? `${new Intl.DateTimeFormat("id-ID").format(new Date(summary.from))} – ${new Intl.DateTimeFormat("id-ID").format(new Date(summary.to))}`
    : "Memuat periode...";
  const maxSales = Math.max(1, ...(summary?.salesSeries.map((item) => item.revenueIdr) ?? [0]));

  return (
    <div className="space-y-8">
      <section>
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">Admin Dashboard</p>
        <h1 className="mt-3 font-serif text-[length:var(--text-h1)] font-medium leading-tight">
          Operasional M1 Footwear
        </h1>
        <p className="mt-3 text-sm text-muted">
          Ringkasan pesanan, inventori, moderasi, pelanggan, dan audit log.
        </p>
      </section>

      <section className="flex flex-wrap items-end justify-between gap-4 border-y border-border py-3">
        <div>
          <p className="text-[9px] font-medium uppercase tracking-[0.16em] text-muted">Periode Ringkasan</p>
          <p className="mt-1 text-xs">{dateRange}</p>
        </div>
        <div className="flex gap-2" role="group" aria-label="Periode dashboard">
          {(["minggu", "bulan", "tahun"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => {
                setError(null);
                setPeriod(option);
              }}
              aria-pressed={period === option}
              className={`min-h-9 cursor-pointer border px-4 text-xs capitalize transition-colors ${
                period === option
                  ? "border-accent bg-accent text-white"
                  : "border-border bg-surface hover:border-accent"
              }`}
            >
              {option === "minggu" ? "Minggu" : option === "bulan" ? "Bulan" : "Tahun"}
            </button>
          ))}
        </div>
      </section>

      {error ? <p role="alert" className="border border-danger bg-danger-soft p-4 text-sm text-danger">{error}</p> : null}

      <section aria-label="Ringkasan transaksi" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Omzet Kotor", summary ? money(summary.grossRevenueIdr) : "—", "Subtotal pesanan terbayar"],
          ["Pendapatan Bersih", summary ? money(summary.netRevenueIdr) : "—", "Omzet kotor dikurangi refund tercatat"],
          ["Jumlah Transaksi", summary ? String(summary.transactionCount) : "—", "Pesanan terbayar pada periode"],
          ["Nilai Transaksi Rata-rata", summary ? money(summary.averageOrderValueIdr) : "—", "Nilai pesanan termasuk ongkir"],
        ].map(([label, value, note]) => (
          <article key={label} className="min-h-36 border border-border bg-surface p-5">
            <p className="text-[9px] font-medium uppercase tracking-[0.16em] text-muted">{label}</p>
            <p className="mt-4 font-serif text-2xl tabular-nums">{value}</p>
            <p className="mt-2 text-[10px] leading-relaxed text-muted">{note}</p>
          </article>
        ))}
      </section>

      <section aria-label="Status pesanan" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {STATUS_CARDS.map(([status, label]) => (
          <article key={status} className="border border-border bg-surface p-4">
            <p className="text-[9px] font-medium uppercase tracking-[0.14em] text-muted">{label}</p>
            <p className="mt-3 font-serif text-xl tabular-nums">
              {summary?.statusCounts[status] ?? "—"}
            </p>
          </article>
        ))}
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.7fr_1fr]">
        <section className="border border-border bg-surface p-5">
          <h2 className="font-serif text-2xl">Grafik penjualan</h2>
          <p className="mt-1 text-xs text-muted">Subtotal pesanan terbayar per periode.</p>
          <div className="mt-6 flex h-48 items-end gap-1 border-b border-l border-border px-2">
            {(summary?.salesSeries ?? []).map((item) => (
              <div key={item.key} className="group relative flex h-full min-w-0 flex-1 items-end justify-center">
                <span
                  title={`${item.label}: ${money(item.revenueIdr)}`}
                  className="w-full max-w-8 bg-accent/75 transition-colors group-hover:bg-accent"
                  style={{ height: `${Math.max(2, (item.revenueIdr / maxSales) * 100)}%` }}
                />
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[9px] text-muted">
            <span>{summary?.salesSeries[0]?.label ?? ""}</span>
            <span>{summary?.salesSeries.at(-1)?.label ?? ""}</span>
          </div>
        </section>

        <section className="border border-border bg-surface p-5">
          <h2 className="font-serif text-2xl">Produk terlaris</h2>
          <p className="mt-1 text-xs text-muted">Berdasarkan kuantitas transaksi terbayar.</p>
          <ul className="mt-4 divide-y divide-border">
            {(summary?.bestSelling ?? []).map((item) => (
              <li key={item.productSlug} className="flex justify-between gap-3 py-3 text-xs">
                <Link href={`/produk/${item.productSlug}`} className="truncate hover:text-accent">
                  {item.productName}
                </Link>
                <span className="shrink-0 tabular-nums">{item.quantity} terjual</span>
              </li>
            ))}
            {summary && summary.bestSelling.length === 0 ? (
              <li className="py-4 text-xs text-muted">Belum ada transaksi terbayar pada periode ini.</li>
            ) : null}
          </ul>
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="border border-border bg-surface p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-2xl">Stok menipis</h2>
              <p className="mt-1 text-xs text-muted">Varian yang tersedia pada atau di bawah ambang minimum.</p>
            </div>
            <Link href="/admin/inventory" className="text-xs underline underline-offset-4">Inventaris</Link>
          </div>
          <ul className="mt-4 divide-y divide-border">
            {(summary?.lowStock ?? []).map((item) => (
              <li key={`${item.productSlug}-${item.color}-${item.size}`} className="flex justify-between gap-3 py-3 text-xs">
                <span>{item.productName} · {item.color} · EU {item.size}</span>
                <strong className="tabular-nums">{item.available} / {item.threshold}</strong>
              </li>
            ))}
            {summary && summary.lowStock.length === 0 ? (
              <li className="py-4 text-xs text-muted">Tidak ada varian pada ambang stok minimum.</li>
            ) : null}
          </ul>
        </section>

        <section className="flex items-center justify-between gap-4 border border-border bg-surface p-5">
          <div>
            <h2 className="font-serif text-2xl">Notifikasi operasional</h2>
            <p className="mt-1 text-xs text-muted">Notifikasi yang masih menunggu pemrosesan.</p>
          </div>
          <span className="grid h-10 min-w-10 place-items-center bg-accent px-2 text-sm text-white">
            {summary?.pendingNotifications ?? "—"}
          </span>
        </section>
      </div>
    </div>
  );
}
