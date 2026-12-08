
import express from "express";

import {
  createInfluencerCoupon,
  getInfluencerCoupons,
  getAllInfluencerCoupons,
} from "../controllers/influencerCouponController.js";

const router = express.Router();

// Create coupon and assign to influencer
router.post("/", createInfluencerCoupon);

// Get all influencer coupons
router.get("/", getAllInfluencerCoupons);

// Get coupons by influencer ID
router.get("/:influencerId", getInfluencerCoupons);

export default router;
