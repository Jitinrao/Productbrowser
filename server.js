import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import "dotenv/config";
import productsRouter from "./routes/products.js";
import { connectDb } from "./db.js";

const app = express();
const PORT = process.env.PORT || 3000;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

app.use(cors());
app.use(express.json());

// Serve the bonus UI (static HTML)
app.use(express.static(path.join(__dirname)));

// ── API Routes ────────────────────────────────────────────────────────────────
app.use("/api/products", productsRouter);

// Health check — used by Render to confirm the service is alive
app.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// API root — helpful for first-time visitors hitting /api
app.get("/api", (_req, res) => {
  res.json({
    message: "CodeVector Product Browser API",
    endpoints: {
      products: "GET /api/products?category=Electronics&cursor=<token>&limit=20",
      categories: "GET /api/products/categories",
      health: "GET /health",
    },
  });
});

// 404 handler for unmatched API routes
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Not found" });
});

async function startServer() {
  await connectDb();
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`UI:  http://localhost:${PORT}`);
    console.log(`API: http://localhost:${PORT}/api/products`);
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  startServer().catch((err) => {
    console.error("MongoDB connection failed:", err.message);
    process.exit(1);
  });
}

export default app;
