/**
 * Seed khusus DEVELOPMENT & TESTING untuk M1 Footwear.
 * Jangan menjalankan data dummy ini pada database produksi.
 */
import "dotenv/config";
import { randomBytes, randomUUID, scrypt } from "node:crypto";
import { getPrisma } from "../src/lib/prisma";
import {
  PERMISSIONS,
  ROLE_KEYS,
  ROLE_PERMISSION_MATRIX,
  type RoleKey,
} from "../src/lib/permissions";
import { PREVIEW_CATALOG_PRODUCTS } from "../src/modules/catalog/seed-data";

function hashPassword(password: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const salt = randomBytes(16).toString("hex");
    scrypt(password.normalize("NFKC"), salt, 64, {
      N: 16384,
      r: 16,
      p: 1,
      maxmem: 128 * 16384 * 16 * 2,
    }, (err, key) => {
      if (err) reject(err);
      else resolve(`${salt}:${key.toString("hex")}`);
    });
  });
}

const ADMIN_USERS = [
  {
    email: "admin@gmail.com",
    name: "Administrator",
    roleKey: "ADMIN",
    password: "password123",
  },
  {
    email: "superadmin@gmail.com",
    name: "Super Administrator",
    roleKey: "SUPER_ADMIN",
    password: "password123",
  },
];

const ROLE_DESCRIPTIONS: Record<RoleKey, { name: string; description: string }> = {
  CUSTOMER: {
    name: "Pelanggan",
    description: "Akun pembeli dengan akses ke katalog dan pesanan miliknya.",
  },
  ADMIN: {
    name: "Administrator",
    description: "Pengelola operasional katalog, stok, pesanan, dan retur.",
  },
  SUPER_ADMIN: {
    name: "Super Administrator",
    description: "Akses penuh termasuk pengelolaan role, sistem, dan refund.",
  },
};

const SEED_CATEGORIES = [
  { name: "Sneakers", slug: "sneakers", displayOrder: 1, imageUrl: "/images/products/sneaker-charcoal.jpg" },
  { name: "Formal", slug: "formal", displayOrder: 2, imageUrl: "/images/products/formal-charcoal.jpg" },
  { name: "Running", slug: "running", displayOrder: 3, imageUrl: "/images/products/running-sandstone.jpg" },
  { name: "Multi-Category", slug: "multi-category", displayOrder: 4, imageUrl: "/images/products/sneaker-oxblood.jpg" },
];

const SEED_COLORS = [
  { name: "Charcoal", slug: "charcoal", hexCode: "#151515", sortOrder: 1 },
  { name: "Off White", slug: "off-white", hexCode: "#F4F1EA", sortOrder: 2 },
  { name: "Deep Oxblood", slug: "deep-oxblood", hexCode: "#6E262C", sortOrder: 3 },
  { name: "Sandstone", slug: "sandstone", hexCode: "#B8A994", sortOrder: 4 },
];

const SEED_SIZES = [
  { code: "EU39", euSize: "39", ukSize: "6", usSize: "7", footLengthMm: 245, sortOrder: 1 },
  { code: "EU40", euSize: "40", ukSize: "6.5", usSize: "7.5", footLengthMm: 250, sortOrder: 2 },
  { code: "EU41", euSize: "41", ukSize: "7", usSize: "8", footLengthMm: 258, sortOrder: 3 },
  { code: "EU42", euSize: "42", ukSize: "8", usSize: "9", footLengthMm: 265, sortOrder: 4 },
  { code: "EU43", euSize: "43", ukSize: "9", usSize: "10", footLengthMm: 272, sortOrder: 5 },
  { code: "EU44", euSize: "44", ukSize: "9.5", usSize: "10.5", footLengthMm: 280, sortOrder: 6 },
];

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Seed development dilarang dijalankan pada NODE_ENV=production.");
  }

  const prisma = getPrisma();

  console.info("Menyemai permission RBAC...");
  const permissionMap = new Map<string, string>();
  for (const key of PERMISSIONS) {
    const [moduleName] = key.split(":");
    const perm = await prisma.permission.upsert({
      where: { key },
      update: { module: moduleName ?? "general" },
      create: {
        key,
        module: moduleName ?? "general",
        description: `Izin ${key}`,
      },
    });
    permissionMap.set(key, perm.id);
  }

  console.info("Menyemai role RBAC...");
  const roleMap = new Map<string, string>();
  for (const roleKey of ROLE_KEYS) {
    const meta = ROLE_DESCRIPTIONS[roleKey];
    const role = await prisma.role.upsert({
      where: { key: roleKey },
      update: { name: meta.name, description: meta.description },
      create: {
        key: roleKey,
        name: meta.name,
        description: meta.description,
        isSystem: true,
      },
    });
    roleMap.set(roleKey, role.id);

    for (const permKey of ROLE_PERMISSION_MATRIX[roleKey]) {
      const permissionId = permissionMap.get(permKey);
      if (!permissionId) continue;
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: {
            roleId: role.id,
            permissionId,
          },
        },
        update: {},
        create: {
          roleId: role.id,
          permissionId,
        },
      });
    }
  }

  console.info("Menyemai akun admin & super admin...");
  for (const au of ADMIN_USERS) {
    const roleId = roleMap.get(au.roleKey);
    if (!roleId) continue;

    const passwordHash = await hashPassword(au.password);

    const user = await prisma.user.upsert({
      where: { email: au.email },
      update: {
        name: au.name,
        roleKey: au.roleKey,
        roleId,
        emailVerified: true,
      },
      create: {
        id: randomUUID(),
        email: au.email,
        name: au.name,
        roleKey: au.roleKey,
        roleId,
        emailVerified: true,
      },
    });

    await prisma.account.upsert({
      where: {
        providerId_accountId: {
          providerId: "credential",
          accountId: user.id,
        },
      },
      update: {
        password: passwordHash,
      },
      create: {
        id: randomUUID(),
        userId: user.id,
        providerId: "credential",
        accountId: user.id,
        password: passwordHash,
      },
    });
  }

  console.info("Menyemai kategori, warna, dan ukuran dasar M1...");
  for (const cat of SEED_CATEGORIES) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, displayOrder: cat.displayOrder, imageUrl: cat.imageUrl },
      create: cat,
    });
  }

  for (const color of SEED_COLORS) {
    await prisma.color.upsert({
      where: { slug: color.slug },
      update: { name: color.name, hexCode: color.hexCode, sortOrder: color.sortOrder },
      create: color,
    });
  }

  for (const size of SEED_SIZES) {
    await prisma.size.upsert({
      where: { code: size.code },
      update: {
        euSize: size.euSize,
        ukSize: size.ukSize,
        usSize: size.usSize,
        footLengthMm: size.footLengthMm,
        sortOrder: size.sortOrder,
      },
      create: size,
    });
  }

  console.info("Menyemai produk, gambar, varian, dan inventaris M1...");
  const dbCategories = await prisma.category.findMany({
    select: { id: true, slug: true },
  });
  const dbColors = await prisma.color.findMany({
    select: { id: true, slug: true },
  });
  const dbSizes = await prisma.size.findMany({
    select: { id: true, code: true },
  });

  const catIdBySlug = new Map(dbCategories.map((c) => [c.slug, c.id]));
  const colIdBySlug = new Map(dbColors.map((c) => [c.slug, c.id]));
  const szIdByCode = new Map(dbSizes.map((s) => [s.code, s.id]));

  for (const item of PREVIEW_CATALOG_PRODUCTS) {
    const categoryId = catIdBySlug.get(item.category.slug);
    if (!categoryId) continue;

    const product = await prisma.product.upsert({
      where: { slug: item.slug },
      update: {
        name: item.name,
        shortDescription: item.shortDescription,
        description: item.description,
        material: item.material,
        construction: item.construction,
        careInstructions: item.careInstructions,
        fitNote: item.fitNote,
        basePriceIdr: item.basePriceIdr,
        compareAtPriceIdr: item.compareAtPriceIdr,
        isNewArrival: item.isNewArrival,
        isFeatured: item.isFeatured,
        isFeaturedBestSeller: item.isFeaturedBestSeller,
        bestSellerRank: item.bestSellerRank,
        isPublished: true,
        isActive: true,
        categoryId,
        seoTitle: item.seoTitle,
        seoDescription: item.seoDescription,
      },
      create: {
        name: item.name,
        slug: item.slug,
        skuPrefix: item.skuPrefix,
        shortDescription: item.shortDescription,
        description: item.description,
        material: item.material,
        construction: item.construction,
        careInstructions: item.careInstructions,
        fitNote: item.fitNote,
        basePriceIdr: item.basePriceIdr,
        compareAtPriceIdr: item.compareAtPriceIdr,
        isNewArrival: item.isNewArrival,
        isFeatured: item.isFeatured,
        isFeaturedBestSeller: item.isFeaturedBestSeller,
        bestSellerRank: item.bestSellerRank,
        publishedAt: item.publishedAt ? new Date(item.publishedAt) : new Date(),
        isPublished: true,
        isActive: true,
        categoryId,
        seoTitle: item.seoTitle,
        seoDescription: item.seoDescription,
      },
    });

    // Replace product images deterministically so re-seeding stays idempotent
    await prisma.productImage.deleteMany({ where: { productId: product.id } });
    for (let i = 0; i < item.images.length; i++) {
      const img = item.images[i]!;
      await prisma.productImage.create({
        data: {
          productId: product.id,
          colorId: img.colorSlug ? (colIdBySlug.get(img.colorSlug) ?? null) : null,
          url: img.url,
          altText: img.altText,
          angle: img.angle ?? null,
          isPrimary: img.isPrimary,
          sortOrder: i,
        },
      });
    }

    for (const v of item.variants) {
      const colorId = colIdBySlug.get(v.colorSlug);
      const sizeId = szIdByCode.get(v.sizeCode);
      if (!colorId || !sizeId) continue;

      const variant = await prisma.productVariant.upsert({
        where: { sku: v.sku },
        update: {
          priceIdr: v.priceIdr,
          discountPriceIdr: v.discountPriceIdr,
          weightGrams: v.weightGrams,
          isActive: true,
        },
        create: {
          productId: product.id,
          colorId,
          sizeId,
          sku: v.sku,
          priceIdr: v.priceIdr,
          discountPriceIdr: v.discountPriceIdr,
          weightGrams: v.weightGrams,
          isActive: true,
        },
      });

      await prisma.inventory.upsert({
        where: { variantId: variant.id },
        update: {},
        create: {
          variantId: variant.id,
          onHandQty: v.availableStock,
          reservedQty: 0,
        },
      });
    }
  }

  console.info("Seed development (RBAC + katalog + inventaris) selesai.");
}

main()
  .catch((error) => {
    console.error("Seed gagal:", error);
    process.exit(1);
  })
  .finally(async () => {
    await getPrisma().$disconnect();
  });
