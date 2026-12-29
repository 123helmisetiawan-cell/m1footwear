import type {
  CatalogCategoryDTO,
  CatalogColorDTO,
  CatalogProductDTO,
  CatalogSizeDTO,
} from "@/modules/catalog/types";

export const SEED_CATEGORIES: readonly CatalogCategoryDTO[] = [
  {
    id: "cat-sneakers",
    name: "Sneakers",
    slug: "sneakers",
    description: "Siluet low-top minimalis untuk mobilitas harian kota.",
    imageUrl: "/images/products/sneaker-charcoal.jpg",
  },
  {
    id: "cat-formal",
    name: "Formal",
    slug: "formal",
    description: "Garis rendah dan rapi untuk ruang kerja maupun acara resmi.",
    imageUrl: "/images/products/formal-charcoal.jpg",
  },
  {
    id: "cat-running",
    name: "Running",
    slug: "running",
    description: "Mesh bernapas dan bantalan ringan untuk latihan rutin.",
    imageUrl: "/images/products/running-sandstone.jpg",
  },
  {
    id: "cat-multi",
    name: "Multi-Category",
    slug: "multi-category",
    description: "Desain serbaguna lintas aktivitas dengan palet netral.",
    imageUrl: "/images/products/sneaker-oxblood.jpg",
  },
];

export const SEED_COLORS: readonly CatalogColorDTO[] = [
  { id: "col-charcoal", name: "Charcoal", slug: "charcoal", hexCode: "#151515" },
  { id: "col-offwhite", name: "Off White", slug: "off-white", hexCode: "#F4F1EA" },
  { id: "col-oxblood", name: "Deep Oxblood", slug: "deep-oxblood", hexCode: "#6E262C" },
  { id: "col-sandstone", name: "Sandstone", slug: "sandstone", hexCode: "#B8A994" },
];

export const SEED_SIZES: readonly CatalogSizeDTO[] = [
  { id: "sz-39", code: "EU39", euSize: "39", ukSize: "6", usSize: "7", footLengthMm: 245, sortOrder: 1 },
  { id: "sz-40", code: "EU40", euSize: "40", ukSize: "6.5", usSize: "7.5", footLengthMm: 250, sortOrder: 2 },
  { id: "sz-41", code: "EU41", euSize: "41", ukSize: "7", usSize: "8", footLengthMm: 258, sortOrder: 3 },
  { id: "sz-42", code: "EU42", euSize: "42", ukSize: "8", usSize: "9", footLengthMm: 265, sortOrder: 4 },
  { id: "sz-43", code: "EU43", euSize: "43", ukSize: "9", usSize: "10", footLengthMm: 272, sortOrder: 5 },
  { id: "sz-44", code: "EU44", euSize: "44", ukSize: "9.5", usSize: "10.5", footLengthMm: 280, sortOrder: 6 },
];

function buildVariants(
  skuPrefix: string,
  priceIdr: number,
  discountPriceIdr: number | null,
  colors: CatalogColorDTO[],
  stockMap: Record<string, number>
) {
  const variants = [];
  for (const color of colors) {
    for (const size of SEED_SIZES) {
      const key = `${color.slug}-${size.euSize}`;
      const availableStock = stockMap[key] ?? 0;
      variants.push({
        id: `var-${skuPrefix}-${color.slug}-${size.euSize}`,
        sku: `${skuPrefix}-${color.slug.slice(0, 3).toUpperCase()}-${size.euSize}`,
        colorId: color.id,
        colorSlug: color.slug,
        colorName: color.name,
        colorHex: color.hexCode,
        sizeId: size.id,
        sizeCode: size.code,
        euSize: size.euSize,
        priceIdr,
        discountPriceIdr,
        availableStock,
        weightGrams: 920,
      });
    }
  }
  return variants;
}

function makeProduct(config: {
  id: string;
  name: string;
  slug: string;
  skuPrefix: string;
  shortDescription: string;
  description: string;
  material: string;
  construction: string;
  careInstructions: string;
  fitNote: string;
  basePriceIdr: number;
  compareAtPriceIdr?: number | null;
  isNewArrival: boolean;
  isFeatured: boolean;
  isFeaturedBestSeller: boolean;
  bestSellerRank: number | null;
  publishedAt: string;
  category: CatalogCategoryDTO;
  colors: CatalogColorDTO[];
  images: Array<{ url: string; altText: string; angle: string; isPrimary: boolean; colorSlug?: string | null }>;
  stockMap: Record<string, number>;
}): CatalogProductDTO {
  const variants = buildVariants(
    config.skuPrefix,
    config.basePriceIdr,
    config.compareAtPriceIdr && config.compareAtPriceIdr > config.basePriceIdr
      ? config.basePriceIdr
      : null,
    config.colors,
    config.stockMap
  );
  const totalAvailableStock = variants.reduce((sum, v) => sum + v.availableStock, 0);

  return {
    id: config.id,
    name: config.name,
    slug: config.slug,
    skuPrefix: config.skuPrefix,
    shortDescription: config.shortDescription,
    description: config.description,
    material: config.material,
    construction: config.construction,
    careInstructions: config.careInstructions,
    fitNote: config.fitNote,
    basePriceIdr: config.basePriceIdr,
    compareAtPriceIdr: config.compareAtPriceIdr ?? null,
    isNewArrival: config.isNewArrival,
    isFeatured: config.isFeatured,
    isFeaturedBestSeller: config.isFeaturedBestSeller,
    bestSellerRank: config.bestSellerRank,
    hasModel3D: false,
    model3DUrl: null,
    publishedAt: config.publishedAt,
    category: config.category,
    colors: config.colors,
    sizes: [...SEED_SIZES],
    images: config.images.map((img, index) => ({
      id: `img-${config.id}-${index + 1}`,
      ...img,
      colorSlug: img.colorSlug ?? null,
    })),
    variants,
    totalAvailableStock,
    soldQuantity: 0,
    seoTitle: `${config.name} — ${config.category.name}`,
    seoDescription: config.shortDescription,
  };
}

const [catSneakers, catFormal, catRunning, catMulti] = SEED_CATEGORIES as [
  CatalogCategoryDTO,
  CatalogCategoryDTO,
  CatalogCategoryDTO,
  CatalogCategoryDTO,
];
const [colCharcoal, colOffWhite, colOxblood, colSandstone] = SEED_COLORS as [
  CatalogColorDTO,
  CatalogColorDTO,
  CatalogColorDTO,
  CatalogColorDTO,
];

/**
 * Dataset katalog pratinjau untuk development ketika DATABASE_URL belum diisi.
 * Tidak memuat testimoni, statistik penjualan, rating, atau klaim fiktif.
 */
export const PREVIEW_CATALOG_PRODUCTS: readonly CatalogProductDTO[] = [
  makeProduct({
    id: "prod-m1-court-01",
    name: "M1 Court 01 Low",
    slug: "m1-court-01-low",
    skuPrefix: "M1C01",
    shortDescription: "Sneaker low-top minimalis berbahan kulit sintetis matte dan aksen suede halus.",
    description:
      "M1 Court 01 Low dirancang untuk pemakaian harian dengan proporsi bersih, lining bernapas, dan outsole karet datar berdaya cengkeram baik. Mudah dipadukan dengan celana bahan maupun denim santai.",
    material: "Upper microfiber matte dengan panel suede, lining mesh lembut, outsole karet TPR.",
    construction: "Cemented construction dengan jahitan penguat di keliling foxing dan heel counter terstruktur.",
    careInstructions: "Bersihkan permukaan dengan kain lembap lembut dan sikat suede kering. Hindari perendaman penuh dan sinar matahari langsung saat mengeringkan.",
    fitNote: "True to size. Untuk kaki lebar, pertimbangkan naik satu ukuran.",
    basePriceIdr: 349000,
    isNewArrival: true,
    isFeatured: true,
    isFeaturedBestSeller: true,
    bestSellerRank: 1,
    publishedAt: "2026-12-20T00:00:00.000Z",
    category: catSneakers,
    colors: [colCharcoal, colOffWhite],
    images: [
      { url: "/images/products/sneaker-charcoal.jpg", altText: "M1 Court 01 Low Charcoal tampak samping", angle: "3/4 samping", isPrimary: true, colorSlug: "charcoal" },
      { url: "/images/products/sneaker-side-detail.jpg", altText: "Detail jahitan dan tumit M1 Court 01 Low", angle: "detail belakang", isPrimary: false, colorSlug: "charcoal" },
    ],
    stockMap: {
      "charcoal-39": 4,
      "charcoal-40": 6,
      "charcoal-41": 0,
      "charcoal-42": 5,
      "charcoal-43": 3,
      "charcoal-44": 2,
      "off-white-39": 3,
      "off-white-40": 4,
      "off-white-41": 4,
      "off-white-42": 2,
      "off-white-43": 0,
      "off-white-44": 1,
    },
  }),
  makeProduct({
    id: "prod-m1-oxblood-ed",
    name: "M1 Studio Oxblood",
    slug: "m1-studio-oxblood",
    skuPrefix: "M1SOX",
    shortDescription: "Siluet off-white dengan aksen heel tab Deep Oxblood sebagai penanda koleksi M1.",
    description:
      "Terinspirasi dari galeri monokrom hangat, M1 Studio Oxblood memadukan warna Off White dengan aksen Deep Oxblood pada bagian tumit. Memberi karakter tenang tanpa detail berlebihan.",
    material: "Upper smooth leather-feel matte, tab tumit suede Deep Oxblood, insole busa EVA empuk.",
    construction: "Sidewall stitch reinforcement dengan kerah tumit berlapis busa kepadatan ganda.",
    careInstructions: "Lap dengan kain kering setelah digunakan. Simpan di kotak sejuk dengan silica gel.",
    fitNote: "True to size dengan ruang depan standar.",
    basePriceIdr: 389000,
    compareAtPriceIdr: 449000,
    isNewArrival: true,
    isFeatured: true,
    isFeaturedBestSeller: true,
    bestSellerRank: 2,
    publishedAt: "2026-12-22T00:00:00.000Z",
    category: catMulti,
    colors: [colOxblood, colCharcoal],
    images: [
      { url: "/images/products/sneaker-oxblood.jpg", altText: "M1 Studio Oxblood tampak samping", angle: "3/4 samping", isPrimary: true, colorSlug: "deep-oxblood" },
    ],
    stockMap: {
      "deep-oxblood-39": 5,
      "deep-oxblood-40": 6,
      "deep-oxblood-41": 5,
      "deep-oxblood-42": 4,
      "deep-oxblood-43": 2,
      "deep-oxblood-44": 0,
      "charcoal-39": 2,
      "charcoal-40": 4,
      "charcoal-41": 3,
      "charcoal-42": 3,
      "charcoal-43": 1,
      "charcoal-44": 1,
    },
  }),
  makeProduct({
    id: "prod-m1-derby-01",
    name: "M1 Monolith Derby",
    slug: "m1-monolith-derby",
    skuPrefix: "M1MDB",
    shortDescription: "Sepatu derby formal ramping dengan finishing matte charcoal yang tegas.",
    description:
      "M1 Monolith Derby menyederhanakan siluet formal klasik agar tetap ringan untuk penggunaan seharian — dari rapat kampus hingga acara resmi malam hari.",
    material: "Upper faux-calfskin matte tahan lipatan halus, insole kulit sintetis breathable, outsole karet tipis.",
    construction: "Welt trim rapi dengan tumit rendah seimbang dan konstruksi sol tahan slip ringan.",
    careInstructions: "Seka debu menggunakan sikat lembut lalu aplikasikan krim netral tipis bila diperlukan.",
    fitNote: "Profil ramping. Pilih naik satu ukuran untuk kaki lebar.",
    basePriceIdr: 459000,
    isNewArrival: false,
    isFeatured: true,
    isFeaturedBestSeller: true,
    bestSellerRank: 3,
    publishedAt: "2026-12-10T00:00:00.000Z",
    category: catFormal,
    colors: [colCharcoal],
    images: [
      { url: "/images/products/formal-charcoal.jpg", altText: "M1 Monolith Derby Charcoal tampak samping", angle: "3/4 samping", isPrimary: true, colorSlug: "charcoal" },
    ],
    stockMap: {
      "charcoal-39": 2,
      "charcoal-40": 5,
      "charcoal-41": 4,
      "charcoal-42": 6,
      "charcoal-43": 3,
      "charcoal-44": 0,
    },
  }),
  makeProduct({
    id: "prod-m1-tempo-run",
    name: "M1 Tempo Stride",
    slug: "m1-tempo-stride",
    skuPrefix: "M1TMP",
    shortDescription: "Sepatu lari ringan berbahan mesh bernapas dalam warna Sandstone & Charcoal.",
    description:
      "Dirancang untuk jogging santai, jalan cepat, dan latihan rutin harian. Midsole EVA responsif membantu mengurangi tekanan pijakan tanpa menambah beban.",
    material: "Engineered mesh breathable, overlay sintetis ringan, midsole EVA ringan, outsole karet berpola traksi.",
    construction: "Upper seamless minim gesekan dengan gusset lidah untuk kestabilan kaki tengah.",
    careInstructions: "Bersihkan dengan sabun lembut dan air dingin, lalu keringkan di tempat teduh berventilasi.",
    fitNote: "True to size dengan ruang jari atletik standar.",
    basePriceIdr: 419000,
    isNewArrival: true,
    isFeatured: true,
    isFeaturedBestSeller: false,
    bestSellerRank: null,
    publishedAt: "2026-12-24T00:00:00.000Z",
    category: catRunning,
    colors: [colSandstone, colCharcoal],
    images: [
      { url: "/images/products/running-sandstone.jpg", altText: "M1 Tempo Stride Sandstone tampak samping", angle: "3/4 samping", isPrimary: true, colorSlug: "sandstone" },
    ],
    stockMap: {
      "sandstone-39": 3,
      "sandstone-40": 5,
      "sandstone-41": 6,
      "sandstone-42": 4,
      "sandstone-43": 2,
      "sandstone-44": 2,
      "charcoal-39": 0,
      "charcoal-40": 3,
      "charcoal-41": 4,
      "charcoal-42": 3,
      "charcoal-43": 2,
      "charcoal-44": 1,
    },
  }),
  makeProduct({
    id: "prod-m1-canvas-daily",
    name: "M1 Essential Slip",
    slug: "m1-essential-slip",
    skuPrefix: "M1ESL",
    shortDescription: "Pilihan paling ringkas di rentang entry-level M1 untuk pemakaian santai harian.",
    description:
      "M1 Essential Slip mengutamakan bobot ringan dan kemudahan pakai untuk mobilitas sehari-hari di iklim tropis Indonesia.",
    material: "Upper tekstil padat berlapis tipis, insole busa lembut, outsole karet fleksibel.",
    construction: "Konstruksi sol vulcanized fleksibel untuk gerakan alami.",
    careInstructions: "Sikat debu kering, bersihkan noda lokal dengan kain lembap.",
    fitNote: "True to size.",
    basePriceIdr: 249000,
    isNewArrival: false,
    isFeatured: false,
    isFeaturedBestSeller: true,
    bestSellerRank: 4,
    publishedAt: "2026-12-05T00:00:00.000Z",
    category: catSneakers,
    colors: [colOffWhite, colCharcoal],
    images: [],
    stockMap: {
      "off-white-39": 8,
      "off-white-40": 6,
      "off-white-41": 5,
      "off-white-42": 7,
      "off-white-43": 4,
      "off-white-44": 3,
      "charcoal-39": 4,
      "charcoal-40": 5,
      "charcoal-41": 5,
      "charcoal-42": 4,
      "charcoal-43": 3,
      "charcoal-44": 0,
    },
  }),
  makeProduct({
    id: "prod-m1-commuter-v1",
    name: "M1 Commuter Multi",
    slug: "m1-commuter-multi",
    skuPrefix: "M1CMT",
    shortDescription: "Hibrida sneaker-running dengan profil bersih untuk perjalanan harian jarak jauh.",
    description:
      "M1 Commuter Multi menggabungkan tampilan tenang untuk kantor kasual dengan bantalan responsif untuk aktivitas bergerak sepanjang hari.",
    material: "Kombinasi mesh padat dan panel matte charcoal, outsole karet tahan abrasi.",
    construction: "Konstruksi midsole ganda dengan penopang lengkung kaki ringan.",
    careInstructions: "Bersihkan menggunakan kain lembap dan jauhkan dari pengering bersuhu tinggi.",
    fitNote: "True to size.",
    basePriceIdr: 495000,
    isNewArrival: true,
    isFeatured: false,
    isFeaturedBestSeller: false,
    bestSellerRank: null,
    publishedAt: "2026-12-18T00:00:00.000Z",
    category: catMulti,
    colors: [colCharcoal, colSandstone],
    images: [],
    stockMap: {
      "charcoal-39": 2,
      "charcoal-40": 3,
      "charcoal-41": 4,
      "charcoal-42": 3,
      "charcoal-43": 1,
      "charcoal-44": 1,
      "sandstone-39": 0,
      "sandstone-40": 2,
      "sandstone-41": 3,
      "sandstone-42": 2,
      "sandstone-43": 2,
      "sandstone-44": 0,
    },
  }),
];
