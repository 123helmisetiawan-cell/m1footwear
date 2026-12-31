import type { Metadata } from "next";
import Image from "next/image";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Container } from "@/components/ui/container";
import { EditorialCard } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";

export const metadata: Metadata = {
  title: "Profil Anggota Kelompok",
  description:
    "Kelompok di balik pembuatan website M1 Footwear sebagai proyek tugas.",
  alternates: { canonical: "/tentang" },
};

const members = [
  {
    name: "Aldi Galeh Pratama",
    nim: "2025110153",
    className: "Manajemen 1",
    image: "/images/members/aldi.jpeg",
  },
  {
    name: "M. Nurkholis",
    nim: "2025110006",
    className: "Manajemen 1",
    image: "/images/members/nurkholis.jpeg",
  },
  {
    name: "Hanif Rifqi Alifan",
    nim: "2025110053",
    className: "Manajemen 1",
    image: "/images/members/hanif.jpeg",
  },
];

function initial(name: string) {
  return name.trim().split(/\s+/)[0]?.[0]?.toUpperCase() ?? "";
}

export default function TentangPage() {
  return (
    <Container size="default" className="py-8 sm:py-10 md:py-14">
      <Breadcrumb
        items={[{ label: "Beranda", href: "/" }, { label: "Tentang Kami" }]}
      />
      <div className="mt-6">
        <SectionHeading
          eyebrow="Profil"
          title="Profil Anggota Kelompok"
          lead="Kelompok di balik pembuatan website M1 Footwear sebagai proyek tugas."
        />
      </div>

      <div className="mt-10 grid gap-8 lg:gap-10 grid-cols-1 lg:grid-cols-3">
        {members.map((member) => (
          <EditorialCard
            key={member.nim}
            className="flex flex-col items-center text-center p-8 transition-shadow duration-[var(--duration-base)] hover:shadow-[var(--shadow-modal)]"
          >
            <div className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-full mx-auto mb-6 overflow-hidden border-2 border-border-strong ring-4 ring-surface-muted">
              {member.image ? (
                <Image
                  src={member.image}
                  alt={`Foto ${member.name}`}
                  fill
                  sizes="128px"
                  className="object-cover"
                  priority
                />
              ) : (
                <div className="flex items-center justify-center h-full bg-surface-muted text-3xl font-serif font-medium text-foreground">
                  {initial(member.name)}
                </div>
              )}
            </div>
            <div className="w-full space-y-2">
              <p className="font-serif text-lg font-medium text-foreground">{member.name}</p>
              <div className="flex items-center justify-center gap-2 text-sm text-muted">
                <span className="font-medium text-accent">NIM</span>
                <span>{member.nim}</span>
              </div>
              <p className="text-sm text-subtle">{member.className}</p>
            </div>
          </EditorialCard>
        ))}
      </div>
    </Container>
  );
}
