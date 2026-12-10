
import { useState } from "react";

import CreateDiscountSelector from "./create";

import BasicDiscountForm from "./forms/BasicDiscountForm";
import BxgyDiscountForm from "./forms/BxgyDiscountForm";
import FreeShippingForm from "./forms/FreeShippingForm";
import AppDiscountForm from "./forms/AppDiscountForm";

export default function CreateDiscount() {
    const [showSelector, setShowSelector] = useState(true);
    const [selectedType, setSelectedType] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const handleContinue = (type) => {
        setSelectedType(type);
        setShowSelector(false);
    };

    const handleBack = () => {
        setSelectedType("");
        setShowSelector(true);
    };

    const handleSubmit = async (payload) => {
        try {
            setSubmitting(true);

            console.log("Discount Type:", selectedType);
            console.log("Discount Payload:", payload);

            // Yahan actual create discount API call add karna hai.

        } catch (error) {
            console.error("Create Discount Error:", error);
            alert(error.message || "Unable to create discount.");
        } finally {
            setSubmitting(false);
        }
    };

    const commonProps = {
        discountType: selectedType,
        onSubmit: handleSubmit,
        onBack: handleBack,
        loading: submitting,
    };

    const renderDiscountForm = () => {
        switch (selectedType) {
            case "DiscountCodeBasic":
            case "DiscountAutomaticBasic":
                return <BasicDiscountForm {...commonProps} />;

            case "DiscountCodeBxgy":
            case "DiscountAutomaticBxgy":
                return <BxgyDiscountForm {...commonProps} />;

            case "DiscountCodeFreeShipping":
            case "DiscountAutomaticFreeShipping":
                return <FreeShippingForm {...commonProps} />;

            case "DiscountCodeApp":
            case "DiscountAutomaticApp":
                return <AppDiscountForm {...commonProps} />;

            default:
                return <p>Unsupported discount type.</p>;
        }
    };

    return (
        <div className="create-discount-page">

            {showSelector && (
                <CreateDiscountSelector
                    onClose={() => setShowSelector(false)}
                    onContinue={handleContinue}
                />
            )}

            {!showSelector && selectedType && (
                <div className="create-discount-page-content">

                    {renderDiscountForm()}

                </div>
            )}

        </div>
    );
}
