import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { initStore } from "./models/user.model.js";
import { apiRouter } from "./routes/index.js";

dotenv.config();

const app = express();
const uploadsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../uploads");
app.use(cors());
app.use("/uploads", express.static(uploadsDir));
app.use(express.json({ limit: "8mb" }));

/** Vista/entrada HTTP: monta rutas (C → M). */
app.use(apiRouter);

const port = Number(process.env.PORT ?? 3000);

initStore().finally(() => {
  app.listen(port, "0.0.0.0", () => {
    console.log(`DOVANE API (MVC) en http://0.0.0.0:${port}`);
  });
});
