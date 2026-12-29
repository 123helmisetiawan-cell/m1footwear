"use client";

import { useState } from "react";
import {
  Accordion,
  Badge,
  Button,
  CardBody,
  CardMedia,
  Checkbox,
  ColorSwatch,
  Drawer,
  EditorialCard,
  EmptyState,
  Field,
  Input,
  Modal,
  Price,
  Select,
  SizeChip,
  Skeleton,
  Textarea,
  useToast,
} from "@/components/ui";
import { ArrowRightIcon } from "@/components/ui/icons";

const DEMO_COLORS = [
  { name: "Charcoal", hexCode: "#151515" },
  { name: "Off White", hexCode: "#F4F1EA" },
  { name: "Deep Oxblood", hexCode: "#6E262C" },
  { name: "Sandstone", hexCode: "#B8A994" },
];

const DEMO_SIZES = [
  { label: "39", outOfStock: false },
  { label: "40", outOfStock: false },
  { label: "41", outOfStock: true },
  { label: "42", outOfStock: false },
  { label: "43", outOfStock: false },
  { label: "44", outOfStock: true },
];

const DEMO_ACCORDION = [
  {
    id: "material",
    title: "Material & Konstruksi",
    content:
      "Panel rincian untuk upper, lining, midsole, dan outsole pada halaman detail produk.",
  },
  {
    id: "pengiriman",
    title: "Estimasi Pengiriman (Biteship)",
    content:
      "Tarif dan estimasi pengiriman selalu berasal dari provider Biteship atau konfigurasi tervalidasi — tidak dikarang di frontend.",
  },
  {
    id: "retur",
    title: "Kebijakan Retur & Penukaran",
    content:
      "Penukaran ukuran dan pengembalian mengikuti status pesanan selesai serta inspeksi kondisi barang.",
  },
];

export function DesignSystemShowcase() {
  const { notify } = useToast();
  const [selectedColor, setSelectedColor] = useState("Deep Oxblood");
  const [selectedSize, setSelectedSize] = useState("42");
  const [modalOpen, setModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [demoInput, setDemoInput] = useState("");
  const [demoConsent, setDemoConsent] = useState(false);

  const triggerLoading = () => {
    setLoadingDemo(true);
    window.setTimeout(() => {
      setLoadingDemo(false);
      notify({
        tone: "success",
        title: "Aksi Selesai",
        description: "State loading tombol dan notifikasi live-region bekerja normal.",
      });
    }, 900);
  };

  return (
    <div className="flex flex-col gap-16">
      {/* Buttons */}
      <section aria-labelledby="ds-buttons">
        <h2
          id="ds-buttons"
          className="border-b border-border pb-3 font-serif text-3xl font-medium text-foreground"
        >
          Tombol & Aksi
        </h2>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button variant="primary" onClick={triggerLoading} loading={loadingDemo}>
            Primary
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              notify({
                tone: "neutral",
                title: "Secondary Diklik",
                description: "Varian outline tegas dengan kontras tinggi.",
              })
            }
          >
            Secondary
          </Button>
          <Button
            variant="accent"
            onClick={() =>
              notify({
                tone: "success",
                title: "Aksen Deep Oxblood",
                description: "Digunakan hemat untuk aksi utama berprioritas tinggi.",
              })
            }
          >
            Accent
          </Button>
          <Button
            variant="ghost"
            onClick={() =>
              notify({
                tone: "warning",
                title: "Ghost Button",
                description: "Varian halus untuk kontrol sekunder.",
              })
            }
          >
            Ghost
          </Button>
          <Button
            variant="link"
            onClick={() =>
              notify({
                tone: "neutral",
                title: "Link Button",
                description: "Digunakan untuk aksi kontekstual inline.",
              })
            }
          >
            <span>Lihat detail</span>
            <ArrowRightIcon width={14} height={14} />
          </Button>
          <Button variant="primary" disabled>
            Disabled
          </Button>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button size="sm" variant="secondary" onClick={() => setModalOpen(true)}>
            Buka Modal
          </Button>
          <Button size="md" variant="secondary" onClick={() => setDrawerOpen(true)}>
            Buka Drawer
          </Button>
          <Button
            size="lg"
            variant="secondary"
            onClick={() =>
              notify({
                tone: "danger",
                title: "Contoh Error",
                description: "Notifikasi live-region untuk validasi atau kegagalan jaringan.",
              })
            }
          >
            Uji Toast Error
          </Button>
        </div>
      </section>

      {/* Badges & Prices */}
      <section aria-labelledby="ds-badges">
        <h2
          id="ds-badges"
          className="border-b border-border pb-3 font-serif text-3xl font-medium text-foreground"
        >
          Badge & Format Harga (IDR Integer)
        </h2>
        <div className="mt-6 flex flex-wrap items-center gap-2.5">
          <Badge variant="default">Default</Badge>
          <Badge variant="accent">New Arrival</Badge>
          <Badge variant="muted">Multi-Category</Badge>
          <Badge variant="outline">EU 39–44</Badge>
          <Badge variant="success">Tersedia</Badge>
          <Badge variant="warning">Menunggu Pembayaran</Badge>
          <Badge variant="danger">Stok Habis</Badge>
        </div>

        <div className="mt-6 flex flex-wrap items-baseline gap-8 border border-border bg-surface p-6">
          <Price amountIdr={249000} size="sm" />
          <Price amountIdr={349000} compareAtIdr={429000} size="md" />
          <Price amountIdr={489000} size="lg" />
        </div>
      </section>

      {/* Variant Selectors */}
      <section aria-labelledby="ds-variants">
        <h2
          id="ds-variants"
          className="border-b border-border pb-3 font-serif text-3xl font-medium text-foreground"
        >
          Pemilih Warna & Ukuran (Stok Nol Dinonaktifkan)
        </h2>
        <div className="mt-6 grid gap-8 md:grid-cols-2">
          <div className="border border-border bg-surface p-6">
            <p className="text-xs font-medium tracking-[0.14em] text-subtle uppercase">
              Warna Terpilih:{" "}
              <span className="text-foreground">{selectedColor}</span>
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              {DEMO_COLORS.map((color) => (
                <ColorSwatch
                  key={color.name}
                  name={color.name}
                  hexCode={color.hexCode}
                  selected={selectedColor === color.name}
                  onClick={() => setSelectedColor(color.name)}
                />
              ))}
            </div>
          </div>

          <div className="border border-border bg-surface p-6">
            <p className="text-xs font-medium tracking-[0.14em] text-subtle uppercase">
              Ukuran Terpilih:{" "}
              <span className="text-foreground">EU {selectedSize}</span>
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {DEMO_SIZES.map((size) => (
                <SizeChip
                  key={size.label}
                  label={size.label}
                  selected={selectedSize === size.label}
                  outOfStock={size.outOfStock}
                  onClick={() => setSelectedSize(size.label)}
                />
              ))}
            </div>
            <p className="mt-3 text-xs text-subtle">
              Ukuran 41 dan 44 dicoret dan dinonaktifkan sebagai contoh stok nol.
            </p>
          </div>
        </div>
      </section>

      {/* Form Controls */}
      <section aria-labelledby="ds-forms">
        <h2
          id="ds-forms"
          className="border-b border-border pb-3 font-serif text-3xl font-medium text-foreground"
        >
          Form & Validasi
        </h2>
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <Field
            id="ds-name"
            label="Nama Penerima"
            required
            hint="Gunakan nama sesuai alamat pengiriman."
          >
            <Input
              id="ds-name"
              value={demoInput}
              onChange={(event) => setDemoInput(event.target.value)}
              placeholder="Contoh: Adi Pratama"
            />
          </Field>

          <Field
            id="ds-category"
            label="Kategori"
            hint="Pilih salah satu kategori utama M1."
          >
            <Select id="ds-category" defaultValue="sneakers">
              <option value="sneakers">Sneakers</option>
              <option value="formal">Formal</option>
              <option value="running">Running</option>
              <option value="multi-category">Multi-Category</option>
            </Select>
          </Field>

          <Field
            id="ds-error"
            label="Kode Pos (Contoh Error)"
            error="Kode pos Indonesia harus terdiri dari 5 digit angka."
          >
            <Input id="ds-error" defaultValue="12AB" hasError />
          </Field>

          <Field id="ds-notes" label="Catatan Pengiriman">
            <Textarea id="ds-notes" placeholder="Patokan rumah atau jam penerimaan..." />
          </Field>

          <div className="md:col-span-2">
            <Checkbox
              id="ds-consent"
              checked={demoConsent}
              onChange={(event) => setDemoConsent(event.target.checked)}
              label="Contoh checkbox persetujuan komunikasi & kebijakan privasi."
            />
          </div>
        </div>
      </section>

      {/* Editorial Cards & Skeletons */}
      <section aria-labelledby="ds-cards">
        <h2
          id="ds-cards"
          className="border-b border-border pb-3 font-serif text-3xl font-medium text-foreground"
        >
          Struktur Kartu Editorial & Skeleton
        </h2>
        <p className="mt-3 text-sm text-muted">
          Menggunakan rasio gambar konsisten (4:5) dan sudut tegas. Data produk
          asli dimuat dari katalog MySQL.
        </p>

        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <EditorialCard>
            <CardMedia ratio="4/5">
              <div className="flex h-full flex-col justify-between p-5">
                <Badge variant="outline" className="self-start">
                  Slot Media 4:5
                </Badge>
                <p className="font-serif text-2xl text-subtle">Foto Produk</p>
              </div>
            </CardMedia>
            <CardBody>
              <p className="text-[11px] font-medium tracking-[0.16em] text-subtle uppercase">
                Kategori Specimen
              </p>
              <h3 className="mt-1 font-serif text-xl font-medium text-foreground">
                Slot Kartu Produk
              </h3>
              <div className="mt-3 flex items-center justify-between">
                <Price amountIdr={349000} />
                <span className="text-xs text-subtle">4 Warna</span>
              </div>
            </CardBody>
          </EditorialCard>

          <EditorialCard>
            <CardMedia ratio="4/5">
              <div className="flex h-full flex-col justify-between p-5">
                <Badge variant="accent" className="self-start">
                  3D Tersedia
                </Badge>
                <p className="font-serif text-2xl text-subtle">Foto → GLB</p>
              </div>
            </CardMedia>
            <CardBody>
              <p className="text-[11px] font-medium tracking-[0.16em] text-subtle uppercase">
                Mode Lazy Load
              </p>
              <h3 className="mt-1 font-serif text-xl font-medium text-foreground">
                Slot Kartu dengan Model 3D
              </h3>
              <div className="mt-3 flex items-center justify-between">
                <Price amountIdr={459000} />
                <span className="text-xs text-subtle">GLB Opsional</span>
              </div>
            </CardBody>
          </EditorialCard>

          <EditorialCard>
            <CardMedia ratio="4/5">
              <Skeleton className="h-full" />
            </CardMedia>
            <CardBody>
              <Skeleton className="h-3 w-24" />
              <Skeleton className="mt-2 h-5 w-3/4" />
              <Skeleton className="mt-4 h-4 w-1/3" />
            </CardBody>
          </EditorialCard>
        </div>
      </section>

      {/* Accordion & Empty State */}
      <section aria-labelledby="ds-disclosure" className="grid gap-10 lg:grid-cols-2">
        <div>
          <h2
            id="ds-disclosure"
            className="border-b border-border pb-3 font-serif text-3xl font-medium text-foreground"
          >
            Accordion
          </h2>
          <Accordion items={DEMO_ACCORDION} defaultOpenId="material" className="mt-6" />
        </div>

        <div>
          <h2 className="border-b border-border pb-3 font-serif text-3xl font-medium text-foreground">
            Empty State
          </h2>
          <div className="mt-6">
            <EmptyState
              eyebrow="Filter Kosong"
              title="Tidak ada hasil yang cocok"
              description="Komponen reusable untuk hasil pencarian kosong, wishlist kosong, atau riwayat pesanan baru."
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    notify({
                      tone: "neutral",
                      title: "Filter Direset",
                      description: "Contoh aksi reset filter pada empty state.",
                    })
                  }
                >
                  Reset Filter
                </Button>
              }
            />
          </div>
        </div>
      </section>

      {/* Modal & Drawer demos */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Contoh Dialog Editorial"
        description="Mendukung tombol Escape, klik backdrop, dan pengembalian fokus keyboard."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setModalOpen(false)}>
              Tutup
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setModalOpen(false);
                notify({ tone: "success", title: "Konfirmasi Disimpan" });
              }}
            >
              Konfirmasi
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-muted">
          Komponen Modal ini akan dipakai untuk panduan ukuran interaktif,
          konfirmasi pembatalan pesanan, dan peringatan penyesuaian keranjang.
        </p>
      </Modal>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Contoh Drawer Panel"
        description="Panel slide-over yang menghormati prefers-reduced-motion."
        footer={
          <Button
            variant="primary"
            className="w-full"
            onClick={() => setDrawerOpen(false)}
          >
            Selesai
          </Button>
        }
      >
        <p className="text-sm leading-relaxed text-muted">
          Komponen Drawer dipakai untuk navigasi mobile, panel pencarian, filter
          katalog mobile, serta keranjang belanja cepat.
        </p>
      </Drawer>
    </div>
  );
}
