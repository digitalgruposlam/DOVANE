import { Router } from "express";
import { authRouter } from "./auth.routes.js";
import { aiRouter } from "./ai.routes.js";
import { dataRouter } from "./data.routes.js";
import { profileRouter } from "./profile.routes.js";
import { uploadRouter } from "./upload.routes.js";

export const apiRouter = Router();

apiRouter.get("/health", (_req, res) => {
  res.json({ ok: true, architecture: "MVC" });
});

apiRouter.use("/auth", authRouter);
apiRouter.use("/ai", aiRouter);
apiRouter.use("/data", dataRouter);
apiRouter.use("/profile", profileRouter);
apiRouter.use("/upload", uploadRouter);
