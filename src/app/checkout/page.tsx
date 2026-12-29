import type { Metadata } from "next";
import { CheckoutPageClient } from "@/components/checkout/checkout-page-client";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";

export const metadata: Metadata = {
  title: "Checkout",
  description: "Selesaikan pesanan M1 Footwear Anda dengan pengiriman resmi dan pembayaran aman.",
};

export default function CheckoutPage() {
  return (
    <Container className="py-10 md:py-14">
      <Breadcrumb
        items={[
          { label: "Beranda", href: "/" },
          { label: "Keranjang", href: "/keranjang" },
          { label: "Checkout" },
        ]}
      />
      <div className="mt-6">
        <SectionHeading
          as="h1"
          eyebrow="Transaksi Aman"
          title="Checkout"
          lead="Lengkapi alamat pengiriman dan pilih layanan kurir untuk menyelesaikan pesanan Anda."
        />
      </div>
      <CheckoutPageClient />
    </Container>
  );
}
