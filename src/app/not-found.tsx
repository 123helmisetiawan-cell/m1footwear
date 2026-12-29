import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { ArrowRightIcon } from "@/components/ui/icons";

export default function NotFound() {
  return (
    <Container size="narrow" className="py-24 md:py-32">
      <div className="border-t border-border-strong pt-10">
        <p className="text-[11px] font-semibold tracking-[0.24em] text-accent uppercase">
          Halaman Tidak Ditemukan
        </p>
        <h1 className="mt-4 font-serif text-[length:var(--text-h1)] leading-[1.06] font-medium text-foreground">
          Tautan yang Anda cari tidak tersedia.
        </h1>
        <p className="mt-5 max-w-xl text-sm leading-relaxed text-muted md:text-base">
          Halaman mungkin telah dipindahkan atau alamat URL tidak sesuai.
          Silakan kembali ke beranda atau telusuri koleksi M1 Footwear.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href="/" variant="primary" size="md">
            <span>Kembali ke Beranda</span>
            <ArrowRightIcon width={14} height={14} />
          </ButtonLink>
          <ButtonLink href="/katalog" variant="secondary" size="md">
            Jelajahi Katalog
          </ButtonLink>
        </div>
      </div>
    </Container>
  );
}
