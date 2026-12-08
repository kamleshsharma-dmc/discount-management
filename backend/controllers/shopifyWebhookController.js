
import crypto from "crypto";

import InfluencerDiscountAssignment from "../models/InfluencerDiscountAssignment.js";
import InfluencerOrder from "../models/InfluencerOrder.js";

// Verify Shopify webhook HMAC signature
export function verifyShopifyWebhook(req, res, next) {
    try {
        const secret = process.env.SHOPIFY_API_SECRET;

        if (!secret) {
            console.error("SHOPIFY_API_SECRET is missing.");

            return res.status(500).json({
                success: false,
                message: "Webhook secret is not configured.",
            });
        }

        const hmacHeader = req.get("X-Shopify-Hmac-Sha256");

        if (!hmacHeader || !Buffer.isBuffer(req.body)) {
            return res.status(401).json({
                success: false,
                message: "Invalid webhook request.",
            });
        }

        const generatedHmac = crypto
            .createHmac("sha256", secret)
            .update(req.body)
            .digest("base64");

        const receivedBuffer = Buffer.from(hmacHeader, "base64");
        const generatedBuffer = Buffer.from(generatedHmac, "base64");

        if (
            receivedBuffer.length !== generatedBuffer.length ||
            !crypto.timingSafeEqual(receivedBuffer, generatedBuffer)
        ) {
            return res.status(401).json({
                success: false,
                message: "Shopify webhook signature verification failed.",
            });
        }

        next();
    } catch (error) {
        console.error("Webhook HMAC Error:", error);

        return res.status(500).json({
            success: false,
            message: "Webhook verification failed.",
        });
    }
}

// Handle Shopify orders/create webhook
export async function handleOrderCreated(req, res) {
    
    try {
        const order = JSON.parse(req.body.toString("utf8"));
        console.log("========== SHOPIFY ORDER WEBHOOK ==========");
        console.log("Order ID:", order.id);
        console.log("Order Number:", order.name);
        console.log("Shopify Discount Codes:", discountCodes);


        if (!order.id) {
            return res.status(400).json({
                success: false,
                message: "Shopify order ID is missing.",
            });
        }

        // Read all discount codes applied to this order
        const discountCodes = [
            ...new Set(
                (order.discount_codes || [])
                    .map((item) =>
                        String(item.code || "").trim().toUpperCase()
                    )
                    .filter(Boolean)
            ),
        ];

        if (discountCodes.length === 0) {
            return res.status(200).json({
                success: true,
                message: "Order received. No discount codes found.",
            });
        }

        // Find all influencer assignments for these codes
        const assignments = await InfluencerDiscountAssignment.find({
            discountCode: { $in: discountCodes },
        });

        if (assignments.length === 0) {
            return res.status(200).json({
                success: true,
                message: "Order received. No matching influencer found.",
            });
        }

        const orderDate = order.created_at
            ? new Date(order.created_at)
            : new Date();

        const orderValue = Number(order.total_price || 0);

        const orderStatus = order.cancelled_at
            ? "Cancelled"
            : order.financial_status || "Pending";

        const financialStatus = order.financial_status || "pending";

        const fulfillmentStatus =
            order.fulfillment_status || "unfulfilled";

        // Group matching codes by influencer.
        // One influencer gets one record per Shopify order and coupon code.
        const influencerCoupons = new Map();

        for (const assignment of assignments) {
            const influencerId = String(assignment.influencerId);
            const code = String(assignment.discountCode)
                .trim()
                .toUpperCase();

            if (!influencerCoupons.has(influencerId)) {
                influencerCoupons.set(influencerId, []);
            }

            influencerCoupons.get(influencerId).push(code);
        }

        let savedCount = 0;

        for (const [influencerId, codes] of influencerCoupons) {
            for (const code of [...new Set(codes)]) {
                await InfluencerOrder.updateOne(
                    {
                        influencerId,
                        shopifyOrderId: String(order.id),
                        couponCode: code,
                    },
                    {
                        $set: {
                            orderNumber: String(
                                order.name || order.order_number || ""
                            ),
                            orderDate,
                            orderValue,
                            currency: order.currency || "INR",
                            orderStatus,
                            financialStatus,
                            fulfillmentStatus,
                        },
                        $setOnInsert: {
                            influencerId,
                            shopifyOrderId: String(order.id),
                            couponCode: code,
                        },
                    },
                    {
                        upsert: true,
                    }
                );

                savedCount++;
            }
        }

        return res.status(200).json({
            success: true,
            message: "Shopify order processed successfully.",
            orderId: String(order.id),
            matchedInfluencers: influencerCoupons.size,
            savedRecords: savedCount,
        });

    } catch (error) {
        console.error("Shopify Order Webhook Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to process Shopify order.",
        });
    }
}
