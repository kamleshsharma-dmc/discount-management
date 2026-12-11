
import Influencer from "../models/Influencer.js";
import { influencerSchema } from "../validations/influencerSchema.js";
import InfluencerOrder from "../models/InfluencerOrder.js";
// CREATE INFLUENCER
import InfluencerCoupon from "../models/InfluencerCoupon.js";
import InfluencerDiscountAssignment from "../models/InfluencerDiscountAssignment.js";


export async function createInfluencer(req, res) {
    try {
        const validation = validateInfluencer(req.body);

        if (!validation.success) {
            return res.status(400).json({
                success: false,
                message: "Validation failed.",
                errors: validation.errors,
            });
        }

        const { name, email, contactNumber, status } =
            validation.data;

        const existingInfluencer = await Influencer.findOne({ email });

        if (existingInfluencer) {
            return res.status(409).json({
                success: false,
                message: "Email already exists.",
                errors: {
                    email: "This email is already registered.",
                },
            });
        }

        const influencer = await Influencer.create({
            name,
            email,
            contactNumber,
            status: status || "Active",
        });

        return res.status(201).json({
            success: true,
            message: "Influencer created successfully.",
            influencer,
        });
    } catch (error) {
        console.error("Create influencer error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to create influencer.",
        });
    }
}


// GET ALL INFLUENCERS
export async function getAllInfluencers(req, res) {
    try {
        const influencers = await Influencer.find()
            .sort({ createdAt: -1 })
            .lean();

        const influencerIds = influencers.map(
            (influencer) => influencer._id
        );

        // Count created influencer coupons
        const couponCounts = await InfluencerCoupon.aggregate([
            {
                $match: {
                    influencerId: { $in: influencerIds },
                },
            },
            {
                $group: {
                    _id: "$influencerId",
                    count: { $sum: 1 },
                },
            },
        ]);

        // Count assigned Shopify discounts
        const assignmentCounts = await InfluencerDiscountAssignment.aggregate([
            {
                $match: {
                    influencerId: { $in: influencerIds },
                },
            },
            {
                $group: {
                    _id: "$influencerId",
                    count: { $sum: 1 },
                },
            },
        ]);

        const couponCountMap = new Map(
            couponCounts.map((item) => [
                String(item._id),
                item.count,
            ])
        );

        const assignmentCountMap = new Map(
            assignmentCounts.map((item) => [
                String(item._id),
                item.count,
            ])
        );

        const influencersWithCount = influencers.map((influencer) => {
            const id = String(influencer._id);

            return {
                ...influencer,
                couponCount:
                    (couponCountMap.get(id) || 0) +
                    (assignmentCountMap.get(id) || 0),
            };
        });

        return res.status(200).json({
            success: true,
            total: influencersWithCount.length,
            influencers: influencersWithCount,
        });

    } catch (error) {
        console.error("Get All Influencers Error:", error);

        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch influencers.",
        });
    }
}


// GET SINGLE INFLUENCER
export async function getInfluencerById(req, res) {
  try {
    const influencer = await Influencer.findById(req.params.id);

    if (!influencer) {
      return res.status(404).json({
        success: false,
        message: "Influencer not found",
      });
    }

    return res.status(200).json({
      success: true,
      influencer,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: "Invalid influencer ID",
    });
  }
}


// UPDATE INFLUENCER
export async function updateInfluencer(req, res) {
    try {
        const validation = validateInfluencer(req.body);

        if (!validation.success) {
            return res.status(400).json({
                success: false,
                message: "Validation failed.",
                errors: validation.errors,
            });
        }

        const { name, email, contactNumber, status } =
            validation.data;

        const existingInfluencer = await Influencer.findOne({
            email,
            _id: { $ne: req.params.id },
        });

        if (existingInfluencer) {
            return res.status(409).json({
                success: false,
                message: "Email already exists.",
                errors: {
                    email: "This email is already registered.",
                },
            });
        }

        const updateData = {
            name,
            email,
            contactNumber,
        };

        if (status !== undefined) {
            updateData.status = status;
        }

        const influencer = await Influencer.findByIdAndUpdate(
            req.params.id,
            updateData,
            {
                new: true,
                runValidators: true,
            }
        );

        if (!influencer) {
            return res.status(404).json({
                success: false,
                message: "Influencer not found.",
            });
        }

        return res.json({
            success: true,
            message: "Influencer updated successfully.",
            influencer,
        });
    } catch (error) {
        console.error("Update influencer error:", error);

        if (error.name === "CastError") {
            return res.status(400).json({
                success: false,
                message: "Invalid influencer ID.",
            });
        }

        return res.status(500).json({
            success: false,
            message: "Failed to update influencer.",
        });
    }
}

// UPDATE INFLUENCER STATUS
export async function updateInfluencerStatus(req, res) {
  try {
    const { status } = req.body;

    if (!["Active", "Inactive"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be Active or Inactive",
      });
    }

    const influencer = await Influencer.findByIdAndUpdate(
      req.params.id,
      { status },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!influencer) {
      return res.status(404).json({
        success: false,
        message: "Influencer not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: `Influencer ${status.toLowerCase()} successfully`,
      influencer,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: "Unable to update influencer status",
    });
  }
}

function validateInfluencer(data) {
    const result = influencerSchema.safeParse(data);

    if (!result.success) {
        const errors = {};

        result.error.issues.forEach((issue) => {
            const field = issue.path[0];

            if (field && !errors[field]) {
                errors[field] = issue.message;
            }
        });

        return {
            success: false,
            errors,
        };
    }

    return {
        success: true,
        data: result.data,
    };
}

// GET ORDERS BY INFLUENCER ID
export async function getInfluencerOrders(req, res) {
    try {
        const { id } = req.params;

        // Validate influencer ID
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid influencer ID.",
            });
        }

        // Check influencer exists
        const influencer = await Influencer.findById(id);

        if (!influencer) {
            return res.status(404).json({
                success: false,
                message: "Influencer not found.",
            });
        }

        // Fetch influencer orders
        const orders = await InfluencerOrder.find({
            influencerId: id,
        }).sort({ orderDate: -1 });

        return res.status(200).json({
            success: true,
            influencer: {
                id: influencer._id,
                name: influencer.name,
                email: influencer.email,
            },
            total: orders.length,
            orders: orders.map((order) => ({
                _id: order._id,
                shopifyOrderId: order.shopifyOrderId,
                orderNumber: order.orderNumber,
                orderDate: order.orderDate,
                orderValue: order.orderValue,
                currency: order.currency,
                couponCode: order.couponCode,
                orderStatus: order.orderStatus,
                financialStatus: order.financialStatus,
                fulfillmentStatus: order.fulfillmentStatus,
            })),
        });

    } catch (error) {
        console.error("Get Influencer Orders Error:", error);

        return res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch influencer orders.",
        });
    }
}