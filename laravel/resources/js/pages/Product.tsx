import { Head } from "@inertiajs/react";
import {
  ProductPageView,
  type ProductPageViewProps,
} from "@/components/catalog/product-page-view";
import { ApplicationShell } from "../components/application-shell";

export default function Product({
  product,
  related,
  catalogLookup,
}: ProductPageViewProps) {
  return (
    <ApplicationShell>
      <Head title={product.seoTitle ?? product.name} />
      <ProductPageView
        product={product}
        related={related}
        catalogLookup={catalogLookup}
      />
    </ApplicationShell>
  );
}
