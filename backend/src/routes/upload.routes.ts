import { Router } from "express";
import * as UploadController from "../controllers/upload.controller.js";

export const uploadRouter = Router();

uploadRouter.post("/image", UploadController.uploadImage);
