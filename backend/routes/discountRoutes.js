import { Router } from "express";
import {
  listDiscounts,
  bulkDeactivateDiscounts,
  getActivityLog,
  deleteActivityLog,
} from "../controllers/discountController.js";

const router = Router();

router.get("/discounts", listDiscounts);
router.post("/discounts/bulk-deactivate", bulkDeactivateDiscounts);
router.get("/activity-log", getActivityLog);
router.delete("/activity-log", deleteActivityLog);

export default router;