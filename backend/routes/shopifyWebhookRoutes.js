
import express from "express";

import {
    verifyShopifyWebhook,
    handleOrderCreated,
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

export default router;
