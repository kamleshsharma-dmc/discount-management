
import crypto from "crypto";
import mongoose from "mongoose";

import Influencer from "../models/Influencer.js";
import InfluencerCoupon from "../models/InfluencerCoupon.js";
import {
  addDiscountRedeemCodesService,
  createDiscountService,
  getDiscountRedeemCodeBulkCreationService,
} from "../services/createDiscountService.js";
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

function firstLetters(value, length) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z]/g, "")
    .toUpperCase()
    .slice(0, length);
}

function normalizeCodePrefix(value) {
  return String(value || "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase();
}

function generateCampaignCouponCode(codePrefix, influencerName, discountValue) {
  const prefix = normalizeCodePrefix(codePrefix) || "INFL";
  const influencerPart = firstLetters(influencerName, 3) || "INF";
  const discountPart = String(Number(discountValue))
    .replace(".", "P")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase();

  return `${prefix}${influencerPart}${discountPart}`;
}

async function createCouponForInfluencer({
  influencer,
  campaignName = "",
  codePrefix = "",
  discountType,
  discountValue,
  discountInput,
}) {
  let couponCode;
  const influencerName = influencer.name || influencer.fullName || "";
  if (campaignName) {
    couponCode = generateCampaignCouponCode(
      codePrefix,
      influencerName,
      discountValue
    );
    if (await InfluencerCoupon.exists({ couponCode })) {
      throw new Error(
        `Coupon code ${couponCode} already exists. Change the prefix or discount value.`
      );
    }
  } else {
    let attempts = 0;
    do {
      couponCode = generateCouponCode(influencer.name);
      attempts += 1;
      if (attempts > 5) {
        throw new Error("Unable to generate a unique coupon code.");
      }
    } while (await InfluencerCoupon.exists({ couponCode }));
  }

  const shopifyInput = {
    ...discountInput,
    title: campaignName
      ? `${campaignName} - ${influencerName}`
      : `${influencerName} - ${couponCode}`,
    code: couponCode,
  };

  const shopifyDiscount = await createDiscountService(
    discountType,
    shopifyInput
  );

  return InfluencerCoupon.create({
    influencerId: influencer._id,
    couponCode,
    campaignName,
    discountType,
    discountValue,
    shopifyDiscountId: shopifyDiscount.id,
    status: "Active",
  });
}

// Create and assign coupon to influencer
export async function createInfluencerCoupon(req, res) {
  try {
    const {
      influencerId,
      codePrefix,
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

    const coupon = await createCouponForInfluencer({
      influencer,
      campaignName: String(req.body.campaignName || "").trim(),
      codePrefix,
      discountType,
      discountValue,
      discountInput,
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


export async function createInfluencerCampaignCoupons(req, res) {
  try {
    const {
      influencerIds,
      campaignName,
      codePrefix,
      discountValue,
      discountMethod = "percentage",
      startsAt,
      endsAt,
      appliesTo = "all",
      collectionIds = [],
      productIds = [],
      purchaseType = "one_time",
      eligibility = "all",
      customerSegmentIds = [],
      customerIds = [],
      minimumRequirement = "none",
      minimumRequirementValue,
      usageLimit,
      limitTotalUses = false,
      appliesOncePerCustomer = false,
      fixedAmountPerItem = false,
      combinesWith = {},
      tags = [],
    } = req.body;

    const normalizedCampaignName = String(campaignName || "").trim();
    const normalizedCodePrefix = normalizeCodePrefix(codePrefix);
    const value = Number(discountValue);
    const uniqueInfluencerIds = Array.isArray(influencerIds)
      ? [...new Set(influencerIds.map((id) => String(id).trim().toLowerCase()))]
      : [];

    if (!normalizedCampaignName || normalizedCampaignName.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Campaign name is required and must be 100 characters or fewer.",
      });
    }

    if (!normalizedCodePrefix || normalizedCodePrefix.length > 20) {
      return res.status(400).json({
        success: false,
        message: "Coupon code prefix is required and must be 20 characters or fewer.",
      });
    }

    if (uniqueInfluencerIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Select at least one active influencer.",
      });
    }

    if (uniqueInfluencerIds.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
      return res.status(400).json({
        success: false,
        message: "One or more influencer IDs are invalid.",
      });
    }

    if (
      !Number.isFinite(value) ||
      value <= 0 ||
      (discountMethod === "percentage" && value > 100) ||
      !["percentage", "fixed"].includes(discountMethod)
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid discount value and type.",
      });
    }

    const startDate = new Date(startsAt);
    const endDate = endsAt ? new Date(endsAt) : null;
    if (
      !startsAt ||
      Number.isNaN(startDate.getTime()) ||
      (endsAt && (
        !endDate ||
        Number.isNaN(endDate.getTime()) ||
        endDate <= startDate
      ))
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter valid discount start and end dates.",
      });
    }

    const influencers = await Influencer.find({
      _id: { $in: uniqueInfluencerIds },
    });

    if (influencers.length !== uniqueInfluencerIds.length) {
      return res.status(404).json({
        success: false,
        message: "One or more selected influencers could not be found.",
      });
    }

    const influencerById = new Map(
      influencers.map((influencer) => [
        String(influencer._id).toLowerCase(),
        influencer,
      ])
    );
    const orderedInfluencers = uniqueInfluencerIds.map((id) =>
      influencerById.get(id)
    );
    const inactiveInfluencers = orderedInfluencers.filter(
      (influencer) => influencer.status !== "Active"
    );

    if (inactiveInfluencers.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Only active influencers can receive campaign coupons.",
        inactiveInfluencers: inactiveInfluencers.map((item) => item.name),
      });
    }

    const generatedCodes = orderedInfluencers.map((influencer) =>
      generateCampaignCouponCode(
        normalizedCodePrefix,
        influencer.name || influencer.fullName || "",
        value
      )
    );
    if (new Set(generatedCodes).size !== generatedCodes.length) {
      return res.status(409).json({
        success: false,
        message: "Selected influencers produce duplicate coupon codes. Their first three name letters must be different.",
      });
    }

    const existingCodes = await InfluencerCoupon.find({
      couponCode: { $in: generatedCodes },
    })
      .select("couponCode")
      .lean();
    if (existingCodes.length > 0) {
      return res.status(409).json({
        success: false,
        message: `Coupon code ${existingCodes[0].couponCode} already exists. Change the prefix or discount value.`,
      });
    }

    if (generatedCodes.length > 251) {
      return res.status(400).json({
        success: false,
        message: "A Shopify discount rule can contain at most 251 influencer codes in one request.",
      });
    }

    const normalizeIds = (ids) =>
      Array.isArray(ids) &&
      ids.every((id) => typeof id === "string" && id.trim())
        ? [...new Set(ids.map((id) => id.trim()))]
        : null;
    const selectedCollectionIds = normalizeIds(collectionIds);
    const selectedProductIds = normalizeIds(productIds);
    const selectedSegmentIds = normalizeIds(customerSegmentIds);
    const selectedCustomerIds = normalizeIds(customerIds);
    const selectedCustomerGids = selectedCustomerIds?.map((id) => {
      if (/^gid:\/\/shopify\/Customer\/\d+$/.test(id)) return id;
      if (/^\d+$/.test(id)) return `gid://shopify/Customer/${id}`;
      return null;
    });

    if (
      !["all", "collections", "products"].includes(appliesTo) ||
      selectedCollectionIds === null ||
      selectedProductIds === null ||
      (appliesTo === "collections" && selectedCollectionIds.length === 0) ||
      (appliesTo === "products" && selectedProductIds.length === 0)
    ) {
      return res.status(400).json({
        success: false,
        message: "Choose valid products or collections for this discount.",
      });
    }

    if (
      !["one_time", "subscription", "both"].includes(purchaseType) ||
      !["all", "segments", "customers"].includes(eligibility) ||
      selectedSegmentIds === null ||
      selectedCustomerIds === null ||
      (eligibility === "segments" && selectedSegmentIds.length === 0) ||
      (eligibility === "customers" &&
        (selectedCustomerIds.length === 0 ||
          selectedCustomerGids.some((id) => !id)))
    ) {
      return res.status(400).json({
        success: false,
        message: "Choose valid purchase and customer eligibility options.",
      });
    }

    if (
      !["none", "amount", "quantity"].includes(minimumRequirement) ||
      (minimumRequirement === "amount" &&
        (!Number.isFinite(Number(minimumRequirementValue)) ||
          Number(minimumRequirementValue) <= 0)) ||
      (minimumRequirement === "quantity" &&
        (!Number.isSafeInteger(Number(minimumRequirementValue)) ||
          Number(minimumRequirementValue) < 1))
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid minimum purchase requirement.",
      });
    }

    const normalizedUsageLimit =
      !limitTotalUses ||
      usageLimit === null ||
      usageLimit === undefined ||
      usageLimit === ""
        ? null
        : Number(usageLimit);

    if (
      normalizedUsageLimit !== null &&
      (!Number.isInteger(normalizedUsageLimit) ||
        normalizedUsageLimit < 1 ||
        normalizedUsageLimit > 2147483647)
    ) {
      return res.status(400).json({
        success: false,
        message: "Usage limit must be a positive whole number.",
      });
    }

    if (
      typeof limitTotalUses !== "boolean" ||
      typeof appliesOncePerCustomer !== "boolean" ||
      typeof fixedAmountPerItem !== "boolean" ||
      typeof combinesWith?.productDiscounts !== "boolean" ||
      typeof combinesWith?.orderDiscounts !== "boolean" ||
      typeof combinesWith?.shippingDiscounts !== "boolean" ||
      !Array.isArray(tags) ||
      tags.length > 250 ||
      tags.some(
        (tag) =>
          typeof tag !== "string" ||
          !tag.trim() ||
          tag.trim().length > 255
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Review usage options, discount combinations and tags.",
      });
    }

    const customerGetsItems =
      appliesTo === "collections"
        ? { collections: { add: selectedCollectionIds } }
        : appliesTo === "products"
          ? { products: { productsToAdd: selectedProductIds } }
          : { all: true };

    const discountContext =
      eligibility === "segments"
        ? { customerSegments: { add: selectedSegmentIds } }
        : eligibility === "customers"
          ? { customers: { add: selectedCustomerGids } }
          : { all: "ALL" };

    const minimumRequirementInput =
      minimumRequirement === "amount"
        ? {
            subtotal: {
              greaterThanOrEqualToSubtotal: String(minimumRequirementValue),
            },
          }
        : minimumRequirement === "quantity"
          ? {
              quantity: {
                greaterThanOrEqualToQuantity: Number(minimumRequirementValue),
              },
            }
          : null;

    const discountInput = {
      startsAt: startDate.toISOString(),
      endsAt: endDate ? endDate.toISOString() : null,
      ...(normalizedUsageLimit !== null && {
        usageLimit: normalizedUsageLimit,
      }),
      appliesOncePerCustomer,
      context: discountContext,
      ...(minimumRequirementInput && {
        minimumRequirement: minimumRequirementInput,
      }),
      tags: [...new Set(tags.map((tag) => tag.trim()))],
      customerGets: {
        value:
          discountMethod === "percentage"
            ? { percentage: value / 100 }
            : {
                discountAmount: {
                  amount: String(value),
                  appliesOnEachItem: fixedAmountPerItem,
                },
              },
        items: customerGetsItems,
        appliesOnOneTimePurchase: purchaseType !== "subscription",
        appliesOnSubscription: purchaseType !== "one_time",
      },
      combinesWith: {
        productDiscounts: combinesWith.productDiscounts,
        orderDiscounts: combinesWith.orderDiscounts,
        shippingDiscounts: combinesWith.shippingDiscounts,
      },
    };

    const results = [];
    let shopifyDiscount;

    try {
      shopifyDiscount = await createDiscountService("amount_off_products", {
        ...discountInput,
        title: normalizedCampaignName,
        code: generatedCodes[0],
      });

      const firstInfluencer = orderedInfluencers[0];
      const firstCoupon = await InfluencerCoupon.create({
        influencerId: firstInfluencer._id,
        couponCode: generatedCodes[0],
        campaignName: normalizedCampaignName,
        discountType: "amount_off_products",
        discountValue: value,
        shopifyDiscountId: shopifyDiscount.id,
        status: "Active",
      });
      results.push({
        influencerId: String(firstInfluencer._id),
        influencerName: firstInfluencer.name || firstInfluencer.fullName,
        success: true,
        coupon: firstCoupon,
      });
    } catch (error) {
      console.error("Create campaign discount rule error:", error);
      return res.status(502).json({
        success: false,
        message: shopifyDiscount
          ? `Shopify discount ${shopifyDiscount.id} was created, but its first coupon could not be saved: ${error.message}`
          : error.message || "Unable to create the Shopify discount rule.",
        createdCoupons: [],
        failures: orderedInfluencers.map((influencer) => ({
          influencerId: String(influencer._id),
          influencerName: influencer.name || influencer.fullName,
          message: error.message || "Unable to create the Shopify discount rule.",
        })),
      });
    }

    const failures = [];
    if (generatedCodes.length > 1) {
      let bulkCreationId = "";
      let codeResults;
      try {
        const bulkCreation = await addDiscountRedeemCodesService(
          shopifyDiscount.id,
          generatedCodes.slice(1)
        );
        bulkCreationId = bulkCreation.id;

        let completedCreation;
        for (let attempt = 0; attempt < 30; attempt += 1) {
          completedCreation =
            await getDiscountRedeemCodeBulkCreationService(bulkCreationId);
          if (completedCreation.done) break;
          await new Promise((resolve) => setTimeout(resolve, 1000));
        }

        if (!completedCreation?.done) {
          throw new Error(
            `Shopify has not finished adding the additional codes. Bulk operation: ${bulkCreationId}.`
          );
        }

        codeResults = new Map(
          (completedCreation.codes?.nodes || []).map((item) => [
            String(item.code || "").toUpperCase(),
            item,
          ])
        );
      } catch (error) {
        console.error(
          `Add campaign codes to Shopify discount ${shopifyDiscount.id}:`,
          error
        );
        for (let index = 1; index < generatedCodes.length; index += 1) {
          const influencer = orderedInfluencers[index];
          failures.push({
            influencerId: String(influencer._id),
            influencerName: influencer.name || influencer.fullName,
            message: bulkCreationId
              ? `${error.message} Bulk operation: ${bulkCreationId}.`
              : error.message || "Shopify could not add this code.",
          });
        }
      }

      if (codeResults) {
        for (let index = 1; index < generatedCodes.length; index += 1) {
          const influencer = orderedInfluencers[index];
          const code = generatedCodes[index];
          const codeResult = codeResults.get(code);
          if (!codeResult?.discountRedeemCode || codeResult.errors?.length) {
            failures.push({
              influencerId: String(influencer._id),
              influencerName: influencer.name || influencer.fullName,
              message:
                codeResult?.errors?.map((item) => item.message).join(", ") ||
                "Shopify did not confirm that this code was added.",
            });
            continue;
          }

          try {
            const coupon = await InfluencerCoupon.create({
              influencerId: influencer._id,
              couponCode: code,
              campaignName: normalizedCampaignName,
              discountType: "amount_off_products",
              discountValue: value,
              shopifyDiscountId: shopifyDiscount.id,
              status: "Active",
            });
            results.push({
              influencerId: String(influencer._id),
              influencerName: influencer.name || influencer.fullName,
              success: true,
              coupon,
            });
          } catch (error) {
            console.error(
              `Save campaign coupon ${code} for influencer ${influencer._id}:`,
              error
            );
            failures.push({
              influencerId: String(influencer._id),
              influencerName: influencer.name || influencer.fullName,
              message: `Shopify added ${code}, but its coupon record could not be saved: ${error.message}`,
            });
          }
        }
      }
    }

    const createdCoupons = results.map((result) => ({
      ...result.coupon.toObject(),
      influencerName: result.influencerName,
    }));

    return res.status(200).json({
      success: failures.length === 0,
      message: failures.length
        ? `${createdCoupons.length} coupon(s) were added to one Shopify discount rule; ${failures.length} code(s) need attention.`
        : `${createdCoupons.length} unique coupon(s) were added to one Shopify discount rule.`,
      totalSelected: orderedInfluencers.length,
      shopifyDiscountId: shopifyDiscount.id,
      createdCoupons,
      failures,
    });
  } catch (error) {
    console.error("Create influencer campaign coupons error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to create campaign coupons.",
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

