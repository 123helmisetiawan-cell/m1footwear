"use client";

import { useState, type FormEvent } from "react";
import { useCart } from "@/components/cart/cart-context";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input, Textarea } from "@/components/ui/input";
import { formatIdr } from "@/lib/currency";

interface ShippingQuote {
  courierCode: string;
  courierName: string;
  courierService: string;
  courierServiceName: string;
  costIdr: number;
  estimatedDeliveryText: string;
}

interface CheckoutSuccessState {
  orderNumber: string;
  totalIdr: number;
  paymentExpiresAt: string;
  guestTrackingToken?: string;
  payment: {
    snapToken: string | null;
    redirectUrl: string | null;
    note?: string;
  };
}

export function CheckoutPageClient() {
  const { cart, dbUnavailable, refresh } = useCart();

  const [guestEmail, setGuestEmail] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [streetAddress, setStreetAddress] = useState("");
  const [city, setCity] = useState("");
  const [province, setProvince] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [customerNotes, setCustomerNotes] = useState("");

  // Biteship rates
  const [rates, setRates] = useState<ShippingQuote[]>([]);
  const [selectedRateKey, setSelectedRateKey] = useState("");
  const [rateLoading, setRateLoading] = useState(false);
  const [rateError, setRateError] = useState<string | null>(null);

  // Voucher
  const [voucherCode, setVoucherCode] = useState("");
  const [appliedVoucher, setAppliedVoucher] = useState<{
    code: string;
    discountIdr: number;
  } | null>(null);
  const [voucherError, setVoucherError] = useState<string | null>(null);
  const [voucherLoading, setVoucherLoading] = useState(false);

  // Submission
  const [submitLoading, setSubmitLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [orderResult, setOrderResult] = useState<CheckoutSuccessState | null>(null);

  const selectedRate =
    rates.find((r) => `${r.courierCode}:${r.courierService}` === selectedRateKey) ??
    null;

  const handleCheckRates = async () => {
    setRateError(null);
    setRates([]);
    setSelectedRateKey("");
    setRateLoading(true);

    try {
      const res = await fetch("/api/shipping/estimate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          postalCode: postalCode.trim(),
          weightGrams: Math.max(500, cart.totalWeightGrams || 920),
          itemValueIdr: cart.totalIdr || 350000,
        }),
      });
      const data = (await res.json()) as {
        rates?: ShippingQuote[];
        error?: string;
      };
      if (!res.ok) {
        setRateError(data.error ?? "Gagal mengambil tarif pengiriman Biteship.");
        return;
      }
      setRates(data.rates ?? []);
      if (data.rates && data.rates.length > 0) {
        const first = data.rates[0]!;
        setSelectedRateKey(`${first.courierCode}:${first.courierService}`);
      }
    } catch {
      setRateError("Gangguan jaringan saat mengambil ongkir.");
    } finally {
      setRateLoading(false);
    }
  };

  const handleValidateVoucher = async () => {
    setVoucherError(null);
    setAppliedVoucher(null);
    if (!voucherCode.trim()) return;

    setVoucherLoading(true);
    try {
      const res = await fetch("/api/vouchers/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: voucherCode.trim(),
          guestEmail: guestEmail.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        voucher?: { code: string; discountIdr: number };
        error?: string;
      };
      if (!res.ok || !data.voucher) {
        setVoucherError(data.error ?? "Voucher tidak valid.");
        return;
      }
      setAppliedVoucher(data.voucher);
    } catch {
      setVoucherError("Gangguan jaringan saat memvalidasi voucher.");
    } finally {
      setVoucherLoading(false);
    }
  };

  const handleSubmitOrder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);

    if (!selectedRate) {
      setSubmitError("Tidak ada transaksi atau pengiriman barang sungguhan.");
      return;
    }

    setSubmitLoading(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guestEmail: guestEmail.trim() || undefined,
          shipping: {
            recipientName: recipientName.trim(),
            recipientPhone: recipientPhone.trim(),
            streetAddress: streetAddress.trim(),
            city: city.trim(),
            province: province.trim(),
            postalCode: postalCode.trim(),
            courierCode: selectedRate.courierCode,
            courierService: selectedRate.courierService,
          },
          voucherCode: appliedVoucher?.code,
          customerNotes: customerNotes.trim() || undefined,
        }),
      });

      const data = (await res.json()) as CheckoutSuccessState & { error?: string };
      if (!res.ok) {
        setSubmitError(data.error ?? "Checkout gagal diproses.");
        return;
      }

      setOrderResult(data);
      await refresh();
    } catch {
      setSubmitError("Gangguan jaringan saat membuat pesanan.");
    } finally {
      setSubmitLoading(false);
    }
  };

  if (orderResult) {
    return (
      <div className="mt-8 border border-border-strong bg-surface p-6 md:p-10">
        <p className="text-[11px] font-semibold tracking-[0.22em] text-success uppercase">
          Pesanan Dibuat · Stok Direservasi 30 Menit
        </p>
        <h2 className="mt-2 font-serif text-3xl font-medium text-foreground">
          Nomor Pesanan: {orderResult.orderNumber}
        </h2>
        <p className="mt-3 text-sm text-muted">
          Total tagihan server:{" "}
          <strong className="text-foreground tabular-nums">
            {formatIdr(orderResult.totalIdr)}
          </strong>
          . Batas waktu pembayaran:{" "}
          {new Date(orderResult.paymentExpiresAt).toLocaleString("id-ID")}.
        </p>

        {orderResult.guestTrackingToken ? (
          <div className="mt-5 border border-border bg-background p-4 text-xs leading-relaxed text-muted">
            <p className="font-semibold text-foreground uppercase">
              Tautan & Token Pelacakan Pesanan Tamu
            </p>
            <p className="mt-1">
              Simpan token berikut untuk memeriksa status pesanan Anda di halaman Lacak Pesanan:
            </p>
            <code className="mt-2 block break-all bg-surface-muted px-3 py-2 font-mono text-[11px] text-foreground">
              {orderResult.guestTrackingToken}
            </code>
            <div className="mt-3 flex flex-wrap gap-2">
              <ButtonLink
                href={`/pesanan/${encodeURIComponent(orderResult.orderNumber)}?token=${encodeURIComponent(orderResult.guestTrackingToken)}`}
                variant="secondary"
                size="sm"
              >
                Buka Status Pesanan
              </ButtonLink>
            </div>
          </div>
        ) : null}

        {orderResult.payment.redirectUrl ? (
          <a
            href={orderResult.payment.redirectUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex h-12 items-center bg-accent px-6 text-xs font-medium tracking-[0.14em] text-accent-ink uppercase hover:bg-accent-hover"
          >
            Lanjutkan Pembayaran
          </a>
        ) : orderResult.payment.note ? (
          <p className="mt-5 text-xs text-warning">{orderResult.payment.note}</p>
        ) : null}
      </div>
    );
  }

  if (cart.items.length === 0) {
    return (
      <div className="mt-8">
        <EmptyState
          eyebrow={dbUnavailable ? "Layanan Terbatas" : "Keranjang Kosong"}
          title="Tidak ada item untuk checkout"
          description={
            dbUnavailable
              ? "Layanan checkout sedang tidak tersedia saat ini. Silakan coba beberapa saat lagi atau kembali ke katalog."
              : "Tambahkan sepatu dari katalog terlebih dahulu sebelum melanjutkan checkout."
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

  const previewTotal =
    cart.totalIdr -
    (appliedVoucher?.discountIdr ?? 0) +
    (selectedRate?.costIdr ?? 0);

  return (
    <form
      onSubmit={handleSubmitOrder}
      noValidate
      className="mt-8 grid gap-10 lg:grid-cols-12"
    >
      <div className="space-y-8 lg:col-span-7">
        {/* Kontak (Guest atau Akun) */}
        <section className="border border-border bg-surface p-6">
          <h2 className="border-b border-border pb-3 font-serif text-2xl font-medium">
            Kontak Pembeli
          </h2>
          <div className="mt-5">
            <Field
              id="chk-email"
              label="Email (Wajib untuk checkout tamu)"
              hint="Tautan pelacakan bertoken untuk pesanan tamu dikirim ke email ini."
            >
              <Input
                id="chk-email"
                type="email"
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
                placeholder="Alamat email Anda"
              />
            </Field>
          </div>
        </section>

        {/* Alamat */}
        <section className="border border-border bg-surface p-6">
          <h2 className="border-b border-border pb-3 font-serif text-2xl font-medium">
            Alamat Pengiriman
          </h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field id="chk-name" label="Nama Penerima" required>
              <Input
                id="chk-name"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
              />
            </Field>
            <Field id="chk-phone" label="Nomor Telepon / WA" required>
              <Input
                id="chk-phone"
                value={recipientPhone}
                onChange={(e) => setRecipientPhone(e.target.value)}
                placeholder="0812xxxxxxxx"
              />
            </Field>
            <div className="sm:col-span-2">
              <Field id="chk-address" label="Alamat Lengkap" required>
                <Textarea
                  id="chk-address"
                  value={streetAddress}
                  onChange={(e) => setStreetAddress(e.target.value)}
                />
              </Field>
            </div>
            <Field id="chk-city" label="Kota / Kabupaten" required>
              <Input
                id="chk-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </Field>
            <Field id="chk-province" label="Provinsi" required>
              <Input
                id="chk-province"
                value={province}
                onChange={(e) => setProvince(e.target.value)}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field
                id="chk-postal"
                label="Kode Pos (5 Digit)"
                required
                hint="Tarif pengiriman dihitung otomatis berdasarkan berat paket dan kode pos tujuan."
              >
                <div className="flex gap-2">
                  <Input
                    id="chk-postal"
                    inputMode="numeric"
                    maxLength={5}
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value.replace(/\D/g, ""))}
                    placeholder="12190"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    loading={rateLoading}
                    onClick={() => void handleCheckRates()}
                  >
                    Cek Ongkir
                  </Button>
                </div>
              </Field>
              {rateError ? (
                <p role="alert" className="mt-2 text-xs text-warning">
                  {rateError}
                </p>
              ) : null}
            </div>
          </div>

          {rates.length > 0 ? (
            <div className="mt-5 space-y-2 border-t border-border pt-4">
              <p className="text-[11px] font-semibold tracking-[0.18em] text-subtle uppercase">
                Pilih Layanan Kurir (Biteship)
              </p>
              {rates.map((r) => {
                const key = `${r.courierCode}:${r.courierService}`;
                return (
                  <label
                    key={key}
                    className={`flex cursor-pointer items-center justify-between border p-3 text-sm ${
                      selectedRateKey === key
                        ? "border-border-strong bg-background"
                        : "border-border bg-surface"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="shipping-rate"
                        checked={selectedRateKey === key}
                        onChange={() => setSelectedRateKey(key)}
                      />
                      <span>
                        <span className="font-medium text-foreground">
                          {r.courierName} — {r.courierServiceName}
                        </span>
                        <span className="block text-xs text-subtle">
                          Estimasi: {r.estimatedDeliveryText}
                        </span>
                      </span>
                    </span>
                    <span className="font-medium tabular-nums">
                      {formatIdr(r.costIdr)}
                    </span>
                  </label>
                );
              })}
            </div>
          ) : null}

          <div className="mt-5">
            <Field id="chk-notes" label="Catatan (Opsional)">
              <Input
                id="chk-notes"
                value={customerNotes}
                onChange={(e) => setCustomerNotes(e.target.value)}
                placeholder="Patokan lokasi pengiriman..."
              />
            </Field>
          </div>
        </section>
      </div>

      {/* Ringkasan Server-Verified */}
      <aside className="lg:col-span-5">
        <div className="sticky top-24 border border-border bg-surface p-6">
          <h2 className="border-b border-border pb-3 font-serif text-2xl font-medium">
            Ringkasan Pesanan
          </h2>

          <ul className="mt-4 divide-y divide-border border-b border-border pb-2 text-xs">
            {cart.items.map((item) => (
              <li key={item.id} className="flex justify-between gap-3 py-2.5">
                <span>
                  <strong className="font-medium text-foreground">
                    {item.productName}
                  </strong>
                  <span className="block text-subtle">
                    {item.colorName} · EU {item.euSize} × {item.quantity}
                  </span>
                </span>
                <span className="font-medium tabular-nums">
                  {formatIdr(item.lineTotalIdr)}
                </span>
              </li>
            ))}
          </ul>

          {/* Voucher */}
          <div className="mt-5">
            <Field id="chk-voucher" label="Kode Voucher">
              <div className="flex gap-2">
                <Input
                  id="chk-voucher"
                  value={voucherCode}
                  onChange={(e) => setVoucherCode(e.target.value.toUpperCase())}
                  placeholder="KODEVOUCHER"
                />
                <Button
                  type="button"
                  variant="secondary"
                  loading={voucherLoading}
                  onClick={() => void handleValidateVoucher()}
                >
                  Pakai
                </Button>
              </div>
            </Field>
            {voucherError ? (
              <p role="alert" className="mt-1.5 text-xs text-danger">
                {voucherError}
              </p>
            ) : null}
            {appliedVoucher ? (
              <p className="mt-1.5 text-xs text-success">
                Voucher {appliedVoucher.code} valid (−
                {formatIdr(appliedVoucher.discountIdr)})
              </p>
            ) : null}
          </div>

          <dl className="mt-5 space-y-2 border-t border-border pt-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">Subtotal</dt>
              <dd className="tabular-nums">{formatIdr(cart.subtotalIdr)}</dd>
            </div>
            {cart.discountIdr > 0 ? (
              <div className="flex justify-between text-success">
                <dt>Diskon Produk</dt>
                <dd className="tabular-nums">−{formatIdr(cart.discountIdr)}</dd>
              </div>
            ) : null}
            {appliedVoucher ? (
              <div className="flex justify-between text-success">
                <dt>Voucher ({appliedVoucher.code})</dt>
                <dd className="tabular-nums">
                  −{formatIdr(appliedVoucher.discountIdr)}
                </dd>
              </div>
            ) : null}
            <div className="flex justify-between">
              <dt className="text-muted">Ongkos Kirim</dt>
              <dd className="tabular-nums">
                {selectedRate ? formatIdr(selectedRate.costIdr) : "Belum dipilih"}
              </dd>
            </div>
            <div className="flex justify-between border-t border-border pt-3 text-base font-medium">
              <dt>Estimasi Total</dt>
              <dd className="tabular-nums">{formatIdr(Math.max(0, previewTotal))}</dd>
            </div>
          </dl>

          {submitError ? (
            <p role="alert" className="mt-4 text-xs text-danger">
              {submitError}
            </p>
          ) : null}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={submitLoading}
            className="mt-6 w-full"
          >
            Buat Pesanan & Lanjutkan Pembayaran
          </Button>
          <p className="mt-3 text-[11px] leading-relaxed text-subtle">
            Stok direservasi selama 30 menit selama menunggu penyelesaian pembayaran.
          </p>
        </div>
      </aside>
    </form>
  );
}
