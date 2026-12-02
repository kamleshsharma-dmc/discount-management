
const {
  SHOPIFY_STORE,
  SHOPIFY_ADMIN_TOKEN,
  SHOPIFY_API_VERSION = "2026-10",
} = process.env;

async function shopifyGraphQL(query, variables = {}) {
  if (!SHOPIFY_STORE || !SHOPIFY_ADMIN_TOKEN) {
    throw new Error("Missing Shopify environment variables");
  }

  const endpoint = `https://${SHOPIFY_STORE}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Access-Token": SHOPIFY_ADMIN_TOKEN,
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!response.ok) {
    throw new Error(
      `Shopify HTTP Error: ${response.status} - ${await response.text()}`
    );
  }

  const result = await response.json();

  if (result.errors?.length) {
    throw new Error(
      result.errors.map((error) => error.message).join("; ")
    );
  }

  return result.data;
}

// Calculate discount allocation code-wise
function calculateCodeAllocations(order) {
  const codeAllocations = {};

  const allocations = [
    ...(order.lineItems?.nodes || []).flatMap(
      (item) => item.discountAllocations || []
    ),
    ...(order.shippingLines?.nodes || []).flatMap(
      (item) => item.discountAllocations || []
    ),
  ];

  for (const allocation of allocations) {
    const application = allocation.discountApplication;

    let code = null;

    if (application?.__typename === "DiscountCodeApplication") {
      code = application.code;
    } else if (
      application?.__typename === "ManualDiscountApplication"
    ) {
      if (order.discountCodes?.length === 1) {
        code = order.discountCodes[0];
      }
    }

    if (!code) continue;

    const amount = Number(
      allocation.allocatedAmountSet?.shopMoney?.amount || 0
    );

    codeAllocations[code] =
      (codeAllocations[code] || 0) + amount;
  }

  return codeAllocations;
}

// Format product details from Shopify line items
function formatOrderProducts(lineItems) {
  return (lineItems?.nodes || []).map((item) => {
    const lineDiscount = (item.discountAllocations || []).reduce(
      (total, allocation) => {
        return (
          total +
          Number(
            allocation.allocatedAmountSet?.shopMoney?.amount || 0
          )
        );
      },
      0
    );

    return {
      productName: item.product?.title || item.title || "Deleted Product",
      variantName: item.variant?.title || null,
      sku: item.sku || null,
      quantity: item.quantity || 0,
      price: Number(item.originalUnitPriceSet?.shopMoney?.amount || 0),
      lineTotal: Number(item.discountedTotalSet?.shopMoney?.amount || 0),
      discountAmount: lineDiscount,
    };
  });
}

export async function getOrdersWithDiscounts(first = 50) {
  const query = `
    query GetDiscountOrders($first: Int!, $after: String) {
      orders(
        first: $first,
        after: $after,
        sortKey: CREATED_AT,
        reverse: true
      ) {
        pageInfo {
          hasNextPage
          endCursor
        }

        edges {
          node {
            id
            name
            createdAt
            discountCodes

            currentTotalPriceSet {
              shopMoney {
                amount
                currencyCode
              }
            }

            currentTotalDiscountsSet {
              shopMoney {
                amount
                currencyCode
              }
            }

            lineItems(first: 100) {
              nodes {
                title
                quantity
                sku

                product {
                  title
                }

                variant {
                  title
                }

                originalUnitPriceSet {
                  shopMoney {
                    amount
                    currencyCode
                  }
                }

                discountedTotalSet {
                  shopMoney {
                    amount
                    currencyCode
                  }
                }

                discountAllocations {
                  allocatedAmountSet {
                    shopMoney {
                      amount
                      currencyCode
                    }
                  }

                  discountApplication {
                    __typename

                    ... on DiscountCodeApplication {
                      code
                    }
                  }
                }
              }
            }

            shippingLines(first: 10) {
              nodes {
                discountAllocations {
                  allocatedAmountSet {
                    shopMoney {
                      amount
                      currencyCode
                    }
                  }

                  discountApplication {
                    __typename

                    ... on DiscountCodeApplication {
                      code
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  `;

  const orders = [];
  let after = null;
  let hasNextPage = true;

  while (hasNextPage) {
    const data = await shopifyGraphQL(query, {
      first,
      after,
    });

    const connection = data?.orders;

    if (!connection) {
      throw new Error("Shopify did not return orders.");
    }

    for (const { node } of connection.edges || []) {
      if (!node.discountCodes?.length) continue;

      const codeAllocations = calculateCodeAllocations(node);

      const products = formatOrderProducts(node.lineItems);

      orders.push({
        id: node.id,
        orderName: node.name,
        createdAt: node.createdAt,
        discountCodes: node.discountCodes,

        totalPrice: Number(
          node.currentTotalPriceSet?.shopMoney?.amount || 0
        ),

        totalDiscount: Number(
          node.currentTotalDiscountsSet?.shopMoney?.amount || 0
        ),

        currency:
          node.currentTotalPriceSet?.shopMoney?.currencyCode,

        codeAllocations,

        products,
      });
    }

    hasNextPage = connection.pageInfo.hasNextPage;
    after = connection.pageInfo.endCursor;

    if (hasNextPage && !after) {
      throw new Error("Missing Shopify pagination cursor.");
    }
  }

  return orders;
}
