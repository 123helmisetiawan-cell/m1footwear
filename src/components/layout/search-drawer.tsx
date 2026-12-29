"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { SEARCH_QUICK_CATEGORIES } from "@/components/layout/navigation-config";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { ArrowRightIcon, SearchIcon } from "@/components/ui/icons";
import { formatIdr } from "@/lib/currency";

interface SuggestionItem {
  id: string;
  name: string;
  slug: string;
  categoryName: string;
  basePriceIdr: number;
  imageUrl: string | null;
}

export function SearchDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [loading, setLoading] = useState(false);

  const trimmedQuery = query.trim();

  useEffect(() => {
    if (!open || trimmedQuery.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/search/suggest?q=${encodeURIComponent(trimmedQuery)}`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const data = (await res.json()) as { items?: SuggestionItem[] };
        setSuggestions(data.items ?? []);
      } catch {
        // Abaikan abort saat pengguna mengetik cepat
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [open, trimmedQuery]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!trimmedQuery) {
      setError("Masukkan kata kunci pencarian terlebih dahulu.");
      return;
    }
    setError(null);
    onClose();
    router.push(`/katalog?q=${encodeURIComponent(trimmedQuery)}`);
  };

  const showSuggestions = trimmedQuery.length >= 2;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      side="top"
      title="Cari Sepatu"
      description="Ketik minimal 2 huruf untuk saran otomatis atau tekan Cari untuk membuka katalog."
      initialFocusRef={searchInputRef}
    >
      <div className="mx-auto max-w-3xl">
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <label htmlFor="m1-global-search" className="sr-only">
              Kata kunci pencarian
            </label>
            <SearchIcon
              width={16}
              height={16}
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-subtle"
            />
            <Input
              id="m1-global-search"
              type="search"
              value={query}
              onChange={(event) => {
                const next = event.target.value;
                setQuery(next);
                if (error) setError(null);
                if (next.trim().length < 2) {
                  setSuggestions([]);
                  setLoading(false);
                }
              }}
              placeholder="Cari siluet, kategori, atau warna..."
              hasError={Boolean(error)}
              className="pl-10"
              autoComplete="off"
              inputRef={searchInputRef}
            />
          </div>
          <Button type="submit" variant="primary" size="md">
            <span>Cari</span>
            <ArrowRightIcon width={14} height={14} />
          </Button>
        </form>

        {error ? (
          <p role="alert" className="mt-2 text-xs text-danger">
            {error}
          </p>
        ) : null}

        {showSuggestions && loading ? (
          <p className="mt-4 text-xs text-subtle">Mencari saran produk...</p>
        ) : null}

        {showSuggestions && !loading && suggestions.length > 0 ? (
          <ul
            aria-label="Saran pencarian"
            className="mt-5 divide-y divide-border border-y border-border"
          >
            {suggestions.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/produk/${item.slug}`}
                  onClick={onClose}
                  className="flex items-center gap-4 py-3 transition-colors hover:bg-surface"
                >
                  <div className="relative h-14 w-11 shrink-0 overflow-hidden border border-border bg-surface-muted">
                    {item.imageUrl ? (
                      <Image
                        src={item.imageUrl}
                        alt={item.name}
                        fill
                        sizes="44px"
                        className="object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-serif text-lg font-medium text-foreground">
                      {item.name}
                    </p>
                    <p className="text-xs text-subtle">{item.categoryName}</p>
                  </div>
                  <p className="text-xs font-medium text-foreground tabular-nums">
                    {formatIdr(item.basePriceIdr)}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        ) : showSuggestions && !loading ? (
          <p className="mt-4 text-xs text-muted">
            Tidak ada saran langsung untuk &ldquo;{trimmedQuery}&rdquo;. Tekan
            Cari untuk melihat hasil katalog penuh.
          </p>
        ) : null}

        <div className="mt-6">
          <p className="text-[11px] font-semibold tracking-[0.2em] text-subtle uppercase">
            Kategori Utama
          </p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {SEARCH_QUICK_CATEGORIES.map((category) => (
              <li key={category.href}>
                <Link
                  href={category.href}
                  onClick={onClose}
                  className="inline-flex h-9 items-center border border-border bg-surface px-4 text-xs font-medium tracking-[0.1em] text-foreground uppercase transition-colors hover:border-border-strong hover:bg-foreground hover:text-inverse"
                >
                  {category.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Drawer>
  );
}
