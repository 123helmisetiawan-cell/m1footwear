import type { ReactNode } from "react";
import { CartProvider } from "@/components/cart/cart-context";
import { SiteChrome } from "@/components/layout/site-chrome";
import { ToastProvider } from "@/components/ui/toast";

export function ApplicationShell({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <CartProvider>
        <SiteChrome>{children}</SiteChrome>
      </CartProvider>
    </ToastProvider>
  );
}
