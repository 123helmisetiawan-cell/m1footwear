import type { Metadata } from "next";
import { WishlistPageClient } from "@/components/wishlist/wishlist-page-client";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";

export const metadata: Metadata = {
  title: "Wishlist",
  description: "Daftar sepatu favorit yang Anda simpan di akun M1 Footwear.",
};

export default function WishlistPage() {
  return (
    <Container className="py-10 md:py-14">
      <Breadcrumb
        items={[{ label: "Beranda", href: "/" }, { label: "Wishlist" }]}
      />
      <div className="mt-6">
        <SectionHeading
          as="h1"
          eyebrow="Favorit"
          title="Wishlist Saya"
          lead="Simpan siluet pilihan Anda untuk dibandingkan sebelum checkout."
        />
      </div>
      <WishlistPageClient />
    </Container>
  );
}
