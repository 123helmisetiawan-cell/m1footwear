"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useCart } from "@/components/cart/cart-context";
import { SizeGuideCalculator } from "@/components/catalog/size-guide-calculator";
import { Product3DViewer } from "@/components/three/product-3d-viewer";
import { Accordion } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { ColorSwatch } from "@/components/ui/color-swatch";
import { Field, Input, Select } from "@/components/ui/input";
import { HeartIcon } from "@/components/ui/icons";
import { Modal } from "@/components/ui/modal";
import { Price } from "@/components/ui/price";
import { SizeChip } from "@/components/ui/size-chip";
import { useToast } from "@/components/ui/toast";
import { GsapReveal } from "@/components/motion/gsap-reveal";
import { formatIdr } from "@/lib/currency";
import type { CatalogProductDTO } from "@/modules/catalog/types";

interface ShippingEstimateQuote {
  courierCode: string;
  courierName: string;
  courierService: string;
  courierServiceName: string;
  costIdr: number;
  estimatedDeliveryText: string;
}

const RECENTLY_VIEWED_KEY = "m1_recently_viewed_slugs_v1";

export function ProductDetailView({ product }: { product: CatalogProductDTO }) {
  const router = useRouter();
  const { notify } = useToast();
  const { addItem } = useCart();
  const [addingToCart, setAddingToCart] = useState(false);
  const [buyingNow, setBuyingNow] = useState(false);
  const [savingWishlist, setSavingWishlist] = useState(false);
  const [wishlistSaved, setWishlistSaved] = useState(false);
  const initialColorSlug = product.colors[0]?.slug ?? "";
  const [selectedColorSlug, setSelectedColorSlug] = useState(initialColorSlug);
  const [selectedSizeCode, setSelectedSizeCode] = useState<string>("");
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);

  // Restock notification form
  const [restockVariantId, setRestockVariantId] = useState("");
  const [restockEmail, setRestockEmail] = useState("");
  const [restockStatus, setRestockStatus] = useState<string | null>(null);
  const [restockError, setRestockError] = useState<string | null>(null);
  const [restockLoading, setRestockLoading] = useState(false);

  // Shipping estimate by postal code
  const [postalCode, setPostalCode] = useState("");
  const [shippingRates, setShippingRates] = useState<ShippingEstimateQuote[]>([]);
  const [shippingMessage, setShippingMessage] = useState<string | null>(null);
  const [shippingError, setShippingError] = useState<string | null>(null);
  const [shippingLoading, setShippingLoading] = useState(false);

  // Track recently viewed safely in localStorage
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(RECENTLY_VIEWED_KEY);
      const existing = raw ? (JSON.parse(raw) as string[]) : [];
      const next = [
        product.slug,
        ...existing.filter((s) => s !== product.slug),
      ].slice(0, 6);
      window.localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(next));
    } catch {
      // Abaikan bila storage diblokir browser
    }
  }, [product.slug]);

  const activeImages = useMemo(() => {
    const colorMatched = product.images.filter(
      (img) => !img.colorSlug || img.colorSlug === selectedColorSlug
    );
    return colorMatched;
  }, [product.images, selectedColorSlug]);

  const mainImage = activeImages[activeImageIndex] ?? activeImages[0] ?? null;

  const variantsForColor = useMemo(
    () => product.variants.filter((v) => v.colorSlug === selectedColorSlug),
    [product.variants, selectedColorSlug]
  );

  const selectedVariant = useMemo(
    () =>
      variantsForColor.find((v) => v.sizeCode === selectedSizeCode) ?? null,
    [variantsForColor, selectedSizeCode]
  );

  const addSelectedVariant = async (buyNow = false) => {
    if (!selectedVariant) return;
    if (buyNow) {
      setBuyingNow(true);
    } else {
      setAddingToCart(true);
    }

    try {
      const result = await addItem(selectedVariant.id, 1);
      if (result.ok) {
        if (buyNow) {
          router.push("/checkout");
          return;
        }

        notify({
          tone: "success",
          title: "Ditambahkan ke Keranjang",
          description: `${product.name} (${activeColorName}, EU ${selectedVariant.euSize})`,
        });
        return;
      }

      const databaseUnavailable =
        result.code === "DATABASE_NOT_CONFIGURED" ||
        result.code === "DATABASE_UNAVAILABLE";
      notify({
        tone: databaseUnavailable ? "warning" : "danger",
        title: databaseUnavailable ? "Layanan Keranjang Terganggu" : "Gagal Menambahkan",
        description: result.message,
      });
    } catch {
      notify({
        tone: "danger",
        title: "Gangguan Jaringan",
        description: "Gagal menambahkan produk ke keranjang. Silakan coba kembali.",
      });
    } finally {
      setAddingToCart(false);
      setBuyingNow(false);
    }
  };

  const handleSelectColor = (colorSlug: string) => {
    setSelectedColorSlug(colorSlug);
    setSelectedSizeCode("");
    setActiveImageIndex(0);
    setRestockVariantId("");
    setRestockStatus(null);
    setRestockError(null);
  };

  const outOfStockVariants = useMemo(
    () => variantsForColor.filter((v) => v.availableStock <= 0),
    [variantsForColor]
  );

  const handleRestockSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const targetVariant =
      outOfStockVariants.find((v) => v.id === restockVariantId) ??
      outOfStockVariants[0];

    if (!targetVariant) return;

    setRestockError(null);
    setRestockStatus(null);
    setRestockLoading(true);
    try {
      const res = await fetch("/api/restock-notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          variantId: targetVariant.id,
          email: restockEmail.trim(),
        }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (res.ok) {
        setRestockStatus(data.message ?? "Berhasil mendaftarkan pengingat stok.");
        setRestockEmail("");
      } else {
        setRestockError(data.error ?? "Gagal mendaftar pengingat stok.");
      }
    } catch {
      setRestockError("Gangguan jaringan. Silakan coba kembali.");
    } finally {
      setRestockLoading(false);
    }
  };

  const handleShippingEstimate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setShippingRates([]);
    setShippingMessage(null);
    setShippingError(null);
    setShippingLoading(true);

    try {
      const res = await fetch("/api/shipping/estimate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          postalCode: postalCode.trim(),
          weightGrams: selectedVariant?.weightGrams ?? 920,
        }),
      });
      const data = (await res.json()) as {
        rates?: ShippingEstimateQuote[];
        error?: string;
      };
      if (res.ok) {
        const list = data.rates ?? [];
        setShippingRates(list);
        setShippingMessage(
          list.length > 0
            ? `${list.length} opsi pengiriman tersedia ke kode pos ${postalCode.trim()}.`
            : "Belum ada layanan kurir untuk kode pos ini."
        );
      } else {
        setShippingError(
          data.error ?? "Estimasi ongkir belum tersedia saat ini."
        );
      }
    } catch {
      setShippingError("Gangguan jaringan saat memeriksa kode pos.");
    } finally {
      setShippingLoading(false);
    }
  };

  const outOfStockForColor = variantsForColor.some((v) => v.availableStock <= 0);

  const detailsAccordion = [
    {
      id: "material",
      title: "Material & Konstruksi",
      content: (
        <div className="space-y-2">
          {product.material?.trim() ? <p>{product.material.trim()}</p> : null}
          {product.construction?.trim() ? <p>{product.construction.trim()}</p> : null}
          {!product.material?.trim() && !product.construction?.trim() ? (
            <p>Informasi material dan konstruksi belum tersedia untuk produk ini.</p>
          ) : null}
        </div>
      ),
    },
    {
      id: "care",
      title: "Perawatan Sepatu",
      content: (
        <p>
          {product.careInstructions?.trim() ||
            "Informasi perawatan belum tersedia untuk produk ini."}
        </p>
      ),
    },
    {
      id: "returns",
      title: "Kebijakan Retur & Penukaran",
      content: (
        <p>
          Ketentuan dan cara mengajukan retur dapat dibaca di{" "}
          <Link className="underline underline-offset-2 hover:text-foreground" href="/kebijakan-retur">
            Kebijakan Retur & Penukaran
          </Link>
          .
        </p>
      ),
    },
  ];

  const activeColorName =
    product.colors.find((c) => c.slug === selectedColorSlug)?.name ?? "";
  const activeColorHex =
    product.colors.find((c) => c.slug === selectedColorSlug)?.hexCode ?? null;

  return (
    <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
      {/* Left: Multi-angle Gallery + Photo-first 3D slot */}
      <GsapReveal className="lg:col-span-7 lg:sticky lg:top-24 lg:self-start">
        {mainImage ? (
          <Product3DViewer
            modelUrl={product.hasModel3D ? product.model3DUrl : null}
            posterUrl={mainImage.url}
            posterAlt={mainImage.altText}
            productName={product.name}
            accentHex={activeColorHex}
            aspectClassName="aspect-[3/4]"
            priorityPoster={activeImageIndex === 0}
          />
        ) : (
          <div className="flex aspect-[3/4] w-full items-end border border-border bg-surface-muted p-4 sm:p-6">
            <p className="text-xs font-medium tracking-[0.14em] text-subtle uppercase">
              Foto produk untuk warna ini belum tersedia
            </p>
          </div>
        )}

        {activeImages.length > 1 ? (
          <div className="mt-3 grid grid-cols-4 gap-3">
            {activeImages.map((img, index) => (
              <button
                key={img.id}
                type="button"
                onClick={() => setActiveImageIndex(index)}
                aria-label={`Lihat gambar ${index + 1}: ${img.altText}`}
                aria-pressed={activeImageIndex === index}
                className={`relative aspect-[3/4] cursor-pointer overflow-hidden border bg-surface-muted transition-colors ${
                  activeImageIndex === index
                    ? "border-border-strong"
                    : "border-border opacity-80 hover:opacity-100"
                }`}
              >
                <Image
                  src={img.url}
                  alt={img.altText}
                  fill
                  sizes="120px"
                  className="object-cover"
                  loading={index === 0 ? "eager" : "lazy"}
                />
              </button>
            ))}
          </div>
        ) : null}

        {product.hasModel3D ? (
          <div className="mt-4 border border-border bg-surface px-4 py-3 text-xs text-muted">
            <span className="font-medium text-foreground">Tampilan 3D 360°:</span>{" "}
            Klik tombol Lihat 3D 360° pada gambar untuk memutar model sepatu dari berbagai sudut.
          </div>
        ) : null}
      </GsapReveal>

      {/* Right: Selection & Specs */}
      <div className="lg:col-span-5">
        <div className="lg:sticky lg:top-24">
          <p className="text-[11px] font-semibold tracking-[0.22em] text-accent uppercase">
            M1 Footwear · {product.category.name}
          </p>
          <h1 className="mt-2 font-serif text-[length:var(--text-h1)] leading-[1.06] font-medium text-foreground">
            {product.name}
          </h1>

          <div className="mt-4">
            <Price
              amountIdr={selectedVariant?.priceIdr ?? product.basePriceIdr}
              compareAtIdr={product.compareAtPriceIdr}
              size="lg"
            />
          </div>

          <p className="mt-4 text-sm leading-relaxed text-muted">
            {product.description}
          </p>

          {/* Color selection */}
          <div className="mt-7 border-t border-border pt-6">
            <p className="text-xs font-medium tracking-[0.14em] text-subtle uppercase">
              Warna: <span className="text-foreground">{activeColorName}</span>
            </p>
            <div className="mt-3 flex flex-wrap gap-2.5">
              {product.colors.map((color) => (
                <ColorSwatch
                  key={color.id}
                  name={color.name}
                  hexCode={color.hexCode}
                  selected={selectedColorSlug === color.slug}
                  onClick={() => handleSelectColor(color.slug)}
                />
              ))}
            </div>
          </div>

          {/* Size selection */}
          <div className="mt-7">
            <div className="flex items-center justify-between gap-4">
              <p className="text-xs font-medium tracking-[0.14em] text-subtle uppercase">
                Ukuran EU
              </p>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(true)}
                className="cursor-pointer text-xs text-foreground underline underline-offset-4 hover:text-accent"
              >
                Panduan & Rekomendasi Ukuran
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {product.sizes.map((size) => {
                const variant = variantsForColor.find(
                  (v) => v.sizeCode === size.code
                );
                const outOfStock = !variant || variant.availableStock <= 0;
                return (
                  <SizeChip
                    key={size.id}
                    label={size.euSize}
                    selected={selectedSizeCode === size.code}
                    outOfStock={outOfStock}
                    onClick={() => setSelectedSizeCode(size.code)}
                  />
                );
              })}
            </div>

            <div className="mt-3 text-xs">
              {selectedVariant ? (
                <p
                  className={
                    selectedVariant.availableStock <= 3
                      ? "font-medium text-warning"
                      : "text-success"
                  }
                >
                  SKU {selectedVariant.sku} · Stok tersedia:{" "}
                  {selectedVariant.availableStock} pasang
                </p>
              ) : (
                <p className="text-subtle">
                  {product.fitNote ?? "Pilih ukuran untuk melihat ketersediaan stok."}
                </p>
              )}
            </div>
          </div>

          {/* Action buttons */}
          <div className="mt-7 flex flex-col gap-3">
            <Button
              variant="primary"
              size="lg"
              className="w-full"
              loading={buyingNow}
              disabled={!selectedVariant || addingToCart || buyingNow}
              onClick={() => addSelectedVariant(true)}
            >
              Beli Sekarang
            </Button>

            <Button
              variant="secondary"
              size="md"
              className="w-full"
              loading={addingToCart}
              disabled={!selectedVariant || addingToCart || buyingNow}
              onClick={() => addSelectedVariant()}
            >
              Tambah ke Keranjang
            </Button>

            <Button
              variant="secondary"
              size="md"
              className="w-full"
              loading={savingWishlist}
              aria-pressed={wishlistSaved}
              onClick={async () => {
                setSavingWishlist(true);
                try {
                  const res = await fetch(
                    wishlistSaved
                      ? `/api/wishlist/${encodeURIComponent(product.id)}`
                      : "/api/wishlist",
                    wishlistSaved
                      ? { method: "DELETE" }
                      : {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ productId: product.id }),
                        }
                  );
                  const data = (await res.json()) as { error?: string };
                  if (res.ok) {
                    setWishlistSaved((saved) => !saved);
                    notify({
                      tone: "success",
                      title: wishlistSaved ? "Dihapus dari Wishlist" : "Tersimpan di Wishlist",
                      description: product.name,
                    });
                  } else {
                    notify({
                      tone: res.status === 401 || res.status === 503 ? "warning" : "danger",
                      title:
                        res.status === 401
                          ? "Silakan Masuk Terlebih Dahulu"
                          : res.status === 503
                            ? "Layanan Belum Tersedia"
                            : "Gagal Menyimpan",
                      description:
                        res.status === 503
                          ? "Layanan wishlist sedang tidak tersedia saat ini."
                          : data.error,
                    });
                  }
                } catch {
                  notify({
                    tone: "danger",
                    title: "Gangguan Jaringan",
                    description: "Gagal terhubung ke server.",
                  });
                } finally {
                  setSavingWishlist(false);
                }
              }}
            >
              <HeartIcon
                width={16}
                height={16}
                fill={wishlistSaved ? "currentColor" : "none"}
                className="transition-transform duration-[var(--duration-fast)]"
              />
              {wishlistSaved ? "Hapus dari Wishlist" : "Simpan ke Wishlist"}
            </Button>
          </div>

          {/* Restock alert */}
          {outOfStockForColor ? (
            <form
              onSubmit={handleRestockSubmit}
              noValidate
              className="mt-7 border border-border bg-surface p-4"
            >
              <p className="text-[11px] font-semibold tracking-[0.18em] text-accent uppercase">
                Ukuran Habis? Kabari Saat Restock
              </p>
              <div className="mt-3 grid gap-2 sm:grid-cols-[120px_1fr_auto]">
                <div>
                  <label htmlFor="restock-size" className="sr-only">
                    Pilih ukuran habis
                  </label>
                  <Select
                    id="restock-size"
                    value={restockVariantId || (outOfStockVariants[0]?.id ?? "")}
                    onChange={(e) => setRestockVariantId(e.target.value)}
                  >
                    {outOfStockVariants.map((variant) => (
                      <option key={variant.id} value={variant.id}>
                        EU {variant.euSize}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label htmlFor="restock-email" className="sr-only">
                    Email notifikasi restock
                  </label>
                  <Input
                    id="restock-email"
                    type="email"
                    value={restockEmail}
                    onChange={(e) => setRestockEmail(e.target.value)}
                    placeholder="Alamat email Anda"
                  />
                </div>
                <Button
                  type="submit"
                  variant="secondary"
                  size="md"
                  loading={restockLoading}
                >
                  Ingatkan
                </Button>
              </div>
              {restockError ? (
                <p role="alert" className="mt-2 text-xs text-danger">
                  {restockError}
                </p>
              ) : null}
              {restockStatus ? (
                <p role="status" className="mt-2 text-xs text-success">
                  {restockStatus}
                </p>
              ) : null}
            </form>
          ) : null}

          {/* Shipping Estimate */}
          <form
            onSubmit={handleShippingEstimate}
            noValidate
            className="mt-7 border-t border-border pt-6"
          >
            <Field
              id="shipping-postal-code"
              label="Estimasi Pengiriman (Kode Pos)"
              hint="Masukkan 5 digit kode pos tujuan untuk memeriksa tarif dan estimasi kurir."
            >
              <div className="flex gap-2">
                <Input
                  id="shipping-postal-code"
                  inputMode="numeric"
                  maxLength={5}
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="Contoh: 12190"
                />
                <Button
                  type="submit"
                  variant="secondary"
                  size="md"
                  loading={shippingLoading}
                >
                  Cek
                </Button>
              </div>
            </Field>
            {shippingError ? (
              <p role="alert" className="mt-2 text-xs text-warning">
                {shippingError}
              </p>
            ) : null}
            {shippingMessage ? (
              <p role="status" className="mt-2 text-xs text-success">
                {shippingMessage}
              </p>
            ) : null}
            {shippingRates.length > 0 ? (
              <ul className="mt-3 divide-y divide-border border border-border bg-surface text-xs">
                {shippingRates.slice(0, 4).map((rate) => (
                  <li
                    key={`${rate.courierCode}:${rate.courierService}`}
                    className="flex items-center justify-between gap-3 px-3 py-2"
                  >
                    <div>
                      <span className="font-medium text-foreground">
                        {rate.courierName} — {rate.courierServiceName}
                      </span>
                      <span className="block text-[11px] text-subtle">
                        {rate.estimatedDeliveryText}
                      </span>
                    </div>
                    <span className="font-medium text-foreground tabular-nums">
                      {formatIdr(rate.costIdr)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </form>

          {/* Details Accordion */}
          <div className="mt-8">
            <Accordion items={detailsAccordion} defaultOpenId="material" />
          </div>
        </div>
      </div>

      {/* Size Guide Modal */}
      <Modal
        open={sizeGuideOpen}
        onClose={() => setSizeGuideOpen(false)}
        size="lg"
        title="Panduan & Rekomendasi Ukuran M1"
        description="Ukur panjang kaki dari tumit belakang hingga ujung jari terpanjang pada posisi berdiri."
      >
        <SizeGuideCalculator />
      </Modal>
    </div>
  );
}
