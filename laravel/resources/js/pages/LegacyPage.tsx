import { Head } from "@inertiajs/react";
import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from "react";
import { ApplicationShell } from "../components/application-shell";

type LegacyPageProps = Record<string, unknown> & {
  legacyPage: string;
  pageTitle: string;
};

const legacyPageModules = import.meta.glob<ComponentType<Record<string, unknown>>>([
  "../../../../src/app/**/page.tsx",
  "!../../../../src/app/page.tsx",
  "!../../../../src/app/katalog/page.tsx",
  "!../../../../src/app/produk/**/page.tsx",
  "!../../../../src/app/admin/**/page.tsx",
], { import: "default" });

const adminPageModules = import.meta.glob<ComponentType<Record<string, unknown>>>([
  "../../../../src/app/admin/page.tsx",
  "../../../../src/app/admin/dashboard/page.tsx",
  "../../../../src/app/admin/catalog/page.tsx",
  "../../../../src/app/admin/login/page.tsx",
], { import: "default" });

const legacyPages = { ...legacyPageModules, ...adminPageModules };

const legacyPageComponents: Record<
  string,
  LazyExoticComponent<ComponentType<Record<string, unknown>>>
> = {};

for (const [path, loadPage] of Object.entries(legacyPages)) {
  legacyPageComponents[path] = lazy(async () => ({ default: await loadPage() }));
}

export default function LegacyPage({
  legacyPage,
  pageTitle,
  ...pageProps
}: LegacyPageProps) {
  const Page = legacyPageComponents[`../../../../src/app/${legacyPage}.tsx`];
  if (!Page) {
    throw new Error(`Halaman lama "${legacyPage}" tidak ditemukan.`);
  }

  return (
    <ApplicationShell>
      <Head title={pageTitle} />
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-screen-xl px-4 py-16 text-sm text-subtle">
            Memuat halaman...
          </div>
        }
      >
        <Page {...pageProps} />
      </Suspense>
    </ApplicationShell>
  );
}
