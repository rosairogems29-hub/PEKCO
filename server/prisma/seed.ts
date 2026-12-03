import "dotenv/config";
import path from "path";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { PrismaClient } from "@prisma/client";

dotenv.config({ path: path.resolve(__dirname, "../../.env") });
const prisma = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL?.toLowerCase();
  const pw = process.env.ADMIN_PASSWORD;
  if (!email || !pw || pw.length < 12) throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD (12+ chars) in .env before seeding.");
  await prisma.user.upsert({
    where: { email },
    update: { role: "ADMIN" },
    create: { email, name: process.env.ADMIN_NAME || "PEKOOC Admin", role: "ADMIN", passwordHash: await bcrypt.hash(pw, 12) },
  });

  // Category STRUCTURE only (Shopping and Gifts). Rename/extend via the admin dashboard.
  const cats: [string, "SHOPPING" | "GIFTS"][] = [
    ["Home & Living", "SHOPPING"], ["Fashion & Accessories", "SHOPPING"], ["Electronics", "SHOPPING"], ["Beauty & Wellness", "SHOPPING"],
    ["Birthday Gifts", "GIFTS"], ["Anniversary Gifts", "GIFTS"], ["Corporate Gifts", "GIFTS"], ["Gift Boxes", "GIFTS"],
  ];
  for (const [name, kind] of cats) {
    const slug = `${kind.toLowerCase()}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-$/, "")}`;
    await prisma.category.upsert({ where: { slug }, update: {}, create: { name, kind, slug } });
  }

  // PLACEHOLDER wrapping options with price 0 - set real names/prices in Admin > Catalog.
  for (const name of ["Classic wrap", "Premium wrap", "Eco wrap"]) {
    await prisma.giftWrapping.upsert({ where: { name }, update: {}, create: { name, description: "Placeholder option - edit in admin", priceCents: 0 } });
  }

  if (process.env.SEED_DEMO === "true") {
    if (process.env.NODE_ENV === "production") throw new Error("Refusing to seed DEMO data with NODE_ENV=production.");
    const seller = await prisma.user.upsert({
      where: { email: "demo-seller@pekooc.invalid" },
      update: {},
      create: { email: "demo-seller@pekooc.invalid", name: "Demo Seller", role: "SELLER", passwordHash: await bcrypt.hash(crypto.randomBytes(24).toString("hex"), 12), seller: { create: { storeName: "[DEMO] Sample Store", status: "APPROVED" } } },
      include: { seller: true },
    });
    const sp = seller.seller ?? (await prisma.sellerProfile.findUniqueOrThrow({ where: { userId: seller.id } }));
    const all = await prisma.category.findMany();
    for (let i = 1; i <= 8; i++) {
      const cat = all[(i - 1) % all.length];
      const slug = `demo-item-${i}`;
      await prisma.product.upsert({
        where: { slug }, update: {},
        create: { slug, sellerId: sp.id, categoryId: cat.id, title: `[DEMO] Sample item ${i}`, description: "Demo placeholder product. Not a real item; price and stock are fake test values.", priceCents: 1000 * i, stock: 20, tags: ["demo", cat.kind === "GIFTS" ? "gift" : "shopping"], status: "ACTIVE", isDemo: true },
      });
    }
    console.log("Seeded DEMO products (isDemo=true). Delete them before launch.");
  }
  console.log("Seed complete. Admin:", email);
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
