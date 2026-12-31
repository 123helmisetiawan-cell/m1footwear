"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "@/components/cart/cart-context";
import { UTILITY_NAV_LINKS } from "@/components/layout/navigation-config";
import {
  BagIcon,
  ExploreIcon,
  HeartIcon,
  HomeIcon,
  MenuIcon,
  UserIcon,
} from "@/components/ui/icons";
import { cn } from "@/lib/cn";

const NAV_ITEMS = [
  { label: "Beranda", href: "/", icon: HomeIcon },
  { label: "Jelajahi", href: "/katalog", icon: ExploreIcon },
  { label: "Favorit", href: UTILITY_NAV_LINKS.wishlist.href, icon: HeartIcon },
  { label: "Tas", href: "/keranjang", icon: BagIcon },
  { label: "Akun", href: UTILITY_NAV_LINKS.account.href, icon: UserIcon },
  { label: "Tentang", href: "/tentang", icon: MenuIcon },
] as const;

function isActiveRoute(href: string, pathname: string): boolean {
  if (href === "/") return pathname === "/";
  if (href === "/katalog") {
    return pathname === "/katalog" || pathname.startsWith("/produk/");
  }
  if (href === "/keranjang") {
    return pathname === "/keranjang" || pathname.startsWith("/checkout");
  }
  if (href === "/akun") {
    return ["/akun", "/masuk", "/daftar", "/lupa-password", "/reset-password"].some(
      (route) => pathname === route || pathname.startsWith(`${route}/`)
    );
  }
  if (href === "/tentang") {
    return pathname === "/tentang";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function MobileBottomNav() {
  const pathname = usePathname();
  const { cart, pulse } = useCart();

  return (
    <nav
      aria-label="Navigasi bawah"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(21,21,21,0.06)] backdrop-blur-md lg:hidden"
    >
      <ul className="mx-auto grid min-h-[3.75rem] max-w-lg grid-cols-6 items-stretch px-1">
        {NAV_ITEMS.map(({ label, href, icon: Icon }) => {
          const active = isActiveRoute(href, pathname);
          const isBag = label === "Tas";

          return (
            <li key={href} className="min-w-0">
              <Link
                href={href}
                aria-label={isBag ? `Tas, ${cart.totalQuantity} item` : label}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-full min-h-[3.75rem] flex-col items-center justify-center gap-1 px-1 text-[9px] font-medium tracking-[0.04em] transition-colors duration-[var(--duration-fast)] active:scale-95",
                  active ? "text-accent" : "text-subtle hover:text-foreground"
                )}
              >
                <span className="relative flex h-5 items-center justify-center">
                  <Icon
                    width={19}
                    height={19}
                    strokeWidth={active ? 1.8 : 1.35}
                    className="transition-transform duration-[var(--duration-fast)]"
                  />
                  {isBag && cart.totalQuantity > 0 ? (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute -top-1 -right-2 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-accent px-1 text-[8px] font-semibold leading-none text-accent-ink tabular-nums transition-transform duration-300",
                        pulse && "scale-125"
                      )}
                    >
                      {cart.totalQuantity > 99 ? "99+" : cart.totalQuantity}
                    </span>
                  ) : null}
                </span>
                <span className="truncate">{label}</span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute top-0 h-0.5 w-5 bg-accent transition-opacity duration-[var(--duration-fast)]",
                    active ? "opacity-100" : "opacity-0"
                  )}
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
