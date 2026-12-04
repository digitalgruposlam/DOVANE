import { Router } from "express";
import * as DataController from "../controllers/data.controller.js";

export const dataRouter = Router();

dataRouter.post("/pull", DataController.pull);
dataRouter.post("/push", DataController.push);
