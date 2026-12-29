import type { ReactNode } from "react";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";

export interface InformationSection {
  title: string;
  content: ReactNode;
}

export function InformationPage({
  breadcrumbLabel,
  eyebrow,
  title,
  description,
  sections,
  draftNotice,
}: {
  breadcrumbLabel: string;
  eyebrow: string;
  title: string;
  description?: string;
  sections: readonly InformationSection[];
  draftNotice?: string;
}) {
  return (
    <Container size="narrow" className="py-8 sm:py-10 md:py-14">
      <Breadcrumb
        items={[{ label: "Beranda", href: "/" }, { label: breadcrumbLabel }]}
      />
      <div className="mt-6">
        <SectionHeading
          as="h1"
          eyebrow={eyebrow}
          title={title}
          lead={description}
        />
      </div>

      {draftNotice ? (
        <aside
          aria-label="Catatan sebelum publikasi"
          className="mt-8 border border-border bg-surface-muted px-4 py-4 text-sm leading-relaxed text-muted sm:px-5"
        >
          <p className="font-medium text-foreground">Perlu dilengkapi sebelum publikasi</p>
          <p className="mt-1">{draftNotice}</p>
        </aside>
      ) : null}

      <article className="mt-8 space-y-7 text-sm leading-relaxed text-muted sm:mt-10 sm:space-y-8">
        {sections.map((section, index) => (
          <section key={section.title}>
            <h2 className="font-serif text-xl font-medium text-foreground sm:text-2xl">
              {index + 1}. {section.title}
            </h2>
            <div className="mt-2 space-y-3">{section.content}</div>
          </section>
        ))}
      </article>
    </Container>
  );
}
