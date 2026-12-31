"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea, Checkbox } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";

interface AdminProductImage {
  id: string;
  url: string;
  altText: string;
  angle: string | null;
  isPrimary: boolean;
  sortOrder: number;
  colorId: string | null;
}

interface AdminProduct {
  id: string;
  name: string;
  slug: string;
  skuPrefix: string;
  categoryId: string;
  category: { id: string; name: string };
  shortDescription: string | null;
  description: string;
  material: string | null;
  construction: string | null;
  careInstructions: string | null;
  fitNote: string | null;
  basePriceIdr: number;
  compareAtPriceIdr: number | null;
  weightGrams: number;
  isActive: boolean;
  isPublished: boolean;
  isNewArrival: boolean;
  isFeatured: boolean;
  isFeaturedBestSeller: boolean;
  bestSellerRank: number | null;
  seoTitle: string | null;
  seoDescription: string | null;
  images: AdminProductImage[];
  variants: Array<{ inventory: { onHandQty: number; reservedQty: number } | null }>;
}

interface AdminCatalogData {
  categories: Array<{ id: string; name: string }>;
  colors: Array<{ id: string; name: string }>;
  products: AdminProduct[];
}

export function AdminCatalog() {
  const [data, setData] = useState<AdminCatalogData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<AdminProduct | null>(null);
  const [showProductModal, setShowProductModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [imageProduct, setImageProduct] = useState<AdminProduct | null>(null);
  const [editingImage, setEditingImage] = useState<AdminProductImage | null>(null);
  const [search, setSearch] = useState("");

  async function loadCatalog() {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/catalog", { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Gagal memuat katalog.");
      setData(payload);
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal memuat katalog.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/catalog", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "Gagal memuat katalog.");
        setData(payload);
        setError(null);
      })
      .catch((caught: unknown) => {
        if (!controller.signal.aborted) {
          setError(caught instanceof Error ? caught.message : "Gagal memuat katalog.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const handleSearch = (event: Event) => {
      setSearch((event as CustomEvent<string>).detail ?? "");
    };
    window.addEventListener("m1-admin-search", handleSearch);
    return () => window.removeEventListener("m1-admin-search", handleSearch);
  }, []);

  function openProduct(product: AdminProduct | null) {
    setEditing(product);
    setShowProductModal(true);
  }

  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing && !data) return;
    setSaving(true);
    const form = new FormData(event.currentTarget);
    const body = {
      name: String(form.get("name") ?? ""),
      slug: String(form.get("slug") ?? ""),
      skuPrefix: String(form.get("skuPrefix") ?? ""),
      categoryId: String(form.get("categoryId") ?? ""),
      shortDescription: String(form.get("shortDescription") ?? "") || null,
      description: String(form.get("description") ?? ""),
      material: String(form.get("material") ?? "") || null,
      construction: String(form.get("construction") ?? "") || null,
      careInstructions: String(form.get("careInstructions") ?? "") || null,
      fitNote: String(form.get("fitNote") ?? "") || null,
      basePriceIdr: Number(form.get("basePriceIdr")),
      compareAtPriceIdr: form.get("compareAtPriceIdr") ? Number(form.get("compareAtPriceIdr")) : null,
      weightGrams: Number(form.get("weightGrams") ?? 900),
      isActive: form.get("isActive") === "on",
      isPublished: form.get("isPublished") === "on",
      isNewArrival: form.get("isNewArrival") === "on",
      isFeatured: form.get("isFeatured") === "on",
      isFeaturedBestSeller: form.get("isFeaturedBestSeller") === "on",
      bestSellerRank: form.get("bestSellerRank") ? Number(form.get("bestSellerRank")) : null,
      seoTitle: String(form.get("seoTitle") ?? "") || null,
      seoDescription: String(form.get("seoDescription") ?? "") || null,
    };

    try {
      const response = await fetch(
        editing ? `/api/admin/products/${editing.id}` : "/api/admin/products",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Gagal menyimpan produk.");
      setShowProductModal(false);
      setEditing(null);
      await loadCatalog();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal menyimpan produk.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteProduct(product: AdminProduct) {
    if (!window.confirm(`Hapus atau arsipkan produk "${product.name}"?`)) return;
    const response = await fetch(`/api/admin/products/${product.id}`, { method: "DELETE" });
    const payload = await response.json();
    if (!response.ok) setError(payload.error ?? "Gagal menghapus produk.");
    else await loadCatalog();
  }

  if (loading) {
    return <div className="h-32 animate-pulse border border-border bg-surface-muted" aria-label="Memuat katalog" />;
  }
  if (!data) return error ? <p role="alert" className="text-sm text-danger">{error}</p> : null;

  const filteredProducts = data.products.filter((product) =>
    `${product.name} ${product.slug} ${product.skuPrefix}`
      .toLowerCase()
      .includes(search.trim().toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-accent">Manajemen Katalog</p>
          <h1 className="mt-2 font-serif text-4xl font-medium">Produk</h1>
        </div>
        <Button onClick={() => openProduct(null)}>Tambah Produk</Button>
      </div>

      {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}

      <div className="overflow-x-auto border border-border">
        <table className="w-full min-w-[920px] text-left text-sm">
          <thead className="bg-surface-muted text-[10px] uppercase tracking-[0.14em]">
            <tr>
              <th className="px-4 py-3">Produk</th>
              <th className="px-4 py-3">Kategori</th>
              <th className="px-4 py-3">Foto</th>
              <th className="px-4 py-3">Harga</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filteredProducts.map((product) => (
              <tr key={product.id}>
                <td className="px-4 py-4">
                  <strong>{product.name}</strong>
                  <span className="block text-xs text-subtle">{product.skuPrefix} · {product.slug}</span>
                </td>
                <td className="px-4 py-4">{product.category.name}</td>
                <td className="px-4 py-4">
                  <button
                    type="button"
                    onClick={() => { setImageProduct(product); setEditingImage(null); }}
                    className="text-xs underline underline-offset-4"
                  >
                    {product.images.length} foto
                  </button>
                </td>
                <td className="px-4 py-4 tabular-nums">{product.basePriceIdr.toLocaleString("id-ID")} IDR</td>
                <td className="px-4 py-4">
                  <div className="flex justify-end gap-2">
                    <Button variant="secondary" size="sm" onClick={() => openProduct(product)}>Edit</Button>
                    <Button variant="secondary" size="sm" onClick={() => { setImageProduct(product); setEditingImage(null); }}>Foto</Button>
                    <Button variant="secondary" size="sm" className="text-danger" onClick={() => void deleteProduct(product)}>Hapus</Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        open={showProductModal}
        onClose={() => { setShowProductModal(false); setEditing(null); }}
        title={editing ? "Edit Produk" : "Tambah Produk"}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setShowProductModal(false)}>Batal</Button>
            <Button type="submit" form="admin-product-form" loading={saving}>Simpan</Button>
          </>
        }
      >
        <form id="admin-product-form" onSubmit={(event) => void saveProduct(event)} className="grid gap-4 md:grid-cols-2">
          <Field id="product-name" label="Nama Produk" required>
            <Input id="product-name" name="name" defaultValue={editing?.name} required />
          </Field>
          <Field id="product-slug" label="Slug" required>
            <Input id="product-slug" name="slug" defaultValue={editing?.slug} required />
          </Field>
          <Field id="product-sku" label="SKU Prefix" required>
            <Input id="product-sku" name="skuPrefix" defaultValue={editing?.skuPrefix} required />
          </Field>
          <Field id="product-category" label="Kategori" required>
            <Select id="product-category" name="categoryId" defaultValue={editing?.categoryId} required>
              <option value="">Pilih kategori</option>
              {data.categories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </Select>
          </Field>
          <Field id="product-short" label="Deskripsi Pendek">
            <Textarea id="product-short" name="shortDescription" defaultValue={editing?.shortDescription ?? ""} />
          </Field>
          <Field id="product-description" label="Deskripsi" required>
            <Textarea id="product-description" name="description" defaultValue={editing?.description} required />
          </Field>
          <Field id="product-price" label="Harga (IDR)" required>
            <Input id="product-price" name="basePriceIdr" type="number" min="0" defaultValue={editing?.basePriceIdr ?? 0} required />
          </Field>
          <Field id="product-compare" label="Harga Banding (IDR)">
            <Input id="product-compare" name="compareAtPriceIdr" type="number" min="0" defaultValue={editing?.compareAtPriceIdr ?? ""} />
          </Field>
          <Field id="product-weight" label="Berat (gram)">
            <Input id="product-weight" name="weightGrams" type="number" min="1" defaultValue={editing?.weightGrams ?? 900} />
          </Field>
          <Field id="product-rank" label="Ranking Best Seller">
            <Input id="product-rank" name="bestSellerRank" type="number" min="1" max="100" defaultValue={editing?.bestSellerRank ?? ""} />
          </Field>
          <Field id="product-seo-title" label="SEO Title">
            <Input id="product-seo-title" name="seoTitle" defaultValue={editing?.seoTitle ?? ""} />
          </Field>
          <Field id="product-seo-description" label="SEO Description">
            <Textarea id="product-seo-description" name="seoDescription" defaultValue={editing?.seoDescription ?? ""} />
          </Field>
          <div className="grid gap-3 md:col-span-2 sm:grid-cols-2">
            <Checkbox id="product-active" name="isActive" defaultChecked={editing?.isActive ?? true} label="Produk aktif" />
            <Checkbox id="product-published" name="isPublished" defaultChecked={editing?.isPublished ?? false} label="Publikasikan" />
            <Checkbox id="product-new" name="isNewArrival" defaultChecked={editing?.isNewArrival ?? false} label="New arrival" />
            <Checkbox id="product-featured" name="isFeatured" defaultChecked={editing?.isFeatured ?? false} label="Featured" />
            <Checkbox id="product-best" name="isFeaturedBestSeller" defaultChecked={editing?.isFeaturedBestSeller ?? false} label="Featured best seller" />
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(imageProduct)}
        onClose={() => { setImageProduct(null); setEditingImage(null); }}
        title={editingImage ? "Edit Foto Produk" : "Kelola Foto Produk"}
        description={imageProduct?.name}
        size="lg"
        footer={
          <Button variant="secondary" onClick={() => { setImageProduct(null); setEditingImage(null); }}>Tutup</Button>
        }
      >
        {imageProduct ? (
          <ImageManager
            key={imageProduct.id}
            product={imageProduct}
            colors={data.colors}
            editingImage={editingImage}
            onStartEdit={setEditingImage}
            onChanged={async () => {
              setEditingImage(null);
              await loadCatalog();
            }}
          />
        ) : null}
      </Modal>
    </div>
  );
}

function ImageManager({
  product,
  colors,
  editingImage,
  onStartEdit,
  onChanged,
}: {
  product: AdminProduct;
  colors: Array<{ id: string; name: string }>;
  editingImage: AdminProductImage | null;
  onStartEdit: (image: AdminProductImage | null) => void;
  onChanged: () => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (editingImage && formRef.current) {
      formRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [editingImage]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    const form = new FormData(event.currentTarget);
    const file = form.get("file");
    const url = String(form.get("url") ?? "").trim();

    try {
      let response: Response;
      if (editingImage) {
        const selectedFile = file instanceof File ? file : null;
        if (selectedFile && selectedFile.size > 0) {
          response = await fetch(`/api/admin/products/${product.id}/images/${editingImage.id}`, {
            method: "PATCH",
            body: form,
          });
        } else {
          response = await fetch(`/api/admin/products/${product.id}/images/${editingImage.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              url: url || editingImage.url,
              altText: String(form.get("altText") ?? ""),
              angle: String(form.get("angle") ?? "") || null,
              colorId: String(form.get("colorId") ?? "") || null,
              isPrimary: form.get("isPrimary") === "on",
              sortOrder: Number(form.get("sortOrder") ?? 0),
            }),
          });
        }
      } else {
        if (file instanceof File && file.size > 0) {
          response = await fetch(`/api/admin/products/${product.id}/images`, {
            method: "POST",
            body: form,
          });
        } else if (url) {
          response = await fetch(`/api/admin/products/${product.id}/images`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              url,
              altText: String(form.get("altText") ?? ""),
              angle: String(form.get("angle") ?? "") || null,
              colorId: String(form.get("colorId") ?? "") || null,
              isPrimary: form.get("isPrimary") === "on",
              sortOrder: Number(form.get("sortOrder") ?? 0),
            }),
          });
        } else {
          throw new Error("Pilih file foto atau isi URL foto.");
        }
      }
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Gagal menyimpan foto.");
      event.currentTarget.reset();
      await onChanged();
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Gagal menyimpan foto.");
    } finally {
      setSaving(false);
    }
  }

  async function removeImage(image: AdminProductImage) {
    if (!window.confirm("Hapus foto ini?")) return;
    try {
      const response = await fetch(`/api/admin/products/${product.id}/images/${image.id}`, { method: "DELETE" });
      const payload = await response.json();
      if (!response.ok) {
        setMessage(payload.error ?? "Gagal menghapus foto.");
        return;
      }
      await onChanged();
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Gagal menghapus foto.");
    }
  }

  return (
    <div className="space-y-6">
      {message ? <p role="alert" className="text-sm text-danger">{message}</p> : null}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {product.images.map((image) => (
          <div key={image.id} className="border border-border">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image.url} alt={image.altText} className="aspect-square w-full object-cover" />
            <div className="space-y-2 p-3">
              <p className="text-xs text-muted">{image.altText}</p>
              {image.isPrimary ? <p className="text-[10px] font-semibold uppercase text-accent">Foto utama</p> : null}
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" type="button" onClick={() => onStartEdit(image)}>Edit</Button>
                <Button variant="secondary" size="sm" className="text-danger" type="button" onClick={() => removeImage(image)}>Hapus</Button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <form ref={formRef} key={editingImage?.id ?? "new"} onSubmit={(event) => void save(event)} className="grid gap-4 border-t border-border pt-5 md:grid-cols-2">
        <Field id="image-url" label="URL Foto" hint="Gunakan URL eksternal atau unggah file di bawah.">
          <Input id="image-url" name="url" defaultValue={editingImage?.url.startsWith("/uploads/") ? "" : editingImage?.url ?? ""} placeholder="https://..." />
        </Field>
        <Field id="image-file" label="Unggah Foto" hint="JPG, PNG, WebP, atau AVIF, maksimal 5 MB.">
          <input id="image-file" name="file" type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="h-11 w-full border border-border bg-surface px-3 py-2 text-sm" />
        </Field>
        <Field id="image-alt" label="Teks Alternatif" required>
          <Input id="image-alt" name="altText" defaultValue={editingImage?.altText ?? product.name} required />
        </Field>
        <Field id="image-angle" label="Sudut / Label">
          <Input id="image-angle" name="angle" defaultValue={editingImage?.angle ?? ""} placeholder="Depan, samping, detail..." />
        </Field>
        <Field id="image-color" label="Warna">
          <Select id="image-color" name="colorId" defaultValue={editingImage?.colorId ?? ""}>
            <option value="">Semua warna</option>
            {colors.map((color) => (
              <option key={color.id} value={color.id}>{color.name}</option>
            ))}
          </Select>
        </Field>
        <Field id="image-sort" label="Urutan">
          <Input id="image-sort" name="sortOrder" type="number" min="1" defaultValue={editingImage?.sortOrder ?? 1} />
        </Field>
        <div className="md:col-span-2">
          <Checkbox id="image-primary" name="isPrimary" defaultChecked={editingImage?.isPrimary ?? false} label="Jadikan foto utama" />
        </div>
        <div className="flex gap-2 md:col-span-2">
          <Button type="submit" loading={saving}>{editingImage ? "Simpan Perubahan" : "Tambah Foto"}</Button>
          {editingImage ? (
            <Button type="button" variant="secondary" onClick={() => onStartEdit(null)}>Batal Edit</Button>
          ) : null}
        </div>
      </form>
    </div>
  );
}
