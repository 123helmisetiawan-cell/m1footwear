import type { Metadata } from "next";
import { DesignSystemShowcase } from "@/components/design-system/design-system-showcase";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";

export const metadata: Metadata = {
  title: "Design System",
  description:
    "Dokumentasi token warna, tipografi, grid, dan komponen UI reusable M1 Footwear.",
  robots: {
    index: false,
    follow: false,
  },
};

const COLOR_TOKENS = [
  { name: "Background", hex: "#F4F1EA", token: "--color-bg", swatchClass: "bg-background" },
  { name: "Surface", hex: "#FBF9F5", token: "--color-surface", swatchClass: "bg-surface" },
  { name: "Surface Muted", hex: "#E8E2D7", token: "--color-surface-muted", swatchClass: "bg-surface-muted" },
  { name: "Charcoal Ink", hex: "#151515", token: "--color-ink", swatchClass: "bg-foreground" },
  { name: "Muted Ink", hex: "#524E48", token: "--color-ink-muted", swatchClass: "bg-muted" },
  { name: "Deep Oxblood", hex: "#6E262C", token: "--color-accent", swatchClass: "bg-accent" },
  { name: "Success", hex: "#1B4D38", token: "--color-success", swatchClass: "bg-success" },
  { name: "Danger", hex: "#851D25", token: "--color-danger", swatchClass: "bg-danger" },
];

export default function DesignSystemPage() {
  return (
    <Container className="py-10 md:py-14">
      <Breadcrumb
        items={[
          { label: "Beranda", href: "/" },
          { label: "Design System" },
        ]}
      />

      <div className="mt-6">
        <SectionHeading
          as="h1"
          eyebrow="Tahap 2 — Luxury Editorial Commerce"
          title="M1 Design System"
          lead="Seluruh komponen dibangun berbasis design tokens, sudut tegas, whitespace luas, navigasi keyboard, dan dukungan prefers-reduced-motion."
        />
      </div>

      {/* Color tokens */}
      <section aria-labelledby="ds-colors" className="mt-14">
        <h2
          id="ds-colors"
          className="border-b border-border pb-3 font-serif text-3xl font-medium text-foreground"
        >
          Palet Warna & Token
        </h2>
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {COLOR_TOKENS.map((item) => (
            <div key={item.token} className="border border-border bg-surface">
              <div
                className={`h-24 w-full border-b border-border ${item.swatchClass}`}
              />
              <div className="p-3.5">
                <p className="text-xs font-semibold text-foreground">
                  {item.name}
                </p>
                <p className="mt-1 font-mono text-[11px] text-subtle">
                  {item.hex}
                </p>
                <p className="mt-0.5 font-mono text-[10px] text-subtle">
                  {item.token}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Typography scale */}
      <section aria-labelledby="ds-type" className="mt-16">
        <h2
          id="ds-type"
          className="border-b border-border pb-3 font-serif text-3xl font-medium text-foreground"
        >
          Skala Tipografi Editorial
        </h2>
        <div className="mt-6 divide-y divide-border border-y border-border">
          <div className="py-6">
            <p className="text-[11px] tracking-[0.2em] text-subtle uppercase">
              Display · Cormorant Garamond
            </p>
            <p className="mt-2 font-serif text-[length:var(--text-display)] leading-[1.03] font-medium">
              Bentuk yang tenang.
            </p>
          </div>
          <div className="py-6">
            <p className="text-[11px] tracking-[0.2em] text-subtle uppercase">
              Heading 1 · Cormorant Garamond
            </p>
            <p className="mt-2 font-serif text-[length:var(--text-h1)] leading-[1.06] font-medium">
              Koleksi Sneakers & Formal
            </p>
          </div>
          <div className="py-6">
            <p className="text-[11px] tracking-[0.2em] text-subtle uppercase">
              Heading 2 · Cormorant Garamond
            </p>
            <p className="mt-2 font-serif text-[length:var(--text-h2)] leading-[1.1] font-medium">
              Material, Konstruksi, dan Perawatan
            </p>
          </div>
          <div className="py-6">
            <p className="text-[11px] tracking-[0.2em] text-subtle uppercase">
              Body · Plus Jakarta Sans
            </p>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted md:text-[15px]">
              Dirancang untuk keterbacaan optimal mulai layar 360px hingga
              desktop lebar dengan rasio kontras tinggi di atas permukaan
              off-white #F4F1EA.
            </p>
          </div>
        </div>
      </section>

      <div className="mt-16">
        <DesignSystemShowcase />
      </div>
    </Container>
  );
}
