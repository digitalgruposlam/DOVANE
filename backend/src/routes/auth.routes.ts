import { Router } from "express";
import * as AuthController from "../controllers/auth.controller.js";

export const authRouter = Router();

authRouter.post("/email/start", AuthController.emailStart);
authRouter.post("/email/resend", AuthController.emailResend);
authRouter.post("/email/verify", AuthController.emailVerify);
authRouter.post("/email/login", AuthController.emailLogin);
authRouter.post("/google", AuthController.googleLogin);
authRouter.post("/profile/update", AuthController.profileUpdate);
authRouter.post("/email/change/start", AuthController.emailChangeStart);
authRouter.post("/email/change/confirm", AuthController.emailChangeConfirm);
authRouter.post("/account/clear-data", AuthController.clearData);
authRouter.post("/password/change", AuthController.passwordChange);
authRouter.post("/account/delete/start", AuthController.deleteStart);
authRouter.post("/account/delete/confirm", AuthController.deleteConfirm);
