import {
  createDiscountOnShopify,
  getAvailableDiscountTypes,
} from "../models/createDiscountModel.js";

const allowedTypes = [
  "amount_off_products",
  "buy_x_get_y",
  "amount_off_order",
  "free_shipping",
];

// GET: Fetch discount types
export async function getDiscountTypes(req, res) {
  try {
    const types = await getAvailableDiscountTypes();

    return res.status(200).json({
      success: true,
      total: types.length,
      discountTypes: types,
    });
  } catch (error) {
    console.error("Get Discount Types Error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch discount types",
    });
  }
}

// POST: Create discount
export async function createShopifyDiscount(req, res) {
  try {
    const { discountType, input } = req.body;

    if (!discountType || !allowedTypes.includes(discountType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid discount type",
      });
    }

    if (!input || typeof input !== "object" || Array.isArray(input)) {
      return res.status(400).json({
        success: false,
        message: "Discount input is required",
      });
    }

    const result = await createDiscountOnShopify(discountType, input);

    return res.status(201).json({
      success: true,
      message: "Discount created successfully",
      discount: result,
    });
  } catch (error) {
    console.error("Create Shopify Discount Error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Failed to create discount",
    });
  }
}