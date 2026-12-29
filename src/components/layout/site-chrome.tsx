"use client";

import { usePathname } from "next/navigation";
import { AnnouncementBar } from "@/components/layout/announcement-bar";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { SkipLink } from "@/components/layout/skip-link";

export function SiteChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdminRoute = pathname.startsWith("/admin");

  return (
    <>
      <SkipLink />
      {!isAdminRoute ? (
        <>
          <AnnouncementBar />
          <SiteHeader />
        </>
      ) : null}
      <main id="main-content" className="flex-1">
        {children}
      </main>
      {!isAdminRoute ? (
        <>
          <SiteFooter />
          <MobileBottomNav />
        </>
      ) : null}
    </>
  );
}
