import type { Metadata } from "next";
import { CartPageClient } from "@/components/cart/cart-page-client";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";

export const metadata: Metadata = {
  title: "Keranjang Belanja",
  description: "Kelola item keranjang M1 Footwear Anda sebelum checkout.",
};

export default function KeranjangPage() {
  return (
    <Container className="py-10 md:py-14">
      <Breadcrumb
        items={[{ label: "Beranda", href: "/" }, { label: "Keranjang" }]}
      />
      <div className="mt-6">
        <SectionHeading
          as="h1"
          eyebrow="Belanja"
          title="Keranjang Belanja"
          lead="Periksa pilihan produk, ukuran, dan jumlah pesanan Anda sebelum melanjutkan ke checkout."
        />
      </div>
      <CartPageClient />
    </Container>
  );
}
