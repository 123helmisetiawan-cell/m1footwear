"use client";

import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { SectionHeading } from "@/components/ui/section-heading";
import { useToast } from "@/components/ui/toast";
import { formatIdr } from "@/lib/currency";

interface OrderDetailPayload {
  orderNumber: string;
  status: string;
  paymentReconciliationStatus: string;
  subtotalIdr: number;
  discountIdr: number;
  voucherDiscountIdr: number;
  shippingCostIdr: number;
  totalIdr: number;
  recipientNameSnapshot: string;
  shippingProvider: string | null;
  shippingService: string | null;
  shippingEtaText: string | null;
  createdAt: string;
  paymentExpiresAt: string;
  items: Array<{
    id: string;
    productNameSnapshot: string;
    colorNameSnapshot: string;
    sizeCodeSnapshot: string;
    skuSnapshot: string;
    quantity: number;
    lineTotalIdr: number;
    review: { id: string; rating: number; status: string } | null;
  }>;
  statusHistory: Array<{
    id: string;
    toStatus: string;
    reason: string | null;
    createdAt: string;
  }>;
  shipment: {
    courierCode: string;
    courierService: string;
    waybillNumber: string | null;
    status: string;
  } | null;
}

const STATUS_LABELS: Record<string, string> = {
  MENUNGGU_PEMBAYARAN: "Menunggu Pembayaran",
  DIBAYAR: "Dibayar",
  DIPROSES: "Diproses",
  DIKIRIM: "Dikirim",
  SELESAI: "Selesai",
  DIBATALKAN: "Dibatalkan",
  KEDALUWARSA: "Kedaluwarsa",
};

function OrderDetailInner() {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const searchParams = useSearchParams();
  const guestToken = searchParams.get("token") ?? "";
  const { notify } = useToast();

  const [order, setOrder] = useState<OrderDetailPayload | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Return form
  const [returnType, setReturnType] = useState<"RETURN" | "EXCHANGE" | "REFUND">("EXCHANGE");
  const [returnReason, setReturnReason] = useState("");
  const [returnDesc, setReturnDesc] = useState("");
  const [returnSubmitting, setReturnSubmitting] = useState(false);

  // Review form
  const [reviewItemId, setReviewItemId] = useState("");
  const [reviewRating, setReviewRating] = useState("5");
  const [reviewComment, setReviewComment] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const qs = guestToken ? `?token=${encodeURIComponent(guestToken)}` : "";
        const res = await fetch(
          `/api/orders/${encodeURIComponent(orderNumber)}${qs}`,
          { cache: "no-store", signal: controller.signal }
        );
        const data = (await res.json()) as {
          order?: OrderDetailPayload;
          error?: string;
        };
        if (!res.ok || !data.order) {
          setErrorMsg(data.error ?? "Tidak dapat memuat detail pesanan.");
        } else {
          setOrder(data.order);
        }
      } catch {
        if (!controller.signal.aborted) {
          setErrorMsg("Gangguan jaringan saat memuat pesanan.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [orderNumber, guestToken]);

  const handleCancel = async () => {
    const qs = guestToken ? `?token=${encodeURIComponent(guestToken)}` : "";
    const res = await fetch(
      `/api/orders/${encodeURIComponent(orderNumber)}/cancel${qs}`,
      { method: "POST" }
    );
    const data = (await res.json()) as { error?: string };
    if (res.ok) {
      notify({ tone: "success", title: "Pesanan Dibatalkan", description: "Reservasi stok telah dilepas." });
      setOrder((prev) => (prev ? { ...prev, status: "DIBATALKAN" } : prev));
    } else {
      notify({ tone: "danger", title: "Gagal Membatalkan", description: data.error });
    }
  };

  const handleReturnSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setReturnSubmitting(true);
    try {
      const res = await fetch("/api/returns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber,
          guestToken: guestToken || undefined,
          type: returnType,
          reason: returnReason,
          description: returnDesc,
        }),
      });
      const data = (await res.json()) as {
        returnRequest?: { returnNumber: string };
        error?: string;
      };
      if (res.ok) {
        notify({
          tone: "success",
          title: "Pengajuan Retur Diterima",
          description: `Nomor retur: ${data.returnRequest?.returnNumber}`,
        });
        setReturnReason("");
        setReturnDesc("");
      } else {
        notify({ tone: "danger", title: "Gagal Mengajukan Retur", description: data.error });
      }
    } finally {
      setReturnSubmitting(false);
    }
  };

  const handleReviewSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!reviewItemId) return;
    setReviewSubmitting(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderItemId: reviewItemId,
          rating: Number(reviewRating),
          comment: reviewComment,
        }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (res.ok) {
        notify({ tone: "success", title: "Ulasan Terkirim", description: data.message });
        setReviewComment("");
        setReviewItemId("");
      } else {
        notify({ tone: "danger", title: "Gagal Mengirim Ulasan", description: data.error });
      }
    } finally {
      setReviewSubmitting(false);
    }
  };

  if (loading) {
    return <p className="mt-8 text-sm text-subtle">Memuat detail pesanan...</p>;
  }

  if (errorMsg || !order) {
    return (
      <div className="mt-8">
        <EmptyState
          eyebrow="Akses Pesanan"
          title="Pesanan belum dapat ditampilkan"
          description={errorMsg ?? "Pesanan tidak ditemukan atau token tidak valid."}
        />
      </div>
    );
  }

  return (
    <div className="mt-8 space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-4 border border-border bg-surface p-6">
        <div>
          <p className="text-xs tracking-[0.16em] text-subtle uppercase">
            Status Pesanan
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <Badge variant="accent">
              {STATUS_LABELS[order.status] ?? order.status}
            </Badge>
            {order.paymentReconciliationStatus !== "NONE" ? (
              <Badge variant="warning">{order.paymentReconciliationStatus}</Badge>
            ) : null}
          </div>
        </div>
        {order.status === "MENUNGGU_PEMBAYARAN" ? (
          <Button variant="secondary" size="sm" onClick={() => void handleCancel()}>
            Batalkan Pesanan
          </Button>
        ) : null}
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-7">
          <section className="border border-border bg-surface p-6">
            <h2 className="border-b border-border pb-3 font-serif text-2xl font-medium">
              Item Pesanan
            </h2>
            <ul className="mt-4 divide-y divide-border text-sm">
              {order.items.map((item) => (
                <li key={item.id} className="flex justify-between gap-4 py-3">
                  <div>
                    <p className="font-medium">{item.productNameSnapshot}</p>
                    <p className="text-xs text-subtle">
                      {item.skuSnapshot} · {item.colorNameSnapshot} ·{" "}
                      {item.sizeCodeSnapshot} × {item.quantity}
                    </p>
                  </div>
                  <span className="font-medium tabular-nums">
                    {formatIdr(item.lineTotalIdr)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex justify-between border-t border-border pt-3 font-medium">
              <span>Total</span>
              <span className="tabular-nums">{formatIdr(order.totalIdr)}</span>
            </div>
          </section>

          <section className="border border-border bg-surface p-6">
            <h2 className="border-b border-border pb-3 font-serif text-2xl font-medium">
              Riwayat Status
            </h2>
            <ol className="mt-4 space-y-3 text-sm">
              {order.statusHistory.map((h) => (
                <li key={h.id} className="border-l-2 border-accent pl-4">
                  <p className="font-medium">
                    {STATUS_LABELS[h.toStatus] ?? h.toStatus}
                  </p>
                  <p className="text-xs text-muted">{h.reason}</p>
                  <p className="text-[11px] text-subtle">
                    {new Date(h.createdAt).toLocaleString("id-ID")}
                  </p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="space-y-8 lg:col-span-5">
          {order.status === "SELESAI" || order.status === "DIKIRIM" ? (
            <form
              onSubmit={handleReturnSubmit}
              className="space-y-4 border border-border bg-surface p-6"
            >
              <h2 className="border-b border-border pb-3 font-serif text-2xl font-medium">
                Ajukan Retur / Refund
              </h2>
              <Field id="ret-type" label="Jenis Pengajuan">
                <Select
                  id="ret-type"
                  value={returnType}
                  onChange={(e) =>
                    setReturnType(e.target.value as "RETURN" | "EXCHANGE" | "REFUND")
                  }
                >
                  <option value="EXCHANGE">Tukar Ukuran</option>
                  <option value="RETURN">Retur Barang</option>
                  <option value="REFUND">Refund Dana</option>
                </Select>
              </Field>
              <Field id="ret-reason" label="Alasan Singkat" required>
                <Input
                  id="ret-reason"
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                />
              </Field>
              <Field id="ret-desc" label="Penjelasan Detail" required>
                <Textarea
                  id="ret-desc"
                  value={returnDesc}
                  onChange={(e) => setReturnDesc(e.target.value)}
                />
              </Field>
              <Button type="submit" variant="primary" size="md" loading={returnSubmitting}>
                Kirim Pengajuan Retur
              </Button>
            </form>
          ) : null}

          {order.status === "SELESAI" && !guestToken ? (
            <form
              onSubmit={handleReviewSubmit}
              className="space-y-4 border border-border bg-surface p-6"
            >
              <h2 className="border-b border-border pb-3 font-serif text-2xl font-medium">
                Tulis Ulasan Terverifikasi
              </h2>
              <Field id="rev-item" label="Pilih Item">
                <Select
                  id="rev-item"
                  value={reviewItemId}
                  onChange={(e) => setReviewItemId(e.target.value)}
                >
                  <option value="">-- Pilih Produk --</option>
                  {order.items
                    .filter((i) => !i.review)
                    .map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.productNameSnapshot} ({i.sizeCodeSnapshot})
                      </option>
                    ))}
                </Select>
              </Field>
              <Field id="rev-rating" label="Penilaian">
                <Select
                  id="rev-rating"
                  value={reviewRating}
                  onChange={(e) => setReviewRating(e.target.value)}
                >
                  <option value="5">5 — Sangat Baik</option>
                  <option value="4">4 — Baik</option>
                  <option value="3">3 — Cukup</option>
                  <option value="2">2 — Kurang</option>
                  <option value="1">1 — Buruk</option>
                </Select>
              </Field>
              <Field id="rev-comment" label="Ulasan" required>
                <Textarea
                  id="rev-comment"
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                />
              </Field>
              <Button type="submit" variant="primary" size="md" loading={reviewSubmitting}>
                Kirim Ulasan
              </Button>
            </form>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default function PesananDetailPage() {
  return (
    <Container className="py-10 md:py-14">
      <Breadcrumb
        items={[
          { label: "Beranda", href: "/" },
          { label: "Lacak Pesanan", href: "/lacak-pesanan" },
          { label: "Detail Pesanan" },
        ]}
      />
      <div className="mt-6">
        <SectionHeading
          as="h1"
          eyebrow="Detail Transaksi"
          title="Status & Riwayat Pesanan"
        />
      </div>
      <Suspense fallback={<p className="mt-8 text-sm text-subtle">Memuat...</p>}>
        <OrderDetailInner />
      </Suspense>
    </Container>
  );
}
