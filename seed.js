import "dotenv/config";
import { connectToDatabase, closeDatabase } from "./db.js";

const CATEGORIES = [
  "Electronics",
  "Clothing",
  "Books",
  "Home & Garden",
  "Sports",
  "Toys",
  "Beauty",
  "Automotive",
  "Food & Grocery",
  "Office Supplies",
];

const TOTAL = 2_000_000;
const BATCH_SIZE = 10_000;

function randomBetween(min, max) {
  return Math.random() * (max - min) + min;
}

function randomCategory() {
  return CATEGORIES[Math.floor(Math.random() * CATEGORIES.length)];
}

function randomProductName(index) {
  const adjectives = ["Premium", "Classic", "Ultra", "Smart", "Deluxe", "Eco", "Pro", "Mini", "Max", "Lite"];
  const nouns = ["Widget", "Gadget", "Tool", "Device", "Kit", "Pack", "Set", "Module", "Unit", "Item"];
  const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
  const noun = nouns[Math.floor(Math.random() * nouns.length)];
  return `${adj} ${noun} #${index}`;
}

async function seed() {
  const db = await connectToDatabase();
  const products = db.collection("products");

  console.log("Connected to MongoDB.");

  await products.deleteMany({});
  console.log("Collection cleared.");

  const now = Date.now();
  const TWO_YEARS_MS = 2 * 365 * 24 * 60 * 60 * 1000;
  const startTime = Date.now();

  let inserted = 0;

  for (let batch = 0; batch < TOTAL / BATCH_SIZE; batch++) {
    const documents = [];

    for (let i = 0; i < BATCH_SIZE; i++) {
      const globalIndex = batch * BATCH_SIZE + i + 1;
      const name = randomProductName(globalIndex);
      const category = randomCategory();
      const price = Number(randomBetween(1, 10000).toFixed(2));
      const createdAt = new Date(now - Math.random() * TWO_YEARS_MS);
      const updatedAt = new Date(createdAt.getTime() + Math.random() * 7 * 24 * 60 * 60 * 1000);

      documents.push({
        id: `prod-${globalIndex.toString().padStart(6, "0")}`,
        name,
        category,
        price,
        createdAt,
        updatedAt,
      });
    }

    await products.insertMany(documents, { ordered: false });
    inserted += documents.length;

    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    process.stdout.write(`\rInserted ${inserted.toLocaleString()} / ${TOTAL.toLocaleString()} rows (${elapsed}s elapsed)`);
  }

  console.log(`\n✅ Seed complete. ${TOTAL.toLocaleString()} products inserted.`);
  await closeDatabase();
}

seed().catch((err) => {
  console.error("\n❌ Seed failed:", err.message);
  process.exit(1);
});
