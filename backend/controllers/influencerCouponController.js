
import crypto from "crypto";
import mongoose from "mongoose";

import Influencer from "../models/Influencer.js";
import InfluencerCoupon from "../models/InfluencerCoupon.js";
import { createDiscountService } from "../services/createDiscountService.js";
import InfluencerDiscountAssignment from "../models/InfluencerDiscountAssignment.js";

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

// GET ALL DISCOUNT ASSIGNMENTS
export async function getAllDiscountAssignments(req, res) {
    try {
        const assignments = await InfluencerDiscountAssignment.find()
            .populate("influencerId", "name email contactNumber")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            assignments,
        });

    } catch (error) {
        console.error("Get Discount Assignments Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch discount assignments.",
        });
    }
}


// ASSIGN / UPDATE DISCOUNTS

export async function assignInfluencerDiscounts(req, res) {
        // console.log("GET ALL DISCOUNT ASSIGNMENTS API CALLED");
    try {
        // 1. GET INFLUENCER ID
        const influencerId = String(
            req.params.influencerId || ""
        ).trim();

        const { discounts } = req.body;

        console.log("Received Influencer ID:", influencerId);
        console.log("Received Discounts:", discounts);

        // 2. VALIDATE INFLUENCER ID
        if (!/^[0-9a-fA-F]{24}$/.test(influencerId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid influencer ID.",
                receivedId: influencerId,
            });
        }

        // 3. VALIDATE DISCOUNTS
        if (!Array.isArray(discounts)) {
            return res.status(400).json({
                success: false,
                message: "Discounts must be an array.",
            });
        }

        // 4. CHECK INFLUENCER EXISTS
        const influencer = await Influencer.findById(influencerId);

        if (!influencer) {
            return res.status(404).json({
                success: false,
                message: "Influencer not found.",
            });
        }

        // 5. CHECK INFLUENCER STATUS
        if (influencer.status !== "Active") {
            return res.status(400).json({
                success: false,
                message: "Cannot assign discounts to an inactive influencer.",
            });
        }

        // 6. VALIDATE AND NORMALIZE DISCOUNTS
        const selectedDiscounts = discounts.map((discount) => ({
            shopifyDiscountId: String(
                discount?.id || ""
            ).trim(),

            discountCode: String(
                discount?.code || ""
            ).trim().toUpperCase(),
        }));

        // 7. CHECK REQUIRED FIELDS
        const invalidDiscount = selectedDiscounts.some(
            (item) =>
                !item.shopifyDiscountId ||
                !item.discountCode
        );

        if (invalidDiscount) {
            return res.status(400).json({
                success: false,
                message: "Every discount must have an ID and discount code.",
            });
        }

        // 8. REMOVE DUPLICATE DISCOUNT IDs
        const uniqueDiscounts = [
            ...new Map(
                selectedDiscounts.map((item) => [
                    item.shopifyDiscountId,
                    item,
                ])
            ).values(),
        ];

        const selectedIds = uniqueDiscounts.map(
            (item) => item.shopifyDiscountId
        );

        // 9. CHECK DISCOUNTS ASSIGNED TO OTHER INFLUENCERS
        if (selectedIds.length > 0) {
            const conflicts = await InfluencerDiscountAssignment.find({
                shopifyDiscountId: { $in: selectedIds },
                influencerId: { $ne: influencerId },
            }).populate("influencerId", "name email");

            if (conflicts.length > 0) {
                return res.status(409).json({
                    success: false,
                    message: "Some discounts are already assigned to another influencer.",

                    conflicts: conflicts.map((item) => ({
                        discountCode: item.discountCode,
                        influencerName:
                            item.influencerId?.name || "Another influencer",
                    })),
                });
            }
        }

        // 10. REMOVE UNCHECKED DISCOUNTS
        await InfluencerDiscountAssignment.deleteMany({
            influencerId,
            shopifyDiscountId: {
                $nin: selectedIds,
            },
        });

        // 11. ADD OR UPDATE SELECTED DISCOUNTS
        if (uniqueDiscounts.length > 0) {
            const bulkOperations = uniqueDiscounts.map((discount) => ({
                updateOne: {
                    filter: {
                        shopifyDiscountId: discount.shopifyDiscountId,
                    },
                    update: {
                        $set: {
                            influencerId,
                            discountCode: discount.discountCode,
                        },
                    },
                    upsert: true,
                },
            }));

            await InfluencerDiscountAssignment.bulkWrite(
                bulkOperations
            );
        }

        // 12. GET UPDATED ASSIGNMENTS
        const assignments =
            await InfluencerDiscountAssignment.find({
                influencerId,
            }).populate("influencerId", "name email");

        // 13. SUCCESS RESPONSE
        return res.status(200).json({
            success: true,
            message: "Influencer discounts updated successfully.",
            total: assignments.length,
            assignments,
        });

    } catch (error) {
        console.error(
            "Assign Influencer Discounts Error:",
            error
        );

        // DUPLICATE KEY ERROR
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "This Shopify discount is already assigned to another influencer.",
            });
        }

        return res.status(500).json({
            success: false,
            message: error.message || "Failed to assign discounts.",
        });
    }
}

