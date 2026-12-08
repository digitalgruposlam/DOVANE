import { Router } from "express";
import * as AiController from "../controllers/ai.controller.js";

export const aiRouter = Router();

aiRouter.post("/outfit-review", AiController.outfitReview);
aiRouter.post("/garment-scan", AiController.garmentScan);
aiRouter.post("/vane-outfit", AiController.vaneOutfit);
aiRouter.post("/shop-search", AiController.shopSearch);
aiRouter.post("/shop-visual-search", AiController.shopVisualSearch);
