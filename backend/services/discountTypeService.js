
const {
  SHOPIFY_STORE,
  SHOPIFY_ADMIN_TOKEN,
  SHOPIFY_API_VERSION = "2026-10",
} = process.env;

const GET_DISCOUNT_TYPES_QUERY = `
  query GetDiscountTypes {
    __type(name: "Discount") {
      name
      kind
      possibleTypes {
        name
        description
      }
    }
  }
`;

export async function getShopifyDiscountTypes() {
  if (!SHOPIFY_STORE || !SHOPIFY_ADMIN_TOKEN) {
    throw new Error("Shopify credentials missing in .env");
  }

  const response = await fetch(
    `https://${SHOPIFY_STORE}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": SHOPIFY_ADMIN_TOKEN,
      },
      body: JSON.stringify({
        query: GET_DISCOUNT_TYPES_QUERY,
      }),
    }
  );

  const result = await response.json();

  if (!response.ok || result.errors?.length) {
    throw new Error(
      result.errors?.[0]?.message || "Shopify GraphQL API failed"
    );
  }

  const possibleTypes = result.data?.__type?.possibleTypes || [];

  return possibleTypes.map((type) => ({
    id: type.name,
    shopifyType: type.name,
    title: type.name,
    description: type.description || "",
  }));
}
