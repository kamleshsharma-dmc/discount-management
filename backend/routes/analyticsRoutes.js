
import express from "express";
import {
  getDiscountOrders,
   getDiscountAnalytics,
} from "../controllers/analyticsController.js";

const router = express.Router();

router.get("/orders", getDiscountOrders);
router.get("/discounts", getDiscountAnalytics);

export default router;
