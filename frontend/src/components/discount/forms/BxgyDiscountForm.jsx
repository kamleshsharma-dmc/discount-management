import { useEffect, useState } from "react";
import { Tag, Zap, Info, Sparkles } from "lucide-react";
import { fetchCollectionsApi } from "../../../services/collectionApi";
import { fetchDiscountFormOptionsApi } from "../../../services/discountApi";
import "./forms.css";

function localDateTimeValue(date) {
    const localDate = new Date(date);
    localDate.setMinutes(localDate.getMinutes() - localDate.getTimezoneOffset());
    return localDate.toISOString().slice(0, 16);
}

function generateRandomDiscountCode(length = 8) {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let result = "";
    for (let i = 0; i < length; i += 1) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
}

function useShopifyOptions(resource, enabled, search = "") {
    const trimmedSearch = search.trim();
    const shouldFetch = enabled && trimmedSearch.length > 0;

    const [items, setItems] = useState([]);
    const [pageInfo, setPageInfo] = useState({
        hasNextPage: false,
        endCursor: null,
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!shouldFetch) {
            setItems([]);
            setPageInfo({ hasNextPage: false, endCursor: null });
            setLoading(false);
            setError("");
            return undefined;
        }

        let cancelled = false;
        const timer = window.setTimeout(async () => {
            setLoading(true);
            setError("");

            try {
                let result;
                if (resource === "collections") {
                    const collections = await fetchCollectionsApi();
                    const query = trimmedSearch.toLowerCase();
                    const filtered = collections.filter((collection) => {
                        const title = String(collection.title || "").toLowerCase();
                        const subtitle = `${collection.productsCount || 0} products`.toLowerCase();
                        return title.includes(query) || subtitle.includes(query);
                    });
                    result = {
                        options: filtered.map((collection) => ({
                            id: collection.id,
                            title: collection.title,
                            subtitle: `${collection.productsCount || 0} products`,
                            image: collection.image || null,
                        })),
                        pageInfo: { hasNextPage: false, endCursor: null },
                    };
                } else {
                    result = await fetchDiscountFormOptionsApi(resource, {
                        search: trimmedSearch,
                    });
                }

                if (!cancelled) {
                    setItems(result.options || []);
                    setPageInfo(
                        result.pageInfo || {
                            hasNextPage: false,
                            endCursor: null,
                        }
                    );
                }
            } catch (loadError) {
                if (!cancelled) {
                    setError(loadError.message || "Unable to load Shopify options.");
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        }, 300);

        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
    }, [resource, shouldFetch, trimmedSearch]);

    async function loadMore() {
        if (!pageInfo.hasNextPage || !pageInfo.endCursor || loading) return;

        setLoading(true);
        setError("");
        try {
            const result = await fetchDiscountFormOptionsApi(resource, {
                search: trimmedSearch,
                after: pageInfo.endCursor,
            });
            setItems((current) => [...current, ...(result.options || [])]);
            setPageInfo(
                result.pageInfo || {
                    hasNextPage: false,
                    endCursor: null,
                }
            );
        } catch (loadError) {
            setError(loadError.message || "Unable to load more Shopify options.");
        } finally {
            setLoading(false);
        }
    }

    return { items, pageInfo, loading, error, loadMore, hasQuery: trimmedSearch.length > 0 };
}

function MultiSelectField({
    label,
    placeholder,
    items,
    selectedItems,
    onChange,
    search,
    onSearch,
    loading,
    error,
    pageInfo,
    onLoadMore,
    hasQuery,
    required = false,
}) {
    const query = search.trim().toLowerCase();
    const visibleItems = hasQuery
        ? items.filter(
              (item) =>
                  !query ||
                  item.title.toLowerCase().includes(query) ||
                  (item.subtitle && item.subtitle.toLowerCase().includes(query))
          )
        : [];

    const selectedIds = new Set(selectedItems.map((item) => item.id));
    const allVisibleSelected =
        visibleItems.length > 0 &&
        visibleItems.every((item) => selectedIds.has(item.id));

    function toggleAllVisible() {
        onChange(
            allVisibleSelected
                ? selectedItems.filter(
                      (item) => !visibleItems.some((visible) => visible.id === item.id)
                  )
                : [
                      ...selectedItems,
                      ...visibleItems.filter((item) => !selectedIds.has(item.id)),
                  ]
        );
    }

    function toggleItem(item) {
        onChange(
            selectedIds.has(item.id)
                ? selectedItems.filter((selected) => selected.id !== item.id)
                : [...selectedItems, item]
        );
    }

    return (
        <div className="discount-form-group">
            <label>
                {label} {required ? "*" : ""}
            </label>
            <input
                type="search"
                value={search}
                onChange={(event) => onSearch(event.target.value)}
                placeholder={placeholder}
            />

            {hasQuery && (
                <>
                    <div className="discount-influencer-toolbar">
                        <span>{selectedItems.length} selected</span>
                        <button
                            type="button"
                            onClick={toggleAllVisible}
                            disabled={visibleItems.length === 0}
                        >
                            {allVisibleSelected ? "Clear visible" : "Select visible"}
                        </button>
                    </div>

                    {error && (
                        <div className="discount-form-feedback error" role="alert">
                            {error}
                        </div>
                    )}

                    <div className="discount-influencer-list">
                        {loading && items.length === 0 ? (
                            <p className="discount-influencer-empty">
                                Searching Shopify options...
                            </p>
                        ) : visibleItems.length === 0 ? (
                            <p className="discount-influencer-empty">
                                No matching results found.
                            </p>
                        ) : (
                            visibleItems.map((item) => (
                                <label
                                    className="discount-influencer-option"
                                    key={item.id}
                                >
                                    <input
                                        type="checkbox"
                                        checked={selectedIds.has(item.id)}
                                        onChange={() => toggleItem(item)}
                                    />
                                    {item.image && (
                                        <img
                                            className="discount-option-image"
                                            src={item.image}
                                            alt=""
                                            loading="lazy"
                                        />
                                    )}
                                    <span>
                                        <strong>{item.title}</strong>
                                        {item.subtitle && (
                                            <small>{item.subtitle}</small>
                                        )}
                                    </span>
                                </label>
                            ))
                        )}
                    </div>

                    {pageInfo.hasNextPage && (
                        <button
                            type="button"
                            className="discount-load-more"
                            onClick={onLoadMore}
                            disabled={loading}
                        >
                            {loading ? "Loading..." : "Load more"}
                        </button>
                    )}
                </>
            )}

            {selectedItems.length > 0 && (
                <div className="discount-selected-chips">
                    {selectedItems.map((item) => (
                        <span className="discount-selected-chip" key={item.id}>
                            {item.title}
                            <button
                                type="button"
                                aria-label={`Remove ${item.title}`}
                                onClick={() => toggleItem(item)}
                            >
                                ×
                            </button>
                        </span>
                    ))}
                </div>
            )}
        </div>
    );
}

export default function BuyXGetYDiscountForm({
    discountType = "DiscountCodeBxgy",
    onSubmit,
    onBack,
    loading = false,
}) {
    const [method, setMethod] = useState(
        discountType === "DiscountAutomaticBxgy" ? "automatic" : "code"
    );

    const [formData, setFormData] = useState({
        title: "",
        code: "",

        // Customer buys
        buysRequirementType: "quantity", // "quantity" | "amount"
        buysQuantity: "1",
        buysAmount: "",
        buysItemsSource: "products", // "products" | "collections"
        purchaseType: "one_time", // "one_time" | "subscription" | "both"
        buysSearch: "",
        buysSelectedItems: [],

        // Customer gets
        getsQuantity: "1",
        getsItemsSource: "products", // "products" | "collections"
        getsSearch: "",
        getsSelectedItems: [],

        // At a discounted value
        discountedValueType: "percentage", // "percentage" | "amount" | "free"
        getsPercentage: "100",
        getsAmountOffEach: "",
        hasMaxUsesPerOrder: false,
        maxUsesPerOrder: "",

        // Eligibility & Usage limits
        customerEligibility: "all",
        limitTotalUses: false,
        usageLimit: "",
        oncePerCustomer: false,

        // Combinations
        combinesWithProductDiscounts: false,
        combinesWithOrderDiscounts: false,
        combinesWithShippingDiscounts: false,

        // Schedule
        hasEndDate: false,
        endsAt: "",

        // Sales channel access & Tags
        allowFeaturedOnChannels: false,
        tagsInput: "",
        tags: [],
    });

    const [startsAt, setStartsAt] = useState(() => localDateTimeValue(new Date()));

    const isCodeMethod = method === "code";

    const buysCollections = useShopifyOptions(
        "collections",
        formData.buysItemsSource === "collections",
        formData.buysSearch
    );
    const buysProducts = useShopifyOptions(
        "products",
        formData.buysItemsSource === "products",
        formData.buysSearch
    );

    const getsCollections = useShopifyOptions(
        "collections",
        formData.getsItemsSource === "collections",
        formData.getsSearch
    );
    const getsProducts = useShopifyOptions(
        "products",
        formData.getsItemsSource === "products",
        formData.getsSearch
    );

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;

        setFormData((prev) => ({
            ...prev,
            [name]: type === "checkbox" ? checked : value,
            ...(name === "buysItemsSource"
                ? { buysSelectedItems: [], buysSearch: "" }
                : null),
            ...(name === "getsItemsSource"
                ? { getsSelectedItems: [], getsSearch: "" }
                : null),
        }));
    };

    const handleGenerateCode = () => {
        setFormData((prev) => ({
            ...prev,
            code: generateRandomDiscountCode(),
        }));
    };

    const commitTag = () => {
        const cleanTag = formData.tagsInput.replace(/,/g, "").trim();
        if (cleanTag && !formData.tags.includes(cleanTag)) {
            setFormData((prev) => ({
                ...prev,
                tags: [...prev.tags, cleanTag],
                tagsInput: "",
            }));
        } else {
            setFormData((prev) => ({ ...prev, tagsInput: "" }));
        }
    };

    const handleTagKeyDown = (e) => {
        if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            commitTag();
        }
    };

    const handleRemoveTag = (tagToRemove) => {
        setFormData((prev) => ({
            ...prev,
            tags: prev.tags.filter((t) => t !== tagToRemove),
        }));
    };

    const handleSubmit = (e) => {
        e.preventDefault();

        if (!isCodeMethod && !formData.title.trim()) {
            alert("Please enter discount title.");
            return;
        }

        if (isCodeMethod && !formData.code.trim()) {
            alert("Please enter discount code.");
            return;
        }

        if (
            formData.buysRequirementType === "quantity" &&
            (!formData.buysQuantity || Number(formData.buysQuantity) <= 0)
        ) {
            alert("Please enter a valid 'Customer buys' quantity.");
            return;
        }

        if (
            formData.buysRequirementType === "amount" &&
            (!formData.buysAmount || Number(formData.buysAmount) <= 0)
        ) {
            alert("Please enter a valid 'Customer buys' minimum purchase amount.");
            return;
        }

        if (formData.buysSelectedItems.length === 0) {
            alert(
                `Please select at least one ${
                    formData.buysItemsSource === "collections"
                        ? "collection"
                        : "product"
                } for Customer buys.`
            );
            return;
        }

        if (!formData.getsQuantity || Number(formData.getsQuantity) <= 0) {
            alert("Please enter a valid 'Customer gets' quantity.");
            return;
        }

        if (formData.getsSelectedItems.length === 0) {
            alert(
                `Please select at least one ${
                    formData.getsItemsSource === "collections"
                        ? "collection"
                        : "product"
                } for Customer gets.`
            );
            return;
        }

        if (
            formData.discountedValueType === "percentage" &&
            (!formData.getsPercentage ||
                Number(formData.getsPercentage) <= 0 ||
                Number(formData.getsPercentage) > 100)
        ) {
            alert("Percentage must be between 0 and 100.");
            return;
        }

        if (
            formData.discountedValueType === "amount" &&
            (!formData.getsAmountOffEach ||
                Number(formData.getsAmountOffEach) <= 0)
        ) {
            alert("Please enter a valid amount off each item.");
            return;
        }

        if (
            formData.hasMaxUsesPerOrder &&
            (!formData.maxUsesPerOrder || Number(formData.maxUsesPerOrder) <= 0)
        ) {
            alert("Please enter a valid maximum number of uses per order.");
            return;
        }

        if (
            formData.limitTotalUses &&
            (!formData.usageLimit || Number(formData.usageLimit) <= 0)
        ) {
            alert("Please enter a valid total usage limit.");
            return;
        }

        if (
            formData.hasEndDate &&
            formData.endsAt &&
            formData.endsAt <= startsAt
        ) {
            alert("End date must be after start date.");
            return;
        }

        const effectiveTitle = isCodeMethod
            ? formData.title.trim() || formData.code.trim().toUpperCase()
            : formData.title.trim();

        const payload = {
            discountType:
                method === "code"
                    ? "DiscountCodeBxgy"
                    : "DiscountAutomaticBxgy",
            method,
            title: effectiveTitle,

            ...(isCodeMethod && {
                code: formData.code.trim().toUpperCase(),
                usageLimit: formData.limitTotalUses
                    ? Number(formData.usageLimit)
                    : null,
                appliesOncePerCustomer: formData.oncePerCustomer,
            }),

            customerBuys: {
                requirementType: formData.buysRequirementType,
                ...(formData.buysRequirementType === "quantity"
                    ? { quantity: Number(formData.buysQuantity) }
                    : { minimumPurchaseAmount: Number(formData.buysAmount) }),
                itemsSource: formData.buysItemsSource,
                purchaseType: formData.purchaseType,
                items: formData.buysSelectedItems,
                ...(formData.buysItemsSource === "collections"
                    ? { collectionIds: formData.buysSelectedItems.map((i) => i.id) }
                    : { productIds: formData.buysSelectedItems.map((i) => i.id) }),
            },

            customerGets: {
                quantity: Number(formData.getsQuantity),
                itemsSource: formData.getsItemsSource,
                items: formData.getsSelectedItems,
                ...(formData.getsItemsSource === "collections"
                    ? { collectionIds: formData.getsSelectedItems.map((i) => i.id) }
                    : { productIds: formData.getsSelectedItems.map((i) => i.id) }),
                value:
                    formData.discountedValueType === "free"
                        ? { percentage: 1 }
                        : formData.discountedValueType === "percentage"
                          ? {
                                percentage:
                                    Number(formData.getsPercentage) / 100,
                            }
                          : {
                                discountAmount: {
                                    amount: Number(formData.getsAmountOffEach),
                                    appliesOnEachItem: true,
                                },
                            },
                maxUsesPerOrder: formData.hasMaxUsesPerOrder
                    ? Number(formData.maxUsesPerOrder)
                    : null,
            },

            context: {
                customerEligibility: formData.customerEligibility,
            },

            combinesWith: {
                productDiscounts: formData.combinesWithProductDiscounts,
                orderDiscounts: formData.combinesWithOrderDiscounts,
                shippingDiscounts: formData.combinesWithShippingDiscounts,
            },

            startsAt: new Date(startsAt).toISOString(),
            endsAt:
                formData.hasEndDate && formData.endsAt
                    ? new Date(formData.endsAt).toISOString()
                    : null,

            salesChannelAccess: {
                allowFeaturedOnSelectedChannels:
                    formData.allowFeaturedOnChannels,
            },

            tags: formData.tags,
        };

        onSubmit?.(payload);
    };

    return (
        <form className="create-discount-form" onSubmit={handleSubmit}>
            {/* Header */}
            <div className="discount-form-header">
                <div className="discount-type-icon">
                    {isCodeMethod ? <Tag size={22} /> : <Zap size={22} />}
                </div>

                <div className="discount-type-info">
                    <h3>Buy X get Y</h3>
                    <p>
                        {isCodeMethod
                            ? "Discount code · Product discount"
                            : "Automatic discount · Product discount"}
                    </p>
                </div>
            </div>

            {/* Method Toggle */}
            <div className="discount-form-group">
                <label>Method</label>
                <div className="discount-method-toggle">
                    <button
                        type="button"
                        className={method === "code" ? "active" : ""}
                        onClick={() => setMethod("code")}
                    >
                        Discount code
                    </button>
                    <button
                        type="button"
                        className={method === "automatic" ? "active" : ""}
                        onClick={() => setMethod("automatic")}
                    >
                        Automatic discount
                    </button>
                </div>
            </div>

            {/* Discount Code / Title */}
            {isCodeMethod ? (
                <>
                    <div className="discount-form-group">
                        <div className="discount-label-row">
                            <label>Discount code *</label>
                            <button
                                type="button"
                                className="discount-link-btn"
                                onClick={handleGenerateCode}
                            >
                                 Generate random code
                            </button>
                        </div>

                        <input
                            type="text"
                            name="code"
                            placeholder="e.g. BOGO50"
                            value={formData.code}
                            onChange={handleChange}
                            required
                        />
                    </div>

                    <div className="discount-form-group">
                        <label>Title (optional)</label>
                        <input
                            type="text"
                            name="title"
                            placeholder="e.g. Buy 2 Get 1 Free"
                            value={formData.title}
                            onChange={handleChange}
                        />
                    </div>
                </>
            ) : (
                <div className="discount-form-group">
                    <label>Title *</label>
                    <input
                        type="text"
                        name="title"
                        placeholder="e.g. Buy 2 Get 1 Free"
                        value={formData.title}
                        onChange={handleChange}
                        required
                    />
                </div>
            )}

            {/* Notice */}
            <div className="discount-form-notice">
                <Info size={18} />
                <p>
                    {isCodeMethod
                        ? "Customers must enter this code at checkout."
                        : "This discount will apply automatically when cart requirements are met."}
                </p>
            </div>

            {/* Customer buys */}
            <section className="discount-shopify-section">
                <h4>Customer buys</h4>

                <div className="discount-radio-group">
                    <label className="discount-radio-option">
                        <input
                            type="radio"
                            name="buysRequirementType"
                            value="quantity"
                            checked={formData.buysRequirementType === "quantity"}
                            onChange={handleChange}
                        />
                        Minimum quantity of items
                    </label>

                    <label className="discount-radio-option">
                        <input
                            type="radio"
                            name="buysRequirementType"
                            value="amount"
                            checked={formData.buysRequirementType === "amount"}
                            onChange={handleChange}
                        />
                        Minimum purchase amount
                    </label>
                </div>

                <div className="discount-form-row">
                    {formData.buysRequirementType === "quantity" ? (
                        <div className="discount-form-group">
                            <label>Quantity *</label>
                            <input
                                type="number"
                                name="buysQuantity"
                                min="1"
                                value={formData.buysQuantity}
                                onChange={handleChange}
                                required
                            />
                        </div>
                    ) : (
                        <div className="discount-form-group discount-minimum-value">
                            <label>Minimum purchase amount *</label>
                            <input
                                type="number"
                                name="buysAmount"
                                min="0.01"
                                step="0.01"
                                placeholder="500"
                                value={formData.buysAmount}
                                onChange={handleChange}
                                required
                            />
                        </div>
                    )}

                    <div className="discount-form-group">
                        <label>Any items from</label>
                        <select
                            name="buysItemsSource"
                            value={formData.buysItemsSource}
                            onChange={handleChange}
                        >
                            <option value="products">Specific products</option>
                            <option value="collections">
                                Specific collections
                            </option>
                        </select>
                    </div>
                </div>

                <div className="discount-form-group">
                    <label>Purchase type</label>
                    <select
                        name="purchaseType"
                        value={formData.purchaseType}
                        onChange={handleChange}
                    >
                        <option value="one_time">One-time purchase</option>
                        <option value="subscription">Subscription</option>
                        <option value="both">Both</option>
                    </select>
                </div>

                {formData.buysItemsSource === "collections" ? (
                    <MultiSelectField
                        label="Collections"
                        placeholder="Search Shopify collections"
                        items={buysCollections.items}
                        selectedItems={formData.buysSelectedItems}
                        onChange={(items) =>
                            setFormData((prev) => ({
                                ...prev,
                                buysSelectedItems: items,
                            }))
                        }
                        search={formData.buysSearch}
                        onSearch={(val) =>
                            setFormData((prev) => ({ ...prev, buysSearch: val }))
                        }
                        loading={buysCollections.loading}
                        error={buysCollections.error}
                        pageInfo={buysCollections.pageInfo}
                        onLoadMore={buysCollections.loadMore}
                        hasQuery={buysCollections.hasQuery}
                        required
                    />
                ) : (
                    <MultiSelectField
                        label="Products"
                        placeholder="Search Shopify products"
                        items={buysProducts.items}
                        selectedItems={formData.buysSelectedItems}
                        onChange={(items) =>
                            setFormData((prev) => ({
                                ...prev,
                                buysSelectedItems: items,
                            }))
                        }
                        search={formData.buysSearch}
                        onSearch={(val) =>
                            setFormData((prev) => ({ ...prev, buysSearch: val }))
                        }
                        loading={buysProducts.loading}
                        error={buysProducts.error}
                        pageInfo={buysProducts.pageInfo}
                        onLoadMore={buysProducts.loadMore}
                        hasQuery={buysProducts.hasQuery}
                        required
                    />
                )}
            </section>

            {/* Customer gets */}
            <section className="discount-shopify-section">
                <h4>Customer gets</h4>
                <p className="discount-field-help">
                    Customers must add the quantity of items specified below to
                    their cart.
                </p>

                <div className="discount-form-row">
                    <div className="discount-form-group">
                        <label>Quantity *</label>
                        <input
                            type="number"
                            name="getsQuantity"
                            min="1"
                            value={formData.getsQuantity}
                            onChange={handleChange}
                            required
                        />
                    </div>

                    <div className="discount-form-group">
                        <label>Any items from</label>
                        <select
                            name="getsItemsSource"
                            value={formData.getsItemsSource}
                            onChange={handleChange}
                        >
                            <option value="products">Specific products</option>
                            <option value="collections">
                                Specific collections
                            </option>
                        </select>
                    </div>
                </div>

                {formData.getsItemsSource === "collections" ? (
                    <MultiSelectField
                        label="Collections"
                        placeholder="Search Shopify collections"
                        items={getsCollections.items}
                        selectedItems={formData.getsSelectedItems}
                        onChange={(items) =>
                            setFormData((prev) => ({
                                ...prev,
                                getsSelectedItems: items,
                            }))
                        }
                        search={formData.getsSearch}
                        onSearch={(val) =>
                            setFormData((prev) => ({ ...prev, getsSearch: val }))
                        }
                        loading={getsCollections.loading}
                        error={getsCollections.error}
                        pageInfo={getsCollections.pageInfo}
                        onLoadMore={getsCollections.loadMore}
                        hasQuery={getsCollections.hasQuery}
                        required
                    />
                ) : (
                    <MultiSelectField
                        label="Products"
                        placeholder="Search Shopify products"
                        items={getsProducts.items}
                        selectedItems={formData.getsSelectedItems}
                        onChange={(items) =>
                            setFormData((prev) => ({
                                ...prev,
                                getsSelectedItems: items,
                            }))
                        }
                        search={formData.getsSearch}
                        onSearch={(val) =>
                            setFormData((prev) => ({ ...prev, getsSearch: val }))
                        }
                        loading={getsProducts.loading}
                        error={getsProducts.error}
                        pageInfo={getsCollections.pageInfo}
                        onLoadMore={getsProducts.loadMore}
                        hasQuery={getsProducts.hasQuery}
                        required
                    />
                )}
            </section>

            {/* At a discounted value */}
            <section className="discount-shopify-section">
                <h4>At a discounted value</h4>

                <div className="discount-radio-group">
                    <label className="discount-radio-option">
                        <input
                            type="radio"
                            name="discountedValueType"
                            value="percentage"
                            checked={formData.discountedValueType === "percentage"}
                            onChange={handleChange}
                        />
                        Percentage
                    </label>

                    <label className="discount-radio-option">
                        <input
                            type="radio"
                            name="discountedValueType"
                            value="amount"
                            checked={formData.discountedValueType === "amount"}
                            onChange={handleChange}
                        />
                        Amount off each
                    </label>

                    <label className="discount-radio-option">
                        <input
                            type="radio"
                            name="discountedValueType"
                            value="free"
                            checked={formData.discountedValueType === "free"}
                            onChange={handleChange}
                        />
                        Free
                    </label>
                </div>

                {formData.discountedValueType === "percentage" && (
                    <div className="discount-form-group discount-minimum-value">
                        <label>Customer gets discount percentage *</label>
                        <div className="discount-input-with-symbol">
                            <input
                                type="number"
                                name="getsPercentage"
                                min="0.01"
                                max="100"
                                step="0.01"
                                value={formData.getsPercentage}
                                onChange={handleChange}
                                required
                            />
                            <span>%</span>
                        </div>
                    </div>
                )}

                {formData.discountedValueType === "amount" && (
                    <div className="discount-form-group discount-minimum-value">
                        <label>Amount off each *</label>
                        <input
                            type="number"
                            name="getsAmountOffEach"
                            min="0.01"
                            step="0.01"
                            placeholder="100"
                            value={formData.getsAmountOffEach}
                            onChange={handleChange}
                            required
                        />
                    </div>
                )}

                <div className="discount-form-group">
                    <label className="discount-checkbox">
                        <input
                            type="checkbox"
                            name="hasMaxUsesPerOrder"
                            checked={formData.hasMaxUsesPerOrder}
                            onChange={handleChange}
                        />
                        Set a maximum number of uses per order
                    </label>

                    {formData.hasMaxUsesPerOrder && (
                        <input
                            type="number"
                            name="maxUsesPerOrder"
                            min="1"
                            placeholder="e.g. 2"
                            value={formData.maxUsesPerOrder}
                            onChange={handleChange}
                            required
                        />
                    )}
                </div>
            </section>

            {/* Eligibility */}
            <div className="discount-form-group">
                <label>Eligibility</label>
                <select
                    name="customerEligibility"
                    value={formData.customerEligibility}
                    onChange={handleChange}
                >
                    <option value="all">All customers</option>
                    <option value="specific">Specific customers</option>
                    <option value="segments">Specific customer segments</option>
                </select>
            </div>

            {/* Maximum discount uses */}
            <div className="discount-form-group">
                <label>Maximum discount uses</label>

                <label className="discount-checkbox">
                    <input
                        type="checkbox"
                        name="limitTotalUses"
                        checked={formData.limitTotalUses}
                        onChange={handleChange}
                    />
                    Limit number of times this discount can be used in total
                </label>

                {formData.limitTotalUses && (
                    <input
                        type="number"
                        name="usageLimit"
                        min="1"
                        placeholder="Total uses limit"
                        value={formData.usageLimit}
                        onChange={handleChange}
                        required
                    />
                )}

                <label className="discount-checkbox">
                    <input
                        type="checkbox"
                        name="oncePerCustomer"
                        checked={formData.oncePerCustomer}
                        onChange={handleChange}
                    />
                    Limit to one use per customer
                </label>
                <p className="discount-field-help">
                    Tracked by email or phone number used at checkout.
                </p>
            </div>

            {/* Combinations */}
            <div className="discount-form-group">
                <label>Combinations</label>

                <label className="discount-checkbox">
                    <input
                        type="checkbox"
                        name="combinesWithProductDiscounts"
                        checked={formData.combinesWithProductDiscounts}
                        onChange={handleChange}
                    />
                    Combine with product discounts
                </label>

                <label className="discount-checkbox">
                    <input
                        type="checkbox"
                        name="combinesWithOrderDiscounts"
                        checked={formData.combinesWithOrderDiscounts}
                        onChange={handleChange}
                    />
                    Combine with order discounts
                </label>

                <label className="discount-checkbox">
                    <input
                        type="checkbox"
                        name="combinesWithShippingDiscounts"
                        checked={formData.combinesWithShippingDiscounts}
                        onChange={handleChange}
                    />
                    Combine with shipping discounts
                </label>
            </div>

            {/* Schedule */}
            <section className="discount-shopify-section">
                <h4>Schedule</h4>

                <div className="discount-form-row">
                    <div className="discount-form-group">
                        <label>Start date *</label>
                        <input
                            type="datetime-local"
                            name="startsAt"
                            value={startsAt}
                            onChange={(event) => setStartsAt(event.target.value)}
                            required
                        />
                    </div>

                    <div className="discount-form-group">
                        <label className="discount-checkbox">
                            <input
                                type="checkbox"
                                name="hasEndDate"
                                checked={formData.hasEndDate}
                                onChange={handleChange}
                            />
                            Set end date
                        </label>

                        {formData.hasEndDate && (
                            <input
                                type="datetime-local"
                                name="endsAt"
                                value={formData.endsAt}
                                min={startsAt}
                                onChange={handleChange}
                            />
                        )}
                    </div>
                </div>
            </section>

            {/* Sales channel access */}
            <div className="discount-form-group">
                <label>Sales channel access</label>
                <label className="discount-checkbox">
                    <input
                        type="checkbox"
                        name="allowFeaturedOnChannels"
                        checked={formData.allowFeaturedOnChannels}
                        onChange={handleChange}
                    />
                    Allow discount to be featured on selected channels
                </label>
            </div>

            {/* Tags */}
            <div className="discount-form-group">
                <label>Tags</label>
                <div className="discount-tag-entry">
                    <input
                        type="text"
                        name="tagsInput"
                        placeholder="Add tags (press Enter)"
                        value={formData.tagsInput}
                        onChange={handleChange}
                        onKeyDown={handleTagKeyDown}
                    />
                    <button
                        type="button"
                        onClick={commitTag}
                        disabled={!formData.tagsInput.trim()}
                    >
                        Add
                    </button>
                </div>

                {formData.tags.length > 0 && (
                    <div className="discount-selected-chips">
                        {formData.tags.map((tag) => (
                            <span key={tag} className="discount-selected-chip">
                                {tag}
                                <button
                                    type="button"
                                    onClick={() => handleRemoveTag(tag)}
                                    aria-label={`Remove ${tag}`}
                                >
                                    ×
                                </button>
                            </span>
                        ))}
                    </div>
                )}
            </div>

            {/* Footer */}
            <div className="discount-form-footer">
                <button
                    type="button"
                    className="discount-cancel-btn"
                    onClick={onBack}
                    disabled={loading}
                >
                    Back
                </button>

                <button
                    type="submit"
                    className="discount-continue-btn"
                    disabled={loading}
                >
                    {loading ? "Saving..." : "Save discount"}
                </button>
            </div>
        </form>
    );
}