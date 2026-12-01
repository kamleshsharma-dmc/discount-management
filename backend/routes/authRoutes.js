import { Router } from "express";
import {
  getAdminSession,
  loginAdmin,
  logoutAdmin,
  requireAdminSession,
} from "../middleware/adminAuth.js";

const router = Router();

router.post("/login", loginAdmin);
router.get("/session", requireAdminSession, getAdminSession);
router.post("/logout", logoutAdmin);

export default router;
