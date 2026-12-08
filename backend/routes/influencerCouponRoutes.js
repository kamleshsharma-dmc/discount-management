
import express from "express";

import {
  createInfluencerCoupon,
  getInfluencerCoupons,
  getAllInfluencerCoupons,
  getAllDiscountAssignments,
  assignInfluencerDiscounts,
} from "../controllers/influencerCouponController.js";

const router = express.Router();

// 1. Static routes first
router.get("/assignments", getAllDiscountAssignments);

// 2. Assign / update discounts
router.put(
  "/influencer/:influencerId/assign",
  assignInfluencerDiscounts
);

// 3. Create influencer coupon
router.post("/", createInfluencerCoupon);

// 4. Get all influencer coupons
router.get("/", getAllInfluencerCoupons);

// 5. Dynamic route always last
router.get("/:influencerId", getInfluencerCoupons);

export default router;
