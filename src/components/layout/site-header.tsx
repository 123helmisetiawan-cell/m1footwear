"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { useCart } from "@/components/cart/cart-context";
import {
  BRAND_META,
  PRIMARY_NAV_LINKS,
  UTILITY_NAV_LINKS,
} from "@/components/layout/navigation-config";
import { SearchDrawer } from "@/components/layout/search-drawer";
import { ButtonLink } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { EmptyState } from "@/components/ui/empty-state";
import {
  BagIcon,
  CloseIcon,
  HeartIcon,
  SearchIcon,
  UserIcon,
} from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { formatIdr } from "@/lib/currency";

function isNavLinkActive(
  href: string,
  pathname: string,
  activeCategory: string | null
): boolean {
  if (href === "/") return pathname === "/";
  const [basePath, queryString] = href.split("?");
  if (pathname !== basePath) return false;
  if (queryString) {
    const params = new URLSearchParams(queryString);
    return params.get("kategori") === activeCategory;
  }
  return basePath !== "/katalog" || !activeCategory;
}

function DesktopNavLinks() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeCategory = searchParams.get("kategori");

  return (
    <nav aria-label="Navigasi utama">
    <ul className="flex items-center gap-4 xl:gap-6">
        {PRIMARY_NAV_LINKS.map((item) => {
          const isActive = isNavLinkActive(item.href, pathname, activeCategory);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "editorial-link whitespace-nowrap text-xs font-medium tracking-[0.14em] uppercase transition-colors hover:text-accent",
                  isActive ? "text-accent" : "text-foreground"
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function SiteHeader() {
  const { cart, dbUnavailable, pulse, removeItem } = useCart();
  const [scrolled, setScrolled] = useState(false);
  const [headerHidden, setHeaderHidden] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const lastScrollY = useRef(0);
  const frameRequested = useRef(false);
  const scrollProgressRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    lastScrollY.current = window.scrollY;

    const updateScrollState = () => {
      const currentY = window.scrollY;
      const scrollableHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      const progress =
        scrollableHeight > 0
          ? Math.max(0, Math.min(currentY / scrollableHeight, 1))
          : 0;
      const delta = currentY - lastScrollY.current;
      const isMobileViewport = window.matchMedia("(max-width: 1023px)").matches;

      scrollProgressRef.current?.style.setProperty(
        "transform",
        `scaleX(${progress})`
      );
      setScrolled(currentY > 12);
      if (currentY < 48) {
        setHeaderHidden(false);
      } else if (!isMobileViewport && Math.abs(delta) > 6) {
        setHeaderHidden(delta > 0);
      }

      lastScrollY.current = currentY;
      frameRequested.current = false;
    };

    updateScrollState();

    const onScroll = () => {
      if (frameRequested.current) return;
      frameRequested.current = true;
      window.requestAnimationFrame(updateScrollState);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <span
        ref={scrollProgressRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-0.5 origin-left scale-x-0 bg-accent"
      />
      <header
        onFocusCapture={() => setHeaderHidden(false)}
        className={cn(
          "sticky top-0 z-40 border-b bg-background/75 backdrop-blur-md transition-[background-color,border-color,box-shadow,transform] duration-300 ease-[var(--ease-editorial)]",
          scrolled
            ? "border-border bg-background/95 shadow-[var(--shadow-subtle)]"
            : "border-border-muted bg-background/75",
          headerHidden ? "-translate-y-full" : "translate-y-0"
        )}
      >
        <div
          className={cn(
            "mx-auto grid max-w-[90rem] grid-cols-[1fr_auto] items-center gap-2 px-4 transition-[height] duration-300 sm:px-6 lg:grid-cols-[auto_1fr_auto] lg:px-10",
            scrolled
              ? "h-12 sm:h-14"
              : "h-14 sm:h-[var(--header-height)]"
          )}
        >
          <Link
            href="/"
            aria-label={`${BRAND_META.fullName} — Kembali ke Beranda`}
            className="flex min-w-0 shrink-0 flex-col items-start leading-none"
          >
            <span className="font-serif text-2xl font-semibold tracking-[0.12em] text-foreground sm:text-[1.8rem]">
              {BRAND_META.name}
            </span>
            <span className="mt-0.5 text-[8px] font-medium tracking-[0.3em] text-subtle uppercase sm:text-[9px] sm:tracking-[0.34em]">
              Footwear
            </span>
          </Link>

          <div className="hidden min-w-0 justify-center lg:flex">
            <Suspense
              fallback={<div className="h-4 w-72" aria-hidden="true" />}
            >
              <DesktopNavLinks />
            </Suspense>
          </div>

          <div className="flex min-w-0 items-center justify-end gap-0.5 sm:gap-1.5">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Cari produk"
              className="flex h-10 w-10 cursor-pointer items-center justify-center text-foreground transition-[color,background-color,transform] duration-[var(--duration-fast)] hover:bg-surface-muted hover:text-accent active:scale-95"
            >
              <SearchIcon width={18} height={18} />
            </button>

            <Link
              href={UTILITY_NAV_LINKS.wishlist.href}
              aria-label="Wishlist"
              className="hidden h-10 w-10 items-center justify-center text-foreground transition-[color,background-color,transform] duration-[var(--duration-fast)] hover:bg-surface-muted hover:text-accent active:scale-95 sm:flex"
            >
              <HeartIcon width={18} height={18} />
            </Link>

            <Link
              href={UTILITY_NAV_LINKS.account.href}
              aria-label="Akun saya"
              className="hidden h-10 w-10 items-center justify-center text-foreground transition-[color,background-color,transform] duration-[var(--duration-fast)] hover:bg-surface-muted hover:text-accent active:scale-95 sm:flex"
            >
              <UserIcon width={18} height={18} />
            </Link>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Buka keranjang belanja (${cart.totalQuantity} item)`}
              aria-expanded={cartOpen}
              className="relative flex h-10 w-10 cursor-pointer items-center justify-center text-foreground transition-[color,background-color,transform] duration-[var(--duration-fast)] hover:bg-surface-muted hover:text-accent active:scale-95"
            >
              <BagIcon width={19} height={19} />
              {cart.totalQuantity > 0 ? (
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute top-1 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-semibold leading-none text-accent-ink tabular-nums transition-transform duration-300",
                    pulse && "scale-125"
                  )}
                >
                  {cart.totalQuantity > 99 ? "99+" : cart.totalQuantity}
                </span>
              ) : null}
            </button>
          </div>
        </div>
      </header>

      <SearchDrawer open={searchOpen} onClose={() => setSearchOpen(false)} />

      <Drawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        title="Keranjang Belanja"
        description="Periksa pilihan sepatu Anda sebelum melanjutkan ke checkout."
        footer={
          <div className="flex flex-col gap-2.5">
            {cart.items.length > 0 ? (
              <div className="flex items-center justify-between border-b border-border pb-2.5 text-sm">
                <span className="text-muted">Subtotal</span>
                <span className="font-medium text-foreground tabular-nums">
                  {formatIdr(cart.totalIdr)}
                </span>
              </div>
            ) : null}
            <ButtonLink
              href="/checkout"
              variant="primary"
              size="md"
              className="w-full"
              onClick={() => setCartOpen(false)}
            >
              Lanjut ke Checkout
            </ButtonLink>
            <ButtonLink
              href="/keranjang"
              variant="secondary"
              size="sm"
              className="w-full"
              onClick={() => setCartOpen(false)}
            >
              Lihat Halaman Keranjang
            </ButtonLink>
          </div>
        }
      >
        {cart.items.length === 0 ? (
          <EmptyState
            eyebrow={dbUnavailable ? "Layanan Terbatas" : "Keranjang Kosong"}
            title="Belum ada sepatu di keranjang"
            description={
              dbUnavailable
                ? "Layanan penyimpanan keranjang sedang tidak tersedia. Silakan jelajahi katalog kami atau coba lagi beberapa saat lagi."
                : "Jelajahi katalog M1 untuk memilih siluet, warna, dan ukuran yang tersedia."
            }
          />
        ) : (
          <ul className="divide-y divide-border">
            {cart.items.map((item) => (
              <li key={item.id} className="flex gap-3 py-4">
                <div className="relative h-20 w-16 shrink-0 overflow-hidden border border-border bg-surface-muted">
                  {item.imageUrl ? (
                    <Image
                      src={item.imageUrl}
                      alt={item.productName}
                      fill
                      sizes="64px"
                      className="object-cover"
                      loading="lazy"
                    />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/produk/${item.productSlug}`}
                    onClick={() => setCartOpen(false)}
                    className="block truncate font-serif text-lg font-medium text-foreground hover:text-accent"
                  >
                    {item.productName}
                  </Link>
                  <p className="text-xs text-subtle">
                    {item.colorName} · EU {item.euSize} · Qty {item.quantity}
                  </p>
                  <p className="mt-1 text-xs font-medium text-foreground tabular-nums">
                    {formatIdr(item.lineTotalIdr)}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Hapus ${item.productName}`}
                  onClick={() => void removeItem(item.id)}
                  className="cursor-pointer self-start p-1 text-subtle hover:text-danger"
                >
                  <CloseIcon width={14} height={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Drawer>
    </>
  );
}
