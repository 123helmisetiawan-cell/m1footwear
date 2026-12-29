"use client";

import Image from "next/image";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { SectionHeading } from "@/components/ui/section-heading";
import { formatIdr } from "@/lib/currency";
import type { CatalogProductDTO } from "@/modules/catalog/types";

const RECENTLY_VIEWED_KEY = "m1_recently_viewed_slugs_v1";

function subscribeNoop() {
  return () => {};
}

function getRecentSlugsSnapshot(): string {
  try {
    return window.localStorage.getItem(RECENTLY_VIEWED_KEY) ?? "[]";
  } catch {
    return "[]";
  }
}

function getServerSnapshot(): string {
  return "[]";
}

export function RecentlyViewed({
  currentSlug,
  catalogLookup,
}: {
  currentSlug: string;
  catalogLookup: readonly Pick<
    CatalogProductDTO,
    "id" | "name" | "slug" | "basePriceIdr" | "images" | "category"
  >[];
}) {
  const raw = useSyncExternalStore(
    subscribeNoop,
    getRecentSlugsSnapshot,
    getServerSnapshot
  );

  let recentSlugs: string[] = [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      recentSlugs = parsed
        .filter((s): s is string => typeof s === "string" && s !== currentSlug)
        .slice(0, 4);
    }
  } catch {
    recentSlugs = [];
  }

  const items = recentSlugs
    .map((slug) => catalogLookup.find((p) => p.slug === slug))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  if (items.length === 0) return null;

  return (
    <section className="mt-20 border-t border-border pt-14">
      <SectionHeading eyebrow="Telusur Kembali" title="Baru Saja Dilihat" />
      <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
        {items.map((item) => {
          const img =
            item.images.find((i) => i.isPrimary) ?? item.images[0] ?? null;
          return (
            <Link
              key={item.id}
              href={`/produk/${item.slug}`}
              className="group border border-border bg-surface transition-colors hover:border-border-strong"
            >
              <div className="relative aspect-[3/4] overflow-hidden border-b border-border bg-surface-muted">
                {img ? (
                  <Image
                    src={img.url}
                    alt={img.altText}
                    fill
                    sizes="(max-width: 768px) 50vw, 25vw"
                    className="object-cover"
                  />
                ) : null}
              </div>
              <div className="p-3.5">
                <p className="text-[10px] tracking-[0.16em] text-subtle uppercase">
                  {item.category.name}
                </p>
                <p className="mt-0.5 truncate font-serif text-lg font-medium text-foreground group-hover:text-accent">
                  {item.name}
                </p>
                <p className="mt-1 text-xs font-medium text-foreground tabular-nums">
                  {formatIdr(item.basePriceIdr)}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
