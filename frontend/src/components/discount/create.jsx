
import { useEffect, useState } from "react";

import {
  X,
  Tag,
  Gift,
  ShoppingCart,
  Truck,
  ChevronRight,
  Check,
  Loader2,
  RefreshCw,
} from "lucide-react";

import "./create.css";
import { fetchDiscountTypesApi } from "../../services/discountApi";

// Icon automatically selected from Shopify GraphQL type name
function getDiscountIcon(typeName = "") {
  if (typeName.includes("Bxgy")) return Gift;
  if (typeName.includes("FreeShipping")) return Truck;
  if (typeName.includes("App")) return ShoppingCart;
  return Tag;
}

// Display name generated from Shopify GraphQL type name
function getDisplayName(typeName = "") {
  return typeName
    .replace(/^Discount/, "")
    .replace(/([a-z])([A-Z])/g, "$1 $2");
}

// Determine method from Shopify GraphQL type prefix
function getDiscountMethod(typeName = "") {
  if (typeName.startsWith("DiscountCode")) {
    return "Discount code";
  }

  if (typeName.startsWith("DiscountAutomatic")) {
    return "Automatic";
  }

  return "Shopify discount";
}

// Keep Shopify's long GraphQL documentation readable
function getShortDescription(description = "") {
  const cleanDescription = description
    .replace(/```/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[`>*#]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (cleanDescription.length > 150) {
    return `${cleanDescription.slice(0, 150)}...`;
  }

  return cleanDescription || "Shopify discount type";
}

export default function CreateDiscount({ onClose, onContinue }) {
  const [discountTypes, setDiscountTypes] = useState([]);
  const [selectedType, setSelectedType] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchDiscountTypes = async () => {
    try {
      setLoading(true);
      setError("");

      const types = await fetchDiscountTypesApi();

      if (!Array.isArray(types)) {
        throw new Error("Invalid discount types response");
      }

      setDiscountTypes(types);

      setSelectedType(
        types.length > 0 ? types[0].shopifyType : ""
      );
    } catch (err) {
      console.error("Fetch Discount Types Error:", err);
      setDiscountTypes([]);
      setSelectedType("");
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDiscountTypes();
  }, []);

  const handleContinue = () => {
    if (!selectedType) return;

    onContinue?.(selectedType);
  };

  return (
    <div className="discount-type-overlay">
      <div className="discount-type-modal">

        {/* Header */}
        <div className="discount-type-header">
          <div>
            <h2>Select discount type</h2>
            <p>
              Choose the type of discount you want to create.
            </p>
          </div>

          <button
            type="button"
            className="discount-close-btn"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        {/* Discount Types */}
        <div className="discount-type-list">

          {loading && (
            <div className="discount-loading">
              <Loader2 size={24} className="spin" />
              <p>Loading discount types...</p>
            </div>
          )}

          {!loading && error && (
            <div className="discount-error">
              <p>{error}</p>

              <button
                type="button"
                onClick={fetchDiscountTypes}
              >
                <RefreshCw size={16} />
                Retry
              </button>
            </div>
          )}

          {!loading &&
            !error &&
            discountTypes.length === 0 && (
              <div className="discount-empty">
                No discount types available.
              </div>
            )}

          {!loading &&
            !error &&
            discountTypes.map((type) => {
              const Icon = getDiscountIcon(type.shopifyType);

              const isSelected =
                selectedType === type.shopifyType;

              return (
                <div
                  key={type.id}
                  className={`discount-type-card ${
                    isSelected ? "selected" : ""
                  }`}
                  onClick={() =>
                    setSelectedType(type.shopifyType)
                  }
                  role="button"
                  tabIndex={0}
                  onKeyDown={(event) => {
                    if (
                      event.key === "Enter" ||
                      event.key === " "
                    ) {
                      event.preventDefault();
                      setSelectedType(type.shopifyType);
                    }
                  }}
                >
                  <div className="discount-type-icon">
                    <Icon size={22} />
                  </div>

                  <div className="discount-type-info">
                    <h3>
                      {getDisplayName(type.shopifyType)}
                    </h3>

                    {/* <span className="discount-type-method">
                      {getDiscountMethod(type.shopifyType)}
                    </span> */}

                    <p>
                      {getShortDescription(type.description)}
                    </p>
                  </div>

                  <div className="discount-type-check">
                    {isSelected && <Check size={18} />}
                  </div>

                  <ChevronRight
                    className="discount-type-arrow"
                    size={18}
                  />
                </div>
              );
            })}
        </div>

        {/* Footer */}
        <div className="discount-type-footer">
          <button
            type="button"
            className="discount-cancel-btn"
            onClick={onClose}
          >
            Cancel
          </button>

          <button
            type="button"
            className="discount-continue-btn"
            onClick={handleContinue}
            disabled={loading || !!error || !selectedType}
          >
            Continue
          </button>
        </div>

      </div>
    </div>
  );
}
