import { router, usePage } from "@inertiajs/react";
import { useMemo } from "react";

export function usePathname(): string {
  return usePage().url.split("?")[0] ?? "/";
}

export function useSearchParams(): URLSearchParams {
  const url = usePage().url;

  return useMemo(() => {
    const query = url.split("?")[1] ?? "";
    return new URLSearchParams(query);
  }, [url]);
}

export function useParams(): Record<string, string> {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean).map(decodeURIComponent);

  if (segments[0] === "produk" && segments[1]) {
    return { slug: segments[1] };
  }

  if (segments[0] === "pesanan" && segments[1]) {
    return { orderNumber: segments[1] };
  }

  if (segments[0] === "admin" && segments[1]) {
    return { section: segments[1] };
  }

  return {};
}

export function useRouter() {
  return useMemo(
    () => ({
      push: (url: string) => router.visit(url),
      replace: (url: string) => router.visit(url, { replace: true }),
      refresh: () => router.reload(),
      back: () => window.history.back(),
    }),
    [],
  );
}
