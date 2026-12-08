
import { useEffect, useState } from "react";

import { fetchDiscountsApi } from "../../services/discountApi";

import {
    fetchAllDiscountAssignmentsApi,
    assignInfluencerCouponsApi,
} from "../../services/influencerCouponApi";

import FeedbackMessage from "../common/FeedbackMessage";
import "./InfluencerDetails.css";

// GET INFLUENCER MONGODB ID
const getInfluencerId = (influencer) => {
    const id = influencer?._id || influencer?.id || "";

    return String(
        typeof id === "object" ? id.toString() : id
    ).trim();
};

// GET SHOPIFY DISCOUNT CODE
const getDiscountCode = (discount) => {
    return String(
        discount?.couponCode ||
        discount?.code ||
        discount?.title ||
        discount?.discountCode ||
        ""
    ).trim();
};

// GET SHOPIFY DISCOUNT ID
const getCouponId = (discount) => {
    return String(discount?.id || "").trim();
};

// CHECK ACTIVE DISCOUNT
const isActiveDiscount = (discount) => {
    return String(discount?.status || "").toLowerCase() === "active";
};

// GET ASSIGNED INFLUENCER ID
const getAssignedInfluencerId = (assignment) => {
    const id =
        assignment?.influencerId?._id ||
        assignment?.influencerId?.id ||
        assignment?.influencerId ||
        assignment?.influencer?._id ||
        assignment?.influencer?.id ||
        assignment?.influencer ||
        null;

    return id ? String(id).trim() : "";
};

// GET ASSIGNED SHOPIFY DISCOUNT ID
const getAssignedDiscountId = (assignment) => {
    return String(
        assignment?.shopifyDiscountId ||
        assignment?.discountId ||
        assignment?.discount?.id ||
        ""
    ).trim();
};

export default function InfluencerDetails({ influencer, onBack }) {
    const influencerId = getInfluencerId(influencer);

    const [coupons, setCoupons] = useState([]);
    const [selectedCoupons, setSelectedCoupons] = useState([]);

    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    // LOAD DISCOUNTS WHEN INFLUENCER CHANGES
    useEffect(() => {
        if (influencerId) {
            loadCoupons();
        } else {
            setCoupons([]);
            setSelectedCoupons([]);
        }
    }, [influencerId]);

    // LOAD ALL ACTIVE DISCOUNTS AND ASSIGNMENTS
    const loadCoupons = async () => {
        try {
            setLoading(true);
            setError("");

            const [
                allDiscountsResponse,
                assignmentsResponse
            ] = await Promise.all([
                fetchDiscountsApi(),
                fetchAllDiscountAssignmentsApi(),
            ]);

            const allDiscounts = Array.isArray(allDiscountsResponse)
                ? allDiscountsResponse
                : [];

            const assignments = Array.isArray(assignmentsResponse)
                ? assignmentsResponse
                : Array.isArray(assignmentsResponse?.assignments)
                    ? assignmentsResponse.assignments
                    : [];

            // FILTER ACTIVE DISCOUNTS
            const activeDiscounts = allDiscounts.filter(isActiveDiscount);

            // MATCH DISCOUNTS WITH ASSIGNMENTS
            const updatedDiscounts = activeDiscounts
                .map((discount) => {
                    const discountId = getCouponId(discount);

                    const assignment = assignments.find((item) => {
                        return (
                            getAssignedDiscountId(item) === discountId
                        );
                    });

                    const assignedInfluencerId =
                        getAssignedInfluencerId(assignment);

                    const isAssignedToCurrentInfluencer =
                        Boolean(
                            assignment &&
                            assignedInfluencerId === influencerId
                        );

                    const isAssignedToOtherInfluencer =
                        Boolean(
                            assignment &&
                            assignedInfluencerId &&
                            assignedInfluencerId !== influencerId
                        );

                    return {
                        ...discount,
                        isAssignedToCurrentInfluencer,
                        isAssignedToOtherInfluencer,
                    };
                })
                .filter((discount) => getCouponId(discount));

            setCoupons(updatedDiscounts);

            // CURRENT INFLUENCER ASSIGNED DISCOUNTS
            const assignedIds = updatedDiscounts
                .filter(
                    (discount) =>
                        discount.isAssignedToCurrentInfluencer
                )
                .map(getCouponId);

            setSelectedCoupons(assignedIds);

        } catch (err) {
            console.error("Load Discounts Error:", err);

            setError(
                err.message || "Failed to load active discounts."
            );
        } finally {
            setLoading(false);
        }
    };

    // CHECKBOX CHANGE
    const handleCouponChange = (couponId) => {
        setSelectedCoupons((prev) => {
            if (prev.includes(couponId)) {
                return prev.filter((id) => id !== couponId);
            }

            return [...prev, couponId];
        });

        setError("");
        setSuccess("");
    };

    // SELECT ALL AVAILABLE DISCOUNTS
    const handleSelectAll = (checked) => {
        const availableIds = coupons
            .filter(
                (coupon) => !coupon.isAssignedToOtherInfluencer
            )
            .map(getCouponId);

        setSelectedCoupons((prev) => {
            if (checked) {
                return [
                    ...new Set([
                        ...prev,
                        ...availableIds,
                    ]),
                ];
            }

            return prev.filter(
                (id) => !availableIds.includes(id)
            );
        });

        setError("");
        setSuccess("");
    };

    // SAVE ASSIGNMENTS
    const handleSave = async () => {
        try {
            setSaving(true);
            setError("");
            setSuccess("");

            // VALIDATE INFLUENCER ID
            if (!/^[0-9a-fA-F]{24}$/.test(influencerId)) {
                throw new Error(
                    `Invalid influencer ID: ${influencerId || "Missing ID"}`
                );
            }

            // PREPARE SELECTED DISCOUNTS
            const selectedDiscounts = coupons
                .filter((coupon) => {
                    return (
                        selectedCoupons.includes(getCouponId(coupon)) &&
                        !coupon.isAssignedToOtherInfluencer
                    );
                })
                .map((coupon) => ({
                    id: getCouponId(coupon),
                    code: getDiscountCode(coupon),
                }));

            // VALIDATE DISCOUNT DATA
            const invalidDiscount = selectedDiscounts.some(
                (discount) => !discount.id || !discount.code
            );

            if (invalidDiscount) {
                throw new Error(
                    "Some selected discounts have missing ID or code."
                );
            }

            console.log("Influencer ID:", influencerId);
            console.log("Selected Discounts:", selectedDiscounts);

            await assignInfluencerCouponsApi(
                influencerId,
                selectedDiscounts
            );

            setSuccess(
                "Influencer discounts updated successfully."
            );

            await loadCoupons();

        } catch (err) {
            console.error("Save Assignment Error:", err);

            setError(
                err.message || "Failed to update discount assignments."
            );

        } finally {
            setSaving(false);
        }
    };

    // SELECT ALL CHECKBOX STATE
    const availableCoupons = coupons.filter(
        (coupon) => !coupon.isAssignedToOtherInfluencer
    );

    const allSelected =
        availableCoupons.length > 0 &&
        availableCoupons.every((coupon) =>
            selectedCoupons.includes(getCouponId(coupon))
        );

    if (!influencer) {
        return (
            <div className="influencer-details-page">
                <p>Influencer details not found.</p>

                <button type="button" onClick={onBack}>
                    Back
                </button>
            </div>
        );
    }

    return (
        <div className="influencer-details-page">

            {/* HEADER */}
            <div className="influencer-details-header">
                <div>
                    <h2>Influencer Details</h2>

                    <p>
                        View influencer information and manage assigned discounts.
                    </p>
                </div>

                <button
                    type="button"
                    className="influencer-back-btn"
                    onClick={onBack}
                >
                    ← Back to Influencers
                </button>
            </div>

            <FeedbackMessage
                type="error"
                message={error}
                onDismiss={() => setError("")}
            />
            <FeedbackMessage
                type="success"
                message={success}
                onDismiss={() => setSuccess("")}
            />

            {/* INFLUENCER INFORMATION */}
            <div className="influencer-info-card">

                <div className="influencer-info-heading">
                    <h3>Basic Information</h3>

                    <span
                        className={`influencer-status ${
                            influencer.status === "Active"
                                ? "active"
                                : "inactive"
                        }`}
                    >
                        {influencer.status || "Inactive"}
                    </span>
                </div>

                <div className="influencer-info-grid">

                    <div className="influencer-info-item">
                        <label>Influencer Name</label>
                        <strong>{influencer.name || "-"}</strong>
                    </div>

                    <div className="influencer-info-item">
                        <label>Email Address</label>
                        <strong>{influencer.email || "-"}</strong>
                    </div>

                    <div className="influencer-info-item">
                        <label>Contact Number</label>
                        <strong>{influencer.contactNumber || "-"}</strong>
                    </div>

                    <div className="influencer-info-item">
                        <label>Created Date</label>
                        <strong>
                            {influencer.createdAt
                                ? new Date(
                                    influencer.createdAt
                                ).toLocaleDateString()
                                : "-"}
                        </strong>
                    </div>

                </div>
            </div>

            {/* DISCOUNT ASSIGNMENT */}
            <div className="influencer-assignment-card">

                <div className="influencer-assignment-header">
                    <div>
                        <h3>Assign Discount Coupons</h3>

                        <p>
                            All active Shopify discounts are displayed here.
                        </p>
                    </div>

                    <span className="selected-coupon-count">
                        {selectedCoupons.length} Selected
                    </span>
                </div>

                {/* SELECT ALL */}
                {!loading && availableCoupons.length > 0 && (
                    <div className="coupon-select-all">
                        <label>
                            <input
                                type="checkbox"
                                checked={allSelected}
                                onChange={(e) =>
                                    handleSelectAll(e.target.checked)
                                }
                            />

                            Select All Active Discounts
                        </label>
                    </div>
                )}

                {/* DISCOUNT LIST */}
                <div className="influencer-available-coupons">

                    {loading ? (
                        <div className="influencer-coupon-message">
                            Loading active discounts...
                        </div>
                    ) : coupons.length === 0 ? (
                        <div className="influencer-coupon-message">
                            No active discounts found.
                        </div>
                    ) : (
                        coupons.map((coupon) => {
                            const couponId = getCouponId(coupon);

                            const isSelected =
                                selectedCoupons.includes(couponId);

                            const isDisabled =
                                coupon.isAssignedToOtherInfluencer;

                            return (
                                <label
                                    key={couponId}
                                    className={`influencer-coupon-option ${
                                        isSelected ? "selected" : ""
                                    }`}
                                >

                                    <input
                                        type="checkbox"
                                        checked={isSelected}
                                        disabled={isDisabled || saving}
                                        onChange={() =>
                                            handleCouponChange(couponId)
                                        }
                                    />

                                    <div className="influencer-coupon-option-info">

                                        <strong className="influencer-coupon-code">
                                            {getDiscountCode(coupon) || "-"}
                                        </strong>

                                        <span>
                                            {coupon.discountValue != null
                                                ? `${coupon.discountValue}% Discount`
                                                : coupon.summary || "Discount"}
                                        </span>

                                        <small>
                                            {coupon.discountType?.replaceAll(
                                                "_",
                                                " "
                                            ) || coupon.type || "-"}
                                        </small>

                                    </div>

                                    <span className="coupon-status active">
                                        Active
                                    </span>

                                </label>
                            );
                        })
                    )}

                </div>

                {/* FOOTER */}
                <div className="influencer-assignment-footer">

                    <button
                        type="button"
                        className="influencer-cancel-btn"
                        onClick={onBack}
                        disabled={saving}
                    >
                        Cancel
                    </button>

                    <button
                        type="button"
                        className="influencer-save-btn"
                        onClick={handleSave}
                        disabled={saving || loading || !influencerId}
                    >
                        {saving ? "Saving..." : "Save Assignments"}
                    </button>

                </div>

            </div>
        </div>
    );
}
