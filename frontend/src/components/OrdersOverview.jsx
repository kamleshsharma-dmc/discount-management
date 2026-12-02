import "./OrdersOverview.css";
import { handleRouteClick } from "../navigation";

function formatCurrency(value, currency) {
  const amount = Number(value) || 0;
  if (!currency) return amount.toFixed(2);

  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: currency === "INR" ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatOrderDate(value) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleString();
}

export default function OrdersOverview({
  orders,
  loading,
  error,
  discountCode,
}) {
  const visibleOrders = discountCode
    ? orders.filter((order) =>
        (order.discountCodes || []).some(
          (code) => String(code).toLowerCase() === discountCode.toLowerCase()
        )
      )
    : orders;

  return (
    <section className="orders-overview" aria-labelledby="orders-title">
      <header className="orders-page-heading">
        <div>
          <a
            className="orders-back-link"
            href="/dashboard"
            onClick={handleRouteClick}
          >
            <span aria-hidden="true">←</span>
            Back to Dashboard
          </a>
          <h1 id="orders-title">
            {discountCode ? `Orders for ${discountCode}` : "Orders"}
          </h1>
          <p>
            {discountCode
              ? `Orders using ${discountCode} and their product details.`
              : "Orders with discount codes and their product details."}
          </p>
        </div>
        {!loading && (
          <span className="orders-count">
            {visibleOrders.length} {visibleOrders.length === 1 ? "order" : "orders"}
          </span>
        )}
      </header>

      {error && <div className="error-banner" role="alert">{error}</div>}

      {loading ? (
        <div className="orders-state" role="status">
          <span className="spinner" />
          Loading orders...
        </div>
      ) : visibleOrders.length === 0 ? (
        <div className="orders-state">
          {discountCode
            ? `No orders found for ${discountCode}.`
            : "No orders found."}
        </div>
      ) : (
        <div className="orders-list">
          {visibleOrders.map((order) => {
            const currency = order.currency || "USD";
            const products = order.products || [];
            const codes = order.discountCodes || [];

            return (
              <article className="order-card" key={order.id || order.orderName}>
                <header className="order-card-header">
                  <div className="order-card-heading">
                    <h2>{order.orderName || "Order"}</h2>
                    <time dateTime={order.createdAt}>
                      {formatOrderDate(order.createdAt)}
                    </time>
                  </div>
                  <div className="order-card-total">
                    <span>Order total</span>
                    <strong>{formatCurrency(order.totalPrice, currency)}</strong>
                  </div>
                </header>

                <div className="order-card-meta">
                  <div className="order-discount-codes" aria-label="Discount codes">
                    {codes.length ? codes.map((code) => (
                      <span className="order-discount-code" key={code}>{code}</span>
                    )) : <span className="order-no-code">No discount code</span>}
                  </div>
                  <span className="order-discount-total">
                    Discount: <strong>{formatCurrency(order.totalDiscount, currency)}</strong>
                  </span>
                </div>

                {products.length ? (
                  <div className="order-products-scroll">
                    <table className="order-products-table">
                      <thead>
                        <tr>
                          <th>Product</th>
                          <th>SKU</th>
                          <th>Qty</th>
                          <th>Unit price</th>
                          <th>Line total</th>
                          <th>Discount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {products.map((product, index) => (
                          <tr key={`${product.sku || product.productName}-${index}`}>
                            <td>
                              <strong>{product.productName}</strong>
                              {product.variantName && (
                                <small>{product.variantName}</small>
                              )}
                            </td>
                            <td>{product.sku || "—"}</td>
                            <td>{product.quantity ?? 0}</td>
                            <td>{formatCurrency(product.price, currency)}</td>
                            <td>{formatCurrency(product.lineTotal, currency)}</td>
                            <td>{formatCurrency(product.discountAmount, currency)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="order-no-products">No product details available.</p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
