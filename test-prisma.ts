import "dotenv/config";
import { getPrisma } from "./src/lib/prisma";

async function main() {
  const prisma = getPrisma();

  try {
    const count = await prisma.category.count();

    console.log("PRISMA BERHASIL TERHUBUNG!");
    console.log("Jumlah kategori:", count);
  } catch (error) {
    console.error("PRISMA GAGAL TERHUBUNG:");
    console.error(error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main();