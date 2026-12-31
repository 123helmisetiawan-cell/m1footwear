"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { CloseIcon, MenuIcon, SearchIcon, UserIcon } from "@/components/ui/icons";
import { authClient, useSession } from "@/lib/auth-client";

const ADMIN_NAVIGATION = [
  { label: "Ringkasan", href: "/admin/dashboard" },
  { label: "Produk & Katalog", href: "/admin/catalog" },
  { label: "Inventaris", href: "/admin/inventory" },
  { label: "Pesanan", href: "/admin/orders" },
  { label: "Voucher & Promo", href: "/admin/vouchers" },
  { label: "Pelanggan", href: "/admin/customers" },
  { label: "Review", href: "/admin/reviews" },
  { label: "Customer Support", href: "/admin/support" },
  { label: "CMS Konten", href: "/admin/cms" },
  { label: "Staf", href: "/admin/staff" },
  { label: "Pengaturan Toko", href: "/admin/settings" },
  { label: "Audit Log", href: "/admin/audit" },
  { label: "Laporan", href: "/admin/reports" },
] as const;

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, refetch: refetchSession } = useSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [signOutError, setSignOutError] = useState<string | null>(null);

  if (pathname === "/admin/login") {
    return children;
  }

  async function handleSignOut() {
    setSignOutError(null);
    try {
       const result = await authClient.signOut();
       if (result.error) {
         setSignOutError(result.error.message ?? "Gagal keluar dari akun admin.");
         return;
       }
       await refetchSession();
       window.location.href = "/masuk";
    } catch {
      setSignOutError("Gagal keluar dari akun admin. Silakan coba lagi.");
    }
  }

  function updateSearch(value: string) {
    setSearch(value);
    window.dispatchEvent(new CustomEvent("m1-admin-search", { detail: value }));
  }

  const title =
    ADMIN_NAVIGATION.find((item) => item.href === pathname)?.label ??
    (pathname === "/admin" ? "Ringkasan" : "Admin");
  const roleKey = (session?.user as { roleKey?: string } | undefined)?.roleKey;
  const accountName = session?.user?.name || "Administrator";
  const accountRole = roleKey === "SUPER_ADMIN" ? "Super Admin" : "Admin";

  const sidebar = (
    <div className="flex h-full flex-col border-r border-border bg-surface">
      <div className="flex h-[66px] shrink-0 items-center justify-between border-b border-border px-5">
        <Link
          href="/admin/dashboard"
          className="font-serif text-[25px] font-medium tracking-[0.13em] text-foreground"
          onClick={() => setMenuOpen(false)}
        >
          M₁ <span className="text-accent">ADMIN</span>
        </Link>
        <button
          type="button"
          aria-label="Tutup menu admin"
          onClick={() => setMenuOpen(false)}
          className="grid h-9 w-9 place-items-center border border-border lg:hidden"
        >
          <CloseIcon />
        </button>
      </div>

      <nav aria-label="Navigasi admin" className="flex-1 overflow-y-auto px-3 py-5">
        <ul className="space-y-1">
          {ADMIN_NAVIGATION.map((item) => {
            const active = item.href === pathname || (item.href === "/admin/dashboard" && pathname === "/admin");
            return (
              <li key={item.label}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setMenuOpen(false)}
                  className={`flex min-h-11 items-center border-l-2 px-4 text-sm transition-colors ${
                    active
                      ? "border-accent bg-accent-soft text-accent"
                      : "border-transparent text-muted hover:bg-surface-muted hover:text-foreground"
                  }`}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="shrink-0 border-t border-border p-3">
        <Link
          href="/"
          className="mb-1 flex min-h-10 items-center px-4 text-xs text-muted hover:text-accent"
        >
          Kembali ke toko
        </Link>
        <button
          type="button"
          onClick={() => void handleSignOut()}
          className="flex min-h-10 w-full items-center px-4 text-left text-xs text-muted hover:bg-accent-soft hover:text-accent"
        >
          Keluar dari admin
        </button>
        {signOutError ? (
          <p role="alert" className="px-4 pt-2 text-xs text-danger">{signOutError}</p>
        ) : null}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="sticky top-0 hidden h-screen w-[255px] shrink-0 lg:block">
        {sidebar}
      </aside>

      <div className="min-w-0 flex-1">
        <header className="flex min-h-[68px] items-center justify-between gap-4 border-b border-border bg-background px-4 md:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Buka menu admin"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(true)}
              className="grid h-10 w-10 place-items-center border border-border lg:hidden"
            >
              <MenuIcon />
            </button>
            <span className="text-xs font-medium text-foreground">{title}</span>
          </div>

          <div className="flex items-center gap-3">
            <label className="hidden h-[38px] w-[min(21rem,36vw)] items-center gap-2 border border-border bg-surface px-3 sm:flex">
              <SearchIcon width={16} height={16} className="shrink-0 text-muted" />
              <input
                type="search"
                value={search}
                onChange={(event) => updateSearch(event.target.value)}
                placeholder="Cari di halaman ini..."
                aria-label="Cari data admin"
                className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-subtle"
              />
            </label>
            <div className="flex h-[38px] items-center gap-2 border border-border bg-surface px-2.5">
              <span className="grid h-7 w-7 place-items-center bg-accent text-white">
                <UserIcon width={15} height={15} />
              </span>
              <span className="hidden text-left leading-tight sm:block">
                <span className="block max-w-24 truncate text-[11px] font-medium">{accountName}</span>
                <span className="block text-[9px] text-muted">{accountRole}</span>
              </span>
            </div>
          </div>
        </header>

        <div className="mx-auto w-full max-w-[1440px] px-4 py-6 md:px-8 md:py-8">
          {children}
        </div>
      </div>

      {menuOpen ? (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <button
            type="button"
            aria-label="Tutup menu admin"
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0 bg-black/45"
          />
          <aside className="relative h-full w-[min(20rem,85vw)]">
            {sidebar}
          </aside>
        </div>
      ) : null}
    </div>
  );
}
