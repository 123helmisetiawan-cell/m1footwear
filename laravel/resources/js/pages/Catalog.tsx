import { Head } from "@inertiajs/react";
import {
  CatalogPageView,
  type CatalogPageInitialQuery,
} from "@/components/catalog/catalog-page-view";
import type { CatalogQueryResult } from "@/modules/catalog/types";
import { ApplicationShell } from "../components/application-shell";

export default function Catalog({
  result,
  initialQuery,
}: {
  result: CatalogQueryResult;
  initialQuery: CatalogPageInitialQuery;
}) {
  return (
    <ApplicationShell>
      <Head title="Katalog Sepatu" />
      <CatalogPageView result={result} initialQuery={initialQuery} />
    </ApplicationShell>
  );
}
