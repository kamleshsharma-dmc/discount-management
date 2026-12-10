
import {
    Tag,
    Gift,
    ShoppingCart,
    Truck,
    ChevronRight,
    Check,
} from "lucide-react";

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

// Keep Shopify description readable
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

export default function DiscountTypeSelector({
    discountTypes = [],
    selectedType,
    onSelect,
}) {
    return (
        <>
            {discountTypes.map((type) => {
                const Icon = getDiscountIcon(type.shopifyType);

                const isSelected =
                    selectedType === type.shopifyType;

                return (
                    <div
                        key={type.id}
                        className={`discount-type-card ${
                            isSelected ? "selected" : ""
                        }`}
                        onClick={() => onSelect?.(type.shopifyType)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(event) => {
                            if (
                                event.key === "Enter" ||
                                event.key === " "
                            ) {
                                event.preventDefault();
                                onSelect?.(type.shopifyType);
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
        </>
    );
}
