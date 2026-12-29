export interface NavLinkItem {
  label: string;
  href: string;
  description?: string;
}

export interface FooterColumn {
  heading: string;
  links: readonly NavLinkItem[];
}

export const BRAND_META = {
  name: "M1",
  fullName: "M1 Footwear",
  tagline: "Siluet minimalis. Konstruksi disiplin. Dirancang di Indonesia.",
  currency: "IDR",
  locale: "Bahasa Indonesia",
  country: "Indonesia",
  priceRangeLabel: "Rp 200.000 – Rp 500.000",
} as const;

export const ANNOUNCEMENT_TEXT =
  "M1 Footwear · Ukuran EU 39–44";

export const PRIMARY_NAV_LINKS: readonly NavLinkItem[] = [
  { label: "Beranda", href: "/" },
  { label: "Katalog", href: "/katalog" },
  { label: "Sneakers", href: "/katalog?kategori=sneakers" },
  { label: "Formal", href: "/katalog?kategori=formal" },
  { label: "Running", href: "/katalog?kategori=running" },
  { label: "Panduan Ukuran", href: "/panduan-ukuran" },
];

export const SEARCH_QUICK_CATEGORIES: readonly NavLinkItem[] = [
  { label: "Sneakers", href: "/katalog?kategori=sneakers" },
  { label: "Formal", href: "/katalog?kategori=formal" },
  { label: "Running", href: "/katalog?kategori=running" },
  { label: "Multi-Category", href: "/katalog?kategori=multi-category" },
];

export const UTILITY_NAV_LINKS = {
  wishlist: { label: "Wishlist", href: "/wishlist" },
  account: { label: "Akun", href: "/akun" },
  login: { label: "Masuk / Daftar", href: "/masuk" },
  sizeGuide: { label: "Panduan Ukuran", href: "/panduan-ukuran" },
  trackOrder: { label: "Lacak Pesanan", href: "/lacak-pesanan" },
} as const;

export const FOOTER_COLUMNS: readonly FooterColumn[] = [
  {
    heading: "Koleksi",
    links: [
      { label: "Semua Produk", href: "/katalog" },
      { label: "Sneakers", href: "/katalog?kategori=sneakers" },
      { label: "Formal", href: "/katalog?kategori=formal" },
      { label: "Running", href: "/katalog?kategori=running" },
      { label: "Multi-Category", href: "/katalog?kategori=multi-category" },
    ],
  },
  {
    heading: "Layanan",
    links: [
      { label: "Panduan Ukuran", href: "/panduan-ukuran" },
      { label: "Lacak Pesanan", href: "/lacak-pesanan" },
      { label: "Kebijakan Pengiriman", href: "/kebijakan-pengiriman" },
      { label: "Retur & Penukaran", href: "/kebijakan-retur" },
      { label: "Kontak & FAQ", href: "/faq" },
    ],
  },
  {
    heading: "Pelanggan",
    links: [
      { label: "Akun Saya", href: "/akun" },
      { label: "Wishlist", href: "/wishlist" },
      { label: "Keranjang Belanja", href: "/keranjang" },
      { label: "Masuk / Daftar", href: "/masuk" },
    ],
  },
  {
    heading: "Legal",
    links: [
      { label: "Kebijakan Privasi", href: "/kebijakan-privasi" },
      { label: "Syarat & Ketentuan", href: "/syarat-ketentuan" },
    ],
  },
];
