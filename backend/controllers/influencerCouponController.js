
import crypto from "crypto";
import mongoose from "mongoose";

import Influencer from "../models/Influencer.js";
import InfluencerCoupon from "../models/InfluencerCoupon.js";
import { createDiscountService } from "../services/createDiscountService.js";

// Supported Shopify discount types
const ALLOWED_DISCOUNT_TYPES = [
  "amount_off_products",
  "amount_off_order",
  "buy_x_get_y",
  "free_shipping",
];

// Generate unique coupon code
function generateCouponCode(influencerName) {
  const prefix = influencerName
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase()
    .slice(0, 8) || "INFLUENCER";

  const randomCode = crypto
    .randomBytes(4)
    .toString("hex")
    .toUpperCase();

  return `${prefix}${randomCode}`;
}

// Create and assign coupon to influencer
export async function createInfluencerCoupon(req, res) {
  try {
    const {
      influencerId,
      discountType,
      discountValue,
      discountInput,
    } = req.body;

    // Validate required fields
    if (
      !influencerId ||
      !discountType ||
      discountValue === undefined ||
      !discountInput
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Influencer ID, discount type, discount value and discount input are required.",
      });
    }

    // Validate influencer ID
    if (!mongoose.Types.ObjectId.isValid(influencerId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid influencer ID.",
      });
    }

    // Validate discount type
    if (!ALLOWED_DISCOUNT_TYPES.includes(discountType)) {
      return res.status(400).json({
        success: false,
        message: "Unsupported discount type.",
      });
    }

    // Validate discount value
    if (
      typeof discountValue !== "number" ||
      !Number.isFinite(discountValue) ||
      discountValue <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Discount value must be a valid positive number.",
      });
    }

    if (
      typeof discountInput !== "object" ||
      Array.isArray(discountInput)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid discount input.",
      });
    }

    // Find influencer
    const influencer = await Influencer.findById(influencerId);

    if (!influencer) {
      return res.status(404).json({
        success: false,
        message: "Influencer not found.",
      });
    }

    if (influencer.status !== "Active") {
      return res.status(400).json({
        success: false,
        message: "Cannot assign coupon to an inactive influencer.",
      });
    }

    // Generate unique coupon code
    let couponCode;
    let attempts = 0;

    do {
      couponCode = generateCouponCode(influencer.name);
      attempts++;

      if (attempts > 5) {
        throw new Error("Unable to generate a unique coupon code.");
      }
    } while (
      await InfluencerCoupon.exists({ couponCode })
    );

    // Prepare Shopify discount input
    const shopifyInput = {
      ...discountInput,
      title: `${influencer.name} - ${couponCode}`,
      code: couponCode,
    };

    // Create discount on Shopify first
    const shopifyDiscount = await createDiscountService(
      discountType,
      shopifyInput
    );

    // Save coupon in MongoDB after Shopify succeeds
    const coupon = await InfluencerCoupon.create({
      influencerId: influencer._id,
      couponCode,
      discountType,
      discountValue,
      shopifyDiscountId: shopifyDiscount.id,
      status: "Active",
    });

    return res.status(201).json({
      success: true,
      message: "Influencer coupon created and assigned successfully.",
      coupon,
    });

  } catch (error) {
    console.error("Create Influencer Coupon Error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Failed to create influencer coupon.",
    });
  }
}

// Get all coupons assigned to one influencer
export async function getInfluencerCoupons(req, res) {
  try {
    const { influencerId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(influencerId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid influencer ID.",
      });
    }

    const influencer = await Influencer.findById(influencerId);

    if (!influencer) {
      return res.status(404).json({
        success: false,
        message: "Influencer not found.",
      });
    }

    const coupons = await InfluencerCoupon.find({
      influencerId,
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      influencer: {
        id: influencer._id,
        name: influencer.name,
        email: influencer.email,
      },
      total: coupons.length,
      coupons,
    });

  } catch (error) {
    console.error("Get Influencer Coupons Error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch influencer coupons.",
    });
  }
}

// Get all influencer coupons
export async function getAllInfluencerCoupons(req, res) {
  try {
    const coupons = await InfluencerCoupon.find()
      .populate("influencerId", "name email contactNumber")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      total: coupons.length,
      coupons,
    });

  } catch (error) {
    console.error("Get All Influencer Coupons Error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch coupons.",
    });
  }
}
