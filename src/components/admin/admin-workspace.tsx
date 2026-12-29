"use client";

import { useEffect, useMemo, useState } from "react";

type AdminSection =
  | "inventory"
  | "orders"
  | "vouchers"
  | "customers"
  | "reviews"
  | "returns"
  | "support"
  | "cms"
  | "staff"
  | "settings"
  | "audit"
  | "reports";

type AdminRow = Record<string, unknown>;

const SECTION_COPY: Record<
  AdminSection,
  { title: string; eyebrow: string; description: string; columns: Array<[string, string]> }
> = {
  inventory: {
    title: "Inventaris",
    eyebrow: "Operasional Toko",
    description: "Stok tersedia, stok terreservasi, dan riwayat pergerakan stok per varian.",
    columns: [
      ["variant.product.name", "Produk"],
      ["variant.sku", "SKU"],
      ["variant.color.name", "Warna"],
      ["variant.size.euSize", "Ukuran"],
      ["onHandQty", "Stok fisik"],
      ["reservedQty", "Terreservasi"],
      ["lowStockThreshold", "Ambang minimum"],
    ],
  },
  orders: {
    title: "Pesanan",
    eyebrow: "Operasional Toko",
    description: "Daftar transaksi dan status pembayaran, pemenuhan, serta pengiriman.",
    columns: [
      ["orderNumber", "Nomor"],
      ["user.name", "Pelanggan"],
      ["status", "Status"],
      ["totalIdr", "Total"],
      ["shipment.waybillNumber", "Nomor resi"],
      ["createdAt", "Tanggal"],
    ],
  },
  vouchers: {
    title: "Voucher & Promo",
    eyebrow: "Pemasaran",
    description: "Kode promo, batas penggunaan, kategori, dan masa berlaku.",
    columns: [
      ["code", "Kode"],
      ["name", "Nama"],
      ["type", "Jenis"],
      ["value", "Nilai"],
      ["usedCount", "Terpakai"],
      ["globalQuota", "Kuota"],
      ["isActive", "Status"],
      ["endsAt", "Berakhir"],
    ],
  },
  customers: {
    title: "Pelanggan",
    eyebrow: "Hubungan Pelanggan",
    description: "Profil pelanggan dan jumlah transaksi yang tercatat.",
    columns: [
      ["name", "Nama"],
      ["email", "Email"],
      ["phone", "Telepon"],
      ["_count.orders", "Pesanan"],
      ["banned", "Akun dibatasi"],
      ["createdAt", "Terdaftar"],
    ],
  },
  reviews: {
    title: "Review",
    eyebrow: "Moderasi",
    description: "Ulasan produk, rating, dan status moderasi.",
    columns: [
      ["product.name", "Produk"],
      ["user.name", "Pelanggan"],
      ["rating", "Rating"],
      ["title", "Judul"],
      ["status", "Status"],
      ["createdAt", "Tanggal"],
    ],
  },
  returns: {
    title: "Retur & Refund",
    eyebrow: "Layanan Pesanan",
    description: "Permintaan retur, penukaran, dan refund beserta status penanganannya.",
    columns: [
      ["returnNumber", "Nomor retur"],
      ["order.orderNumber", "Pesanan"],
      ["user.name", "Pelanggan"],
      ["type", "Jenis"],
      ["status", "Status"],
      ["refundAmountIdr", "Refund"],
      ["createdAt", "Tanggal"],
    ],
  },
  support: {
    title: "Customer Support",
    eyebrow: "Layanan Pelanggan",
    description: "Tiket dukungan dan status penanganan pelanggan.",
    columns: [
      ["ticketNumber", "Nomor tiket"],
      ["subject", "Subjek"],
      ["category", "Kategori"],
      ["priority", "Prioritas"],
      ["status", "Status"],
      ["createdAt", "Dibuat"],
    ],
  },
  cms: {
    title: "CMS Konten",
    eyebrow: "Konten Toko",
    description: "Konten situs, status publikasi, dan waktu pembaruan.",
    columns: [
      ["key", "Kunci"],
      ["title", "Judul"],
      ["status", "Status"],
      ["publishedAt", "Dipublikasikan"],
      ["updatedAt", "Diperbarui"],
    ],
  },
  staff: {
    title: "Staf",
    eyebrow: "Akses Admin",
    description: "Akun internal, peran, dan status akses.",
    columns: [
      ["name", "Nama"],
      ["email", "Email"],
      ["roleKey", "Peran"],
      ["banned", "Akses dibatasi"],
      ["createdAt", "Dibuat"],
    ],
  },
  settings: {
    title: "Pengaturan Toko",
    eyebrow: "Konfigurasi",
    description: "Identitas toko, kontak, zona waktu, dan kebijakan.",
    columns: [
      ["storeName", "Nama toko"],
      ["contactEmail", "Email"],
      ["contactPhone", "Telepon"],
      ["currency", "Mata uang"],
      ["timezone", "Zona waktu"],
      ["updatedAt", "Diperbarui"],
    ],
  },
  audit: {
    title: "Audit Log",
    eyebrow: "Keamanan & Kepatuhan",
    description: "Jejak perubahan admin dengan actor, entitas, dan waktu.",
    columns: [
      ["createdAt", "Waktu"],
      ["actorEmail", "Aktor"],
      ["actorRole", "Peran"],
      ["action", "Aksi"],
      ["entityType", "Entitas"],
      ["entityId", "ID entitas"],
    ],
  },
  reports: {
    title: "Laporan",
    eyebrow: "Analitik",
    description: "Ringkasan transaksi berdasarkan data pesanan yang tercatat.",
    columns: [
      ["orderNumber", "Pesanan"],
      ["status", "Status"],
      ["subtotalIdr", "Subtotal"],
      ["totalIdr", "Total"],
      ["createdAt", "Tanggal"],
      ["paidAt", "Dibayar"],
    ],
  },
};

function getValue(row: AdminRow, path: string): unknown {
  return path.split(".").reduce<unknown>((current, key) => {
    if (typeof current !== "object" || current === null) return undefined;
    return (current as Record<string, unknown>)[key];
  }, row);
}

function displayValue(value: unknown, column: string): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Ya" : "Tidak";
  if (typeof value === "number" && column.toLowerCase().includes("idr")) {
    return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);
  }
  if (typeof value === "string" && /^\d{4}-\d\d-\d\d/.test(value)) {
    return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: value.includes("T") ? "short" : undefined }).format(new Date(value));
  }
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export function AdminWorkspace({ section }: { section: string }) {
  const moduleName = section as AdminSection;
  const config = SECTION_COPY[moduleName];
  const [items, setItems] = useState<AdminRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/admin/${moduleName}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "Gagal memuat data admin.");
        setItems(Array.isArray(payload.items) ? payload.items : []);
      })
      .catch((caught: unknown) => {
        if (!controller.signal.aborted) {
          setError(caught instanceof Error ? caught.message : "Gagal memuat data admin.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [moduleName]);

  useEffect(() => {
    const handleSearch = (event: Event) => {
      setSearch((event as CustomEvent<string>).detail ?? "");
    };
    window.addEventListener("m1-admin-search", handleSearch);
    return () => window.removeEventListener("m1-admin-search", handleSearch);
  }, []);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return items;
    return items.filter((item) =>
      config.columns.some(([path]) => displayValue(getValue(item, path), path).toLowerCase().includes(query))
    );
  }, [config.columns, items, search]);

  async function performAction(body: Record<string, unknown>, method: "POST" | "PATCH" = "PATCH"): Promise<boolean> {
    setActionError(null);
    try {
      const response = await fetch(`/api/admin/${moduleName}`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Gagal menyimpan perubahan.");
      const refreshed = await fetch(`/api/admin/${moduleName}`, { cache: "no-store" });
      const refreshedPayload = await refreshed.json();
      if (!refreshed.ok) throw new Error(refreshedPayload.error ?? "Gagal memuat ulang data.");
      setItems(Array.isArray(refreshedPayload.items) ? refreshedPayload.items : []);
      return true;
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : "Gagal menyimpan perubahan.");
      return false;
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">{config.eyebrow}</p>
        <h1 className="mt-2 font-serif text-4xl font-medium">{config.title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">{config.description}</p>
      </header>

      {error ? <p role="alert" className="border border-danger bg-danger-soft p-4 text-sm text-danger">{error}</p> : null}
      {actionError ? <p role="alert" className="border border-danger bg-danger-soft p-4 text-sm text-danger">{actionError}</p> : null}

      {moduleName === "vouchers" ? (
        <CreateVoucherForm onCreate={(body) => performAction(body, "POST")} />
      ) : null}
      {moduleName === "cms" ? (
        <CreateCmsForm onCreate={(body) => performAction(body, "POST")} />
      ) : null}
      {moduleName === "settings" ? (
        <StoreSettingsForm settings={items[0] ?? {}} onSave={performAction} />
      ) : null}

      <div className="flex items-center justify-between border-y border-border py-3 text-xs">
        <span>{loading ? "Memuat data..." : `${filteredItems.length} data ditampilkan`}</span>
        <span className="text-muted">Maksimal 100–200 catatan terbaru</span>
      </div>

      <div className="overflow-x-auto border border-border bg-surface">
        <table className="w-full min-w-[760px] text-left text-xs">
          <thead className="bg-surface-muted text-[9px] uppercase tracking-[0.14em]">
            <tr>
              {config.columns.map(([, label]) => (
                <th key={label} className="whitespace-nowrap px-4 py-3 font-semibold">{label}</th>
              ))}
              {["inventory", "orders", "vouchers", "customers", "reviews", "returns", "support", "cms", "staff"].includes(moduleName) ? (
                <th className="whitespace-nowrap px-4 py-3 font-semibold">Aksi</th>
              ) : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filteredItems.map((item, index) => (
              <tr key={String(item.id ?? item.orderNumber ?? item.code ?? item.key ?? index)}>
                {config.columns.map(([path]) => (
                  <td key={path} className="max-w-64 px-4 py-3 align-top">
                    <span className="line-clamp-2 break-words">
                      {displayValue(getValue(item, path), path)}
                    </span>
                  </td>
                ))}
                {["inventory", "orders", "vouchers", "customers", "reviews", "returns", "support", "cms", "staff"].includes(moduleName) ? (
                  <td className="px-4 py-3 align-top">
                    <WorkspaceActions
                      section={moduleName}
                      row={item}
                      onAction={performAction}
                    />
                  </td>
                ) : null}
              </tr>
            ))}
            {!loading && filteredItems.length === 0 ? (
              <tr>
                <td colSpan={config.columns.length + (["inventory", "orders", "vouchers", "customers", "reviews", "returns", "support", "cms", "staff"].includes(moduleName) ? 1 : 0)} className="px-4 py-12 text-center text-muted">
                  {error ? "Data tidak dapat dimuat." : search ? "Tidak ada data yang cocok dengan pencarian." : "Belum ada data untuk ditampilkan."}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CreateVoucherForm({
  onCreate,
}: {
  onCreate: (body: Record<string, unknown>) => Promise<boolean>;
}) {
  const [saving, setSaving] = useState(false);
  const now = new Date();
  const startValue = new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  const endValue = new Date(now.getTime() + 7 * 24 * 60 * 60_000 - now.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setSaving(true);
    try {
      const saved = await onCreate({
        code: String(form.get("code") ?? ""),
        name: String(form.get("name") ?? ""),
        type: String(form.get("type") ?? ""),
        value: Number(form.get("value")),
        minOrderIdr: Number(form.get("minOrderIdr") ?? 0),
        globalQuota: form.get("globalQuota") ? Number(form.get("globalQuota")) : null,
        startsAt: new Date(String(form.get("startsAt"))).toISOString(),
        endsAt: new Date(String(form.get("endsAt"))).toISOString(),
      });
      if (saved) formElement.reset();
    } finally {
      setSaving(false);
    }
  }

  return (
    <details className="border border-border bg-surface">
      <summary className="cursor-pointer px-4 py-3 text-xs font-medium uppercase tracking-[0.12em]">
        Tambah voucher
      </summary>
      <form onSubmit={(event) => void submit(event)} className="grid gap-3 border-t border-border p-4 sm:grid-cols-2 lg:grid-cols-4">
        <input name="code" required placeholder="Kode voucher" className="h-10 border border-border bg-background px-3 text-xs" />
        <input name="name" required placeholder="Nama promo" className="h-10 border border-border bg-background px-3 text-xs" />
        <select name="type" className="h-10 border border-border bg-background px-3 text-xs">
          <option value="PERCENTAGE">Persentase</option>
          <option value="FIXED_AMOUNT">Nominal tetap</option>
        </select>
        <input name="value" required type="number" min="1" placeholder="Nilai diskon" className="h-10 border border-border bg-background px-3 text-xs" />
        <input name="minOrderIdr" type="number" min="0" placeholder="Minimum transaksi (IDR)" className="h-10 border border-border bg-background px-3 text-xs" />
        <input name="globalQuota" type="number" min="1" placeholder="Kuota total (opsional)" className="h-10 border border-border bg-background px-3 text-xs" />
        <label className="text-[10px] text-muted">Mulai<input name="startsAt" type="datetime-local" defaultValue={startValue} required className="mt-1 h-10 w-full border border-border bg-background px-2 text-xs text-foreground" /></label>
        <label className="text-[10px] text-muted">Berakhir<input name="endsAt" type="datetime-local" defaultValue={endValue} required className="mt-1 h-10 w-full border border-border bg-background px-2 text-xs text-foreground" /></label>
        <button disabled={saving} className="min-h-10 bg-foreground px-4 text-xs uppercase tracking-[0.12em] text-inverse disabled:opacity-50 sm:col-span-2 lg:col-span-4">
          {saving ? "Menyimpan..." : "Simpan voucher"}
        </button>
      </form>
    </details>
  );
}

function CreateCmsForm({
  onCreate,
}: {
  onCreate: (body: Record<string, unknown>) => Promise<boolean>;
}) {
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    let content: unknown;
    try {
      content = JSON.parse(String(form.get("content") ?? "{}"));
    } catch {
      setFormError("Konten harus berupa JSON yang valid.");
      return;
    }
    setFormError(null);
    setSaving(true);
    try {
      const saved = await onCreate({
        key: String(form.get("key") ?? ""),
        title: String(form.get("title") ?? ""),
        content,
        status: String(form.get("status") ?? "DRAFT"),
      });
      if (saved) formElement.reset();
    } finally {
      setSaving(false);
    }
  }

  return (
    <details className="border border-border bg-surface">
      <summary className="cursor-pointer px-4 py-3 text-xs font-medium uppercase tracking-[0.12em]">
        Tambah konten
      </summary>
      <form onSubmit={(event) => void submit(event)} className="grid gap-3 border-t border-border p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <input name="key" required placeholder="Kunci konten, mis. faq.shipping" className="h-10 border border-border bg-background px-3 text-xs" />
          <input name="title" required placeholder="Judul konten" className="h-10 border border-border bg-background px-3 text-xs" />
        </div>
        <textarea name="content" required defaultValue="{}" rows={5} aria-label="Konten dalam format JSON" className="border border-border bg-background p-3 font-mono text-xs" />
        <div className="flex flex-wrap items-center gap-3">
          <select name="status" className="h-10 border border-border bg-background px-3 text-xs">
            <option value="DRAFT">Draft</option>
            <option value="PUBLISHED">Published</option>
          </select>
          <button disabled={saving} className="min-h-10 bg-foreground px-4 text-xs uppercase tracking-[0.12em] text-inverse disabled:opacity-50">
            {saving ? "Menyimpan..." : "Simpan konten"}
          </button>
        </div>
        {formError ? <p role="alert" className="text-xs text-danger">{formError}</p> : null}
      </form>
    </details>
  );
}

function StoreSettingsForm({
  settings,
  onSave,
}: {
  settings: AdminRow;
  onSave: (body: Record<string, unknown>) => Promise<boolean>;
}) {
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    try {
      await onSave({
        storeName: String(form.get("storeName") ?? ""),
        contactEmail: String(form.get("contactEmail") ?? "") || null,
        contactPhone: String(form.get("contactPhone") ?? "") || null,
        businessAddress: String(form.get("businessAddress") ?? "") || null,
        timezone: String(form.get("timezone") ?? ""),
        shippingPolicy: String(form.get("shippingPolicy") ?? "") || null,
        returnPolicy: String(form.get("returnPolicy") ?? "") || null,
        seoTitle: String(form.get("seoTitle") ?? "") || null,
        seoDescription: String(form.get("seoDescription") ?? "") || null,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="grid gap-4 border border-border bg-surface p-5 sm:grid-cols-2">
      <label className="text-[10px] font-medium uppercase tracking-[0.1em] text-muted">Nama toko<input name="storeName" required defaultValue={String(settings.storeName ?? "M1 Footwear")} className="mt-2 h-10 w-full border border-border bg-background px-3 text-xs text-foreground" /></label>
      <label className="text-[10px] font-medium uppercase tracking-[0.1em] text-muted">Email<input name="contactEmail" type="email" defaultValue={String(settings.contactEmail ?? "")} className="mt-2 h-10 w-full border border-border bg-background px-3 text-xs text-foreground" /></label>
      <label className="text-[10px] font-medium uppercase tracking-[0.1em] text-muted">Telepon<input name="contactPhone" defaultValue={String(settings.contactPhone ?? "")} className="mt-2 h-10 w-full border border-border bg-background px-3 text-xs text-foreground" /></label>
      <label className="text-[10px] font-medium uppercase tracking-[0.1em] text-muted">Zona waktu<input name="timezone" required defaultValue={String(settings.timezone ?? "Asia/Jakarta")} className="mt-2 h-10 w-full border border-border bg-background px-3 text-xs text-foreground" /></label>
      <label className="text-[10px] font-medium uppercase tracking-[0.1em] text-muted sm:col-span-2">Alamat<textarea name="businessAddress" defaultValue={String(settings.businessAddress ?? "")} rows={2} className="mt-2 w-full border border-border bg-background p-3 text-xs text-foreground" /></label>
      <label className="text-[10px] font-medium uppercase tracking-[0.1em] text-muted">Kebijakan pengiriman<textarea name="shippingPolicy" defaultValue={String(settings.shippingPolicy ?? "")} rows={3} className="mt-2 w-full border border-border bg-background p-3 text-xs text-foreground" /></label>
      <label className="text-[10px] font-medium uppercase tracking-[0.1em] text-muted">Kebijakan retur<textarea name="returnPolicy" defaultValue={String(settings.returnPolicy ?? "")} rows={3} className="mt-2 w-full border border-border bg-background p-3 text-xs text-foreground" /></label>
      <label className="text-[10px] font-medium uppercase tracking-[0.1em] text-muted">SEO title<input name="seoTitle" defaultValue={String(settings.seoTitle ?? "")} className="mt-2 h-10 w-full border border-border bg-background px-3 text-xs text-foreground" /></label>
      <label className="text-[10px] font-medium uppercase tracking-[0.1em] text-muted">SEO description<input name="seoDescription" defaultValue={String(settings.seoDescription ?? "")} className="mt-2 h-10 w-full border border-border bg-background px-3 text-xs text-foreground" /></label>
      <button disabled={saving} className="min-h-10 bg-foreground px-4 text-xs uppercase tracking-[0.12em] text-inverse disabled:opacity-50 sm:col-span-2">
        {saving ? "Menyimpan..." : "Simpan pengaturan"}
      </button>
    </form>
  );
}

function WorkspaceActions({
  section,
  row,
  onAction,
}: {
  section: AdminSection;
  row: AdminRow;
  onAction: (body: Record<string, unknown>) => Promise<boolean>;
}) {
  const actionClass =
    "border border-border px-2.5 py-1.5 text-[10px] transition-colors hover:border-accent hover:text-accent disabled:opacity-50";
  const [pending, setPending] = useState(false);

  async function submit(body: Record<string, unknown>) {
    setPending(true);
    try {
      await onAction(body);
    } finally {
      setPending(false);
    }
  }

  if (section === "inventory") {
    return (
      <button
        type="button"
        disabled={pending}
        className={actionClass}
        onClick={() => {
          const value = window.prompt("Masukkan perubahan jumlah stok (gunakan tanda - untuk mengurangi).");
          if (!value) return;
          const quantityDelta = Number(value);
          if (!Number.isInteger(quantityDelta) || quantityDelta === 0) return;
          const reason = window.prompt("Alasan penyesuaian stok:");
          if (reason) void submit({ variantId: getValue(row, "variantId"), quantityDelta, reason });
        }}
      >
        Sesuaikan stok
      </button>
    );
  }

  if (section === "orders") {
    const transitions: Record<string, string> = {
      DIBAYAR: "DIPROSES",
      DIPROSES: "DIKIRIM",
      DIKIRIM: "SELESAI",
    };
    const nextStatus = transitions[String(row.status)];
    return nextStatus ? (
      <button
        type="button"
        disabled={pending}
        className={actionClass}
        onClick={() => {
          const reason = window.prompt(`Alasan perubahan status ke ${nextStatus}:`);
          if (reason) void submit({ orderNumber: row.orderNumber, nextStatus, reason });
        }}
      >
        {nextStatus === "DIPROSES" ? "Mulai proses" : nextStatus === "DIKIRIM" ? "Tandai dikirim" : "Selesaikan"}
      </button>
    ) : <span className="text-[10px] text-muted">—</span>;
  }

  if (section === "vouchers") {
    return (
      <button
        type="button"
        disabled={pending}
        className={actionClass}
        onClick={() => void submit({ id: row.id, isActive: !row.isActive })}
      >
        {row.isActive ? "Nonaktifkan" : "Aktifkan"}
      </button>
    );
  }

  if (section === "customers" || section === "staff") {
    return (
      <button
        type="button"
        disabled={pending}
        className={actionClass}
        onClick={() => void submit({ id: row.id, banned: !row.banned })}
      >
        {row.banned ? "Pulihkan akses" : "Batasi akses"}
      </button>
    );
  }

  if (section === "reviews") {
    return (
      <div className="flex flex-col gap-1">
        <button type="button" disabled={pending} className={actionClass} onClick={() => void submit({ id: row.id, status: "APPROVED" })}>
          Setujui
        </button>
        <button type="button" disabled={pending} className={actionClass} onClick={() => void submit({ id: row.id, status: "REJECTED" })}>
          Tolak
        </button>
      </div>
    );
  }

  if (section === "returns") {
    const nextStatus = row.status === "DIAJUKAN" ? "DISETUJUI" : row.status === "DISETUJUI" ? "BARANG_DITERIMA" : null;
    return nextStatus ? (
      <button
        type="button"
        disabled={pending}
        className={actionClass}
        onClick={() => {
          const adminNote = window.prompt("Catatan internal untuk permintaan retur:") ?? "";
          void submit({ id: row.id, status: nextStatus, adminNote });
        }}
      >
        {nextStatus === "DISETUJUI" ? "Setujui retur" : "Barang diterima"}
      </button>
    ) : <span className="text-[10px] text-muted">—</span>;
  }

  if (section === "support") {
    const nextStatus =
      row.status === "OPEN" ? "IN_PROGRESS" :
      row.status === "IN_PROGRESS" ? "RESOLVED" :
      row.status === "RESOLVED" ? "CLOSED" : null;
    return (
      <div className="flex flex-col gap-1">
        {nextStatus ? (
          <button type="button" disabled={pending} className={actionClass} onClick={() => void submit({ id: row.id, status: nextStatus })}>
            {nextStatus === "IN_PROGRESS" ? "Tangani" : nextStatus === "RESOLVED" ? "Selesaikan" : "Tutup tiket"}
          </button>
        ) : null}
        <button
          type="button"
          disabled={pending}
          className={actionClass}
          onClick={() => {
            const reply = window.prompt("Balasan untuk pelanggan:");
            if (reply) void submit({ id: row.id, reply });
          }}
        >
          Balas
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={pending}
      className={actionClass}
      onClick={() =>
        void submit({
          id: row.id,
          status: row.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED",
        })
      }
    >
      {row.status === "PUBLISHED" ? "Jadikan draft" : "Publikasikan"}
    </button>
  );
}
