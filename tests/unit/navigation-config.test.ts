import { describe, expect, it } from "vitest";
import {
  BRAND_META,
  FOOTER_COLUMNS,
  PRIMARY_NAV_LINKS,
  SEARCH_QUICK_CATEGORIES,
} from "@/components/layout/navigation-config";

describe("navigation config", () => {
  it("menyimpan metadata brand M1 yang konsisten", () => {
    expect(BRAND_META.name).toBe("M1");
    expect(BRAND_META.currency).toBe("IDR");
    expect(BRAND_META.locale).toBe("Bahasa Indonesia");
  });

  it("tidak memiliki href duplikat di navigasi utama", () => {
    const hrefs = PRIMARY_NAV_LINKS.map((item) => item.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("menyediakan kolom footer dan kategori pencarian cepat yang terstruktur", () => {
    expect(FOOTER_COLUMNS.length).toBeGreaterThanOrEqual(4);
    expect(SEARCH_QUICK_CATEGORIES.length).toBeGreaterThanOrEqual(3);
    for (const col of FOOTER_COLUMNS) {
      expect(col.heading.length).toBeGreaterThan(0);
      expect(col.links.length).toBeGreaterThan(0);
    }
  });
});
