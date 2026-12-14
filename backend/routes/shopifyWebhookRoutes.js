import express from "express";

import {
    verifyShopifyWebhook,
    handleOrderCreated,
    handleDiscountDeleted,
} from "../controllers/shopifyWebhookController.js";

const router = express.Router();

// Shopify sends the original raw JSON body.
// HMAC verification must happen before JSON parsing.
router.post(
    "/orders/create",
    express.raw({ type: "application/json" }),
    verifyShopifyWebhook,
    handleOrderCreated
);

router.post(
    "/discounts/delete",
    express.raw({ type: "application/json" }),
    verifyShopifyWebhook,
    handleDiscountDeleted
);

router.post(
    "/discount_codes/delete",
    express.raw({ type: "application/json" }),
    verifyShopifyWebhook,
    handleDiscountDeleted
);

export default router;