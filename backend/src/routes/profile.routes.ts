import { Router } from "express";
import * as ProfileController from "../controllers/profile.controller.js";

export const profileRouter = Router();

profileRouter.post("/get", ProfileController.getProfile);
profileRouter.post("/save", ProfileController.saveProfile);
