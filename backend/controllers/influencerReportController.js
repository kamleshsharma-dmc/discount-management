
import mongoose from "mongoose";

import Influencer from "../models/Influencer.js";
import InfluencerOrder from "../models/InfluencerOrder.js";

// Helper: determine whether an order is paid
const isPaidStatus = (statuses = []) =>
    statuses.some((status) => String(status).toUpperCase() === "PAID");

// Helper: format order status for frontend
const formatOrderStatus = (status, financialStatus) => {
    if (String(status || "").toUpperCase() === "CANCELLED") {
        return "Cancelled";
    }

    if (String(financialStatus || "").toUpperCase() === "PAID") {
        return "Paid";
    }

    if (String(financialStatus || "").toUpperCase() === "PENDING") {
        return "Pending";
    }

    return status || financialStatus || "Pending";
};


// ==================================================
// 1. OVERALL INFLUENCER REPORT SUMMARY
// GET /api/influencer-reports/summary
// ==================================================

export async function getInfluencerReportSummary(req, res) {
    try {
        const totalInfluencers = await Influencer.countDocuments();

        // Group records by unique Shopify order ID.
        // This prevents duplicate counting when multiple
        // influencers are attributed to the same order.
        const result = await InfluencerOrder.aggregate([
            {
                $group: {
                    _id: "$shopifyOrderId",
                    orderValue: {
                        $first: "$orderValue",
                    },
                    financialStatuses: {
                        $addToSet: "$financialStatus",
                    },
                },
            },
            {
                $group: {
                    _id: null,
                    totalOrders: {
                        $sum: 1,
                    },
                    overallSales: {
                        $sum: "$orderValue",
                    },
                    paidOrders: {
                        $sum: {
                            $cond: [
                                {
                                    $in: [
                                        "PAID",
                                        {
                                            $map: {
                                                input: "$financialStatuses",
                                                as: "status",
                                                in: {
                                                    $toUpper: {
                                                        $ifNull: ["$$status", ""],
                                                    },
                                                },
                                            },
                                        },
                                    ],
                                },
                                1,
                                0,
                            ],
                        },
                    },
                },
            },
        ]);

        const summary = result[0] || {
            totalOrders: 0,
            overallSales: 0,
            paidOrders: 0,
        };

        return res.status(200).json({
            success: true,
            summary: {
                totalInfluencers,
                totalOrders: summary.totalOrders,
                overallSales: summary.overallSales,
                paidOrders: summary.paidOrders,
            },
        });

    } catch (error) {
        console.error("Influencer Report Summary Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch influencer report summary.",
        });
    }
}


// ==================================================
// 2. ALL INFLUENCERS SALES REPORT
// GET /api/influencer-reports/sales
// ==================================================

export async function getInfluencerSalesReport(req, res) {
    try {
        const influencers = await Influencer.find()
            .select("name email status")
            .sort({ createdAt: -1 })
            .lean();

        // First group by influencer + unique Shopify order.
        // If an influencer has multiple coupon codes on
        // one order, that order is counted only once.
        const salesData = await InfluencerOrder.aggregate([
            {
                $group: {
                    _id: {
                        influencerId: "$influencerId",
                        shopifyOrderId: "$shopifyOrderId",
                    },
                    orderValue: {
                        $first: "$orderValue",
                    },
                    financialStatuses: {
                        $addToSet: "$financialStatus",
                    },
                },
            },
            {
                $group: {
                    _id: "$_id.influencerId",
                    totalOrders: {
                        $sum: 1,
                    },
                    totalSales: {
                        $sum: "$orderValue",
                    },
                    paidOrders: {
                        $sum: {
                            $cond: [
                                {
                                    $in: [
                                        "PAID",
                                        {
                                            $map: {
                                                input: "$financialStatuses",
                                                as: "status",
                                                in: {
                                                    $toUpper: {
                                                        $ifNull: ["$$status", ""],
                                                    },
                                                },
                                            },
                                        },
                                    ],
                                },
                                1,
                                0,
                            ],
                        },
                    },
                },
            },
        ]);

        const salesMap = new Map(
            salesData.map((item) => [
                String(item._id),
                item,
            ])
        );

        const report = influencers.map((influencer) => {
            const sales = salesMap.get(String(influencer._id));

            return {
                influencerId: influencer._id,
                name: influencer.name,
                email: influencer.email,
                status: influencer.status,
                totalOrders: sales?.totalOrders || 0,
                totalSales: sales?.totalSales || 0,
                paidOrders: sales?.paidOrders || 0,
            };
        });

        return res.status(200).json({
            success: true,
            total: report.length,
            influencers: report,
        });

    } catch (error) {
        console.error("Influencer Sales Report Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch influencer sales report.",
        });
    }
}


// ==================================================
// 3. INDIVIDUAL INFLUENCER REPORT
// GET /api/influencer-reports/:id
// ==================================================

export async function getIndividualInfluencerReport(req, res) {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid influencer ID.",
            });
        }

        const influencer = await Influencer.findById(id).lean();

        if (!influencer) {
            return res.status(404).json({
                success: false,
                message: "Influencer not found.",
            });
        }

        // Group by unique Shopify order ID for this influencer.
        const orders = await InfluencerOrder.aggregate([
            {
                $match: {
                    influencerId: new mongoose.Types.ObjectId(id),
                },
            },
            {
                $group: {
                    _id: "$shopifyOrderId",
                    orderNumber: {
                        $first: "$orderNumber",
                    },
                    orderDate: {
                        $first: "$orderDate",
                    },
                    orderValue: {
                        $first: "$orderValue",
                    },
                    currency: {
                        $first: "$currency",
                    },
                    couponCodes: {
                        $addToSet: "$couponCode",
                    },
                    orderStatuses: {
                        $addToSet: "$orderStatus",
                    },
                    financialStatuses: {
                        $addToSet: "$financialStatus",
                    },
                    fulfillmentStatus: {
                        $first: "$fulfillmentStatus",
                    },
                },
            },
            {
                $sort: {
                    orderDate: -1,
                },
            },
        ]);

        const totalOrders = orders.length;

        const totalSales = orders.reduce(
            (sum, order) => sum + Number(order.orderValue || 0),
            0
        );

        const paidOrders = orders.filter((order) =>
            isPaidStatus(order.financialStatuses)
        ).length;

        const formattedOrders = orders.map((order) => {
            const financialStatus =
                order.financialStatuses.find(
                    (status) => String(status).toUpperCase() === "PAID"
                ) ||
                order.financialStatuses[0] ||
                "PENDING";

            const originalStatus =
                order.orderStatuses.find(
                    (status) => String(status).toUpperCase() === "CANCELLED"
                ) ||
                order.orderStatuses[0] ||
                "Pending";

            return {
                shopifyOrderId: order._id,
                orderNumber: order.orderNumber,
                orderDate: order.orderDate,
                orderValue: order.orderValue,
                currency: order.currency,
                couponCode: order.couponCodes.join(", "),
                couponCodes: order.couponCodes,
                orderStatus: formatOrderStatus(
                    originalStatus,
                    financialStatus
                ),
                financialStatus,
                fulfillmentStatus: order.fulfillmentStatus,
            };
        });

        return res.status(200).json({
            success: true,

            influencer: {
                id: influencer._id,
                name: influencer.name,
                email: influencer.email,
                status: influencer.status,
            },

            summary: {
                totalOrders,
                totalSales,
                paidOrders,
            },

            orders: formattedOrders,
        });

    } catch (error) {
        console.error("Individual Influencer Report Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch individual influencer report.",
        });
    }
}
