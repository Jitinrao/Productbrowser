import { Router } from "express";
import { connectToDatabase } from "../db.js";

const router = Router();
const PAGE_SIZE = 20;

function encodeCursor(createdAt, id) {
  return Buffer.from(JSON.stringify({ created_at: createdAt.toISOString(), id })).toString("base64url");
}

function decodeCursor(cursor) {
  if (!cursor) return null;

  try {
    const parsed = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
    return {
      createdAt: new Date(parsed.created_at),
      id: parsed.id,
    };
  } catch {
    return null;
  }
}

router.get("/", async (req, res) => {
  try {
    const { category, cursor, limit: limitParam } = req.query;
    const limit = Math.min(Math.max(parseInt(limitParam) || PAGE_SIZE, 1), 100);

    const db = await connectToDatabase();
    const products = db.collection("products");

    const cursorData = decodeCursor(cursor);
    if (cursor && !cursorData) {
      return res.status(400).json({ error: "Invalid cursor" });
    }

    const query = {};
    if (category) {
      query.category = category;
    }

    if (cursorData) {
      const cursorDate = cursorData.createdAt;
      const cursorId = cursorData.id;

      query.$or = [
        { createdAt: { $lt: cursorDate } },
        { createdAt: cursorDate, id: { $lt: cursorId } },
      ];
    }

    const docs = await products
      .find(query)
      .sort({ createdAt: -1, id: -1 })
      .limit(limit + 1)
      .project({ _id: 0, id: 1, name: 1, category: 1, price: 1, createdAt: 1, updatedAt: 1 })
      .toArray();

    const hasNextPage = docs.length > limit;
    const pageItems = hasNextPage ? docs.slice(0, limit) : docs;

    const data = pageItems.map((doc) => ({
      id: doc.id,
      name: doc.name,
      category: doc.category,
      price: doc.price,
      created_at: doc.createdAt.toISOString(),
      updated_at: doc.updatedAt.toISOString(),
    }));

    let nextCursor = null;
    if (hasNextPage && pageItems.length) {
      const lastDoc = pageItems[pageItems.length - 1];
      nextCursor = encodeCursor(lastDoc.createdAt, lastDoc.id);
    }

    res.json({
      data,
      pagination: {
        limit,
        has_next_page: hasNextPage,
        next_cursor: nextCursor,
      },
    });
  } catch (error) {
    console.error("GET /api/products error:", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/categories", async (_req, res) => {
  try {
    const db = await connectToDatabase();
    const categories = await db.collection("products").distinct("category");
    res.json({ data: categories.sort() });
  } catch (error) {
    console.error("GET /api/products/categories error:", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
