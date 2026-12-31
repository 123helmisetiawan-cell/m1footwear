"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ProductCard } from "@/components/catalog/product-card";
import { GsapReveal } from "@/components/motion/gsap-reveal";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { EmptyState } from "@/components/ui/empty-state";
import { Checkbox, Field, Input, Select } from "@/components/ui/input";
import { SearchIcon } from "@/components/ui/icons";
import { formatIdr } from "@/lib/currency";
import type { CatalogQueryResult } from "@/modules/catalog/types";

interface SuggestOption {
  id: string;
  name: string;
  slug: string;
  categoryName: string;
  basePriceIdr: number;
  imageUrl: string | null;
}

export function CatalogBrowser({
  result,
  initialQuery,
}: {
  result: CatalogQueryResult;
  initialQuery: {
    q: string;
    category: string;
    color: string;
    size: string;
    minPrice: string;
    maxPrice: string;
    inStockOnly: boolean;
    sort: string;
  };
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [searchText, setSearchText] = useState(initialQuery.q);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<SuggestOption[]>([]);
  const [suggestOpen, setSuggestOpen] = useState(false);

  const trimmedSearch = searchText.trim();

  useEffect(() => {
    if (!suggestOpen || trimmedSearch.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/search/suggest?q=${encodeURIComponent(trimmedSearch)}`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const data = (await res.json()) as { items?: SuggestOption[] };
        setSuggestions(data.items ?? []);
      } catch {
        // Abaikan abort
      }
    }, 180);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [suggestOpen, trimmedSearch]);

  const pushParams = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (!value) {
        next.delete(key);
      } else {
        next.set(key, value);
      }
    }
    if (!("page" in updates)) {
      next.delete("page");
    }
    const qs = next.toString();
    router.push(qs ? `/katalog?${qs}` : "/katalog");
  };

  const resetAll = () => {
    setSearchText("");
    router.push("/katalog");
    setMobileFilterOpen(false);
  };

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSuggestOpen(false);
    pushParams({ q: trimmedSearch || null });
  };

  const hasActiveFilters = Boolean(
    initialQuery.q ||
      initialQuery.category ||
      initialQuery.color ||
      initialQuery.size ||
      initialQuery.minPrice ||
      initialQuery.maxPrice ||
      initialQuery.inStockOnly
  );

  const filterControls = (
    <div className="flex flex-col gap-6">
      <Field id="cat-filter" label="Kategori">
        <Select
          id="cat-filter"
          value={initialQuery.category}
          onChange={(e) => pushParams({ kategori: e.target.value || null })}
        >
          <option value="">Semua Kategori</option>
          {result.availableCategories.map((cat) => (
            <option key={cat.id} value={cat.slug}>
              {cat.name}
            </option>
          ))}
        </Select>
      </Field>

      <Field id="color-filter" label="Warna">
        <Select
          id="color-filter"
          value={initialQuery.color}
          onChange={(e) => pushParams({ warna: e.target.value || null })}
        >
          <option value="">Semua Warna</option>
          {result.availableColors.map((col) => (
            <option key={col.id} value={col.slug}>
              {col.name}
            </option>
          ))}
        </Select>
      </Field>

      <Field id="size-filter" label="Ukuran EU">
        <Select
          id="size-filter"
          value={initialQuery.size}
          onChange={(e) => pushParams({ ukuran: e.target.value || null })}
        >
          <option value="">Semua Ukuran</option>
          {result.availableSizes.map((sz) => (
            <option key={sz.id} value={sz.code}>
              EU {sz.euSize}
            </option>
          ))}
        </Select>
      </Field>

      <Field id="price-range" label="Rentang Harga (IDR)">
        <Select
          id="price-range"
          value={
            initialQuery.minPrice || initialQuery.maxPrice
              ? `${initialQuery.minPrice}-${initialQuery.maxPrice}`
              : ""
          }
          onChange={(e) => {
            const val = e.target.value;
            if (!val) {
              pushParams({ min: null, max: null });
              return;
            }
            const [min = "", max = ""] = val.split("-");
            pushParams({ min: min || null, max: max || null });
          }}
        >
          <option value="">Semua Harga</option>
          <option value="200000-300000">Rp 200.000 – Rp 300.000</option>
          <option value="300000-400000">Rp 300.000 – Rp 400.000</option>
          <option value="400000-500000">Rp 400.000 – Rp 500.000</option>
        </Select>
      </Field>

      <Checkbox
        id="instock-filter"
        checked={initialQuery.inStockOnly}
        onChange={(e) => pushParams({ stok: e.target.checked ? "1" : null })}
        label="Hanya tampilkan produk dengan stok tersedia"
      />

      {hasActiveFilters ? (
        <Button variant="secondary" size="sm" onClick={resetAll}>
          Reset Semua Filter
        </Button>
      ) : null}
    </div>
  );

  return (
    <div className="mt-8 grid gap-10 lg:grid-cols-12">
      {/* Desktop sidebar */}
      <aside
        aria-label="Filter katalog"
        className="hidden lg:col-span-3 lg:block"
      >
        <div className="sticky top-24 border border-border bg-surface p-5">
          <p className="mb-5 border-b border-border pb-3 text-[11px] font-semibold tracking-[0.2em] text-foreground uppercase">
            Filter Produk
          </p>
          {filterControls}
        </div>
      </aside>

      {/* Main grid */}
      <div className="lg:col-span-9">
        {/* Toolbar */}
        <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
          <form onSubmit={handleSearch} className="flex flex-1 gap-2 sm:max-w-md">
            <div className="relative flex-1">
              <label htmlFor="catalog-search-input" className="sr-only">
                Cari produk di katalog
              </label>
              <SearchIcon
                width={15}
                height={15}
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-subtle"
              />
              <Input
                id="catalog-search-input"
                type="search"
                value={searchText}
                autoComplete="off"
                aria-expanded={suggestOpen && trimmedSearch.length >= 2 && suggestions.length > 0}
                aria-controls="catalog-search-suggest"
                onFocus={() => setSuggestOpen(true)}
                onBlur={() => window.setTimeout(() => setSuggestOpen(false), 160)}
                onChange={(e) => {
                  const next = e.target.value;
                  setSearchText(next);
                  if (next.trim().length < 2) {
                    setSuggestions([]);
                  } else {
                    setSuggestOpen(true);
                  }
                }}
                placeholder="Cari model atau warna"
                className="pl-9"
              />
              {suggestOpen && trimmedSearch.length >= 2 && suggestions.length > 0 ? (
                <ul
                  id="catalog-search-suggest"
                  role="listbox"
                  aria-label="Saran pencarian katalog"
                  className="absolute inset-x-0 top-full z-30 mt-1 divide-y divide-border border border-border-strong bg-surface shadow-[var(--shadow-modal)]"
                >
                  {suggestions.map((item) => (
                    <li key={item.id}>
                      <Link
                        href={`/produk/${item.slug}`}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => setSuggestOpen(false)}
                        className="flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-background"
                      >
                        <div className="relative h-11 w-9 shrink-0 overflow-hidden border border-border bg-surface-muted">
                          {item.imageUrl ? (
                            <Image
                              src={item.imageUrl}
                              alt={item.name}
                              fill
                              sizes="36px"
                              className="object-cover"
                            />
                          ) : null}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-foreground">
                            {item.name}
                          </p>
                          <p className="text-[11px] text-subtle">
                            {item.categoryName}
                          </p>
                        </div>
                        <span className="text-[11px] font-medium text-foreground tabular-nums">
                          {formatIdr(item.basePriceIdr)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            <Button type="submit" variant="primary" size="md">
              Cari
            </Button>
          </form>

          <div className="flex items-center gap-3">
            <Button
              variant="secondary"
              size="md"
              className="lg:hidden"
              onClick={() => setMobileFilterOpen(true)}
            >
              Filter
            </Button>

            <div className="min-w-44">
              <label htmlFor="catalog-sort" className="sr-only">
                Urutkan produk
              </label>
              <Select
                id="catalog-sort"
                value={initialQuery.sort}
                onChange={(e) => pushParams({ sort: e.target.value })}
              >
                <option value="terbaru">Terbaru</option>
                <option value="populer">
                  {result.hasActualSales ? "Paling Populer" : "Pilihan Kurasi"}
                </option>
                <option value="harga-terendah">Harga: Terendah</option>
                <option value="harga-tertinggi">Harga: Tertinggi</option>
              </Select>
            </div>
          </div>
        </div>

        {/* Summary & active filter chips */}
        <div className="mt-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-subtle">
            <p className="tabular-nums">
              Menampilkan {result.items.length} dari {result.totalCount} produk
            </p>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetAll}
                className="cursor-pointer underline underline-offset-4 hover:text-accent"
              >
                Reset Filter
              </button>
            ) : null}
          </div>

          {hasActiveFilters ? (
            <div className="flex flex-wrap gap-2" aria-label="Filter aktif">
              {initialQuery.q ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchText("");
                    pushParams({ q: null });
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 border border-border bg-surface px-3 py-1 text-[11px] text-foreground transition-colors hover:border-border-strong"
                >
                  <span>Cari: &ldquo;{initialQuery.q}&rdquo;</span>
                  <span aria-hidden="true" className="text-subtle">×</span>
                </button>
              ) : null}
              {initialQuery.category ? (
                <button
                  type="button"
                  onClick={() => pushParams({ kategori: null })}
                  className="inline-flex cursor-pointer items-center gap-1.5 border border-border bg-surface px-3 py-1 text-[11px] text-foreground transition-colors hover:border-border-strong"
                >
                  <span>
                    Kategori:{" "}
                    {result.availableCategories.find((c) => c.slug === initialQuery.category)?.name ??
                      initialQuery.category}
                  </span>
                  <span aria-hidden="true" className="text-subtle">×</span>
                </button>
              ) : null}
              {initialQuery.color ? (
                <button
                  type="button"
                  onClick={() => pushParams({ warna: null })}
                  className="inline-flex cursor-pointer items-center gap-1.5 border border-border bg-surface px-3 py-1 text-[11px] text-foreground transition-colors hover:border-border-strong"
                >
                  <span>
                    Warna:{" "}
                    {result.availableColors.find((c) => c.slug === initialQuery.color)?.name ??
                      initialQuery.color}
                  </span>
                  <span aria-hidden="true" className="text-subtle">×</span>
                </button>
              ) : null}
              {initialQuery.size ? (
                <button
                  type="button"
                  onClick={() => pushParams({ ukuran: null })}
                  className="inline-flex cursor-pointer items-center gap-1.5 border border-border bg-surface px-3 py-1 text-[11px] text-foreground transition-colors hover:border-border-strong"
                >
                  <span>Ukuran: {initialQuery.size}</span>
                  <span aria-hidden="true" className="text-subtle">×</span>
                </button>
              ) : null}
              {initialQuery.minPrice || initialQuery.maxPrice ? (
                <button
                  type="button"
                  onClick={() => pushParams({ min: null, max: null })}
                  className="inline-flex cursor-pointer items-center gap-1.5 border border-border bg-surface px-3 py-1 text-[11px] text-foreground transition-colors hover:border-border-strong"
                >
                  <span>
                    Harga:{" "}
                    {initialQuery.minPrice ? formatIdr(Number(initialQuery.minPrice)) : "Rp 0"} –{" "}
                    {initialQuery.maxPrice ? formatIdr(Number(initialQuery.maxPrice)) : "Maks"}
                  </span>
                  <span aria-hidden="true" className="text-subtle">×</span>
                </button>
              ) : null}
              {initialQuery.inStockOnly ? (
                <button
                  type="button"
                  onClick={() => pushParams({ stok: null })}
                  className="inline-flex cursor-pointer items-center gap-1.5 border border-border bg-surface px-3 py-1 text-[11px] text-foreground transition-colors hover:border-border-strong"
                >
                  <span>Stok Tersedia</span>
                  <span aria-hidden="true" className="text-subtle">×</span>
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Product grid / Empty state */}
        {result.items.length === 0 ? (
          <div className="mt-8">
            <EmptyState
              eyebrow="Pencarian"
              title="Tidak ada sepatu yang sesuai dengan pencarian Anda"
              description="Atur ulang filter untuk melihat seluruh koleksi."
              className="px-4 py-6 sm:px-6 sm:py-8"
              action={
                <Button variant="primary" size="md" onClick={resetAll}>
                  Reset Filter
                </Button>
              }
            />
          </div>
        ) : (
          <GsapReveal className="mt-6">
            <div className="m1-stagger grid grid-cols-2 gap-3 sm:gap-6 xl:grid-cols-3">
              {result.items.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </GsapReveal>
        )}

        {/* Pagination */}
        {result.totalPages > 1 ? (
          <nav
            aria-label="Paginasi katalog"
            className="mt-10 flex items-center justify-between border-t border-border pt-6"
          >
            <Button
              variant="secondary"
              size="sm"
              disabled={result.page <= 1}
              onClick={() => pushParams({ page: String(result.page - 1) })}
            >
              Sebelumnya
            </Button>
            <p className="text-xs text-muted tabular-nums">
              Halaman {result.page} dari {result.totalPages}
            </p>
            <Button
              variant="secondary"
              size="sm"
              disabled={result.page >= result.totalPages}
              onClick={() => pushParams({ page: String(result.page + 1) })}
            >
              Berikutnya
            </Button>
          </nav>
        ) : null}
      </div>

      {/* Mobile filter drawer */}
      <Drawer
        open={mobileFilterOpen}
        onClose={() => setMobileFilterOpen(false)}
        title="Filter Katalog"
        side="left"
        size="sm"
        footer={
          <Button
            variant="primary"
            className="w-full"
            onClick={() => setMobileFilterOpen(false)}
          >
            Lihat {result.totalCount} Hasil
          </Button>
        }
      >
        {filterControls}
      </Drawer>
    </div>
  );
}
