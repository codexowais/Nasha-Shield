import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT || 3000);
  const isProductionBundle = (process.argv[1] || "").endsWith("server.cjs");

  app.use(express.json());

  // No mock API routes — all API calls go directly to the FastAPI backend
  // on port 8000 via the frontend's fetch() calls in src/lib/api.ts

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production" && !isProductionBundle) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
