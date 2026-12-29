export type CatalogSortOption = "terbaru" | "harga-terendah" | "harga-tertinggi" | "populer";

export interface CatalogImageDTO {
  id: string;
  url: string;
  altText: string;
  angle?: string | null;
  isPrimary: boolean;
  colorSlug?: string | null;
}

export interface CatalogColorDTO {
  id: string;
  name: string;
  slug: string;
  hexCode: string;
}

export interface CatalogSizeDTO {
  id: string;
  code: string;
  euSize: string;
  ukSize?: string | null;
  usSize?: string | null;
  footLengthMm: number;
  sortOrder: number;
}

export interface CatalogVariantDTO {
  id: string;
  sku: string;
  colorId: string;
  colorSlug: string;
  colorName: string;
  colorHex: string;
  sizeId: string;
  sizeCode: string;
  euSize: string;
  priceIdr: number;
  discountPriceIdr: number | null;
  availableStock: number;
  weightGrams: number;
}

export interface CatalogCategoryDTO {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
}

export interface CatalogProductDTO {
  id: string;
  name: string;
  slug: string;
  skuPrefix: string;
  shortDescription: string | null;
  description: string;
  material: string | null;
  construction: string | null;
  careInstructions: string | null;
  fitNote: string | null;
  basePriceIdr: number;
  compareAtPriceIdr: number | null;
  isNewArrival: boolean;
  isFeatured: boolean;
  isFeaturedBestSeller: boolean;
  bestSellerRank: number | null;
  hasModel3D: boolean;
  model3DUrl: string | null;
  publishedAt: string | null;
  category: CatalogCategoryDTO;
  images: CatalogImageDTO[];
  colors: CatalogColorDTO[];
  sizes: CatalogSizeDTO[];
  variants: CatalogVariantDTO[];
  totalAvailableStock: number;
  soldQuantity: number;
  seoTitle: string | null;
  seoDescription: string | null;
}

export interface CatalogFilterParams {
  q?: string;
  category?: string;
  color?: string;
  size?: string;
  minPrice?: number;
  maxPrice?: number;
  inStockOnly?: boolean;
  sort?: CatalogSortOption;
  page?: number;
  pageSize?: number;
}

export interface CatalogQueryResult {
  items: CatalogProductDTO[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  dataSource: "database" | "preview-catalog";
  hasActualSales: boolean;
  availableCategories: CatalogCategoryDTO[];
  availableColors: CatalogColorDTO[];
  availableSizes: CatalogSizeDTO[];
}
