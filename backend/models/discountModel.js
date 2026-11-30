const {
  SHOPIFY_STORE,
  SHOPIFY_ADMIN_TOKEN,
  SHOPIFY_API_VERSION = "2026-10",
} = process.env;

function mapDiscountType(typename) {
  if (typename === "DiscountCodeBasic") return "Amount / Percentage Off";
  if (typename === "DiscountCodeBxgy") return "Buy X Get Y";
  if (typename === "DiscountCodeFreeShipping") return "Free Shipping";
  return typename || "Code Discount";
}

async function shopifyGraphQL(query, variables = {}) {
  if (!SHOPIFY_STORE || !SHOPIFY_ADMIN_TOKEN) {
    throw new Error("Missing SHOPIFY_STORE or SHOPIFY_ADMIN_TOKEN in .env");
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
    const errText = await response.text();
    throw new Error(`Shopify HTTP ${response.status}: ${errText}`);
  }

  const json = await response.json();
  if (json.errors?.length) {
    throw new Error(json.errors.map((e) => e.message).join("; "));
  }
  return json.data;
}

export async function getAllDiscountCodes(first = 50) {
  const query = `
    query GetDiscountCodes($first: Int!) {
      codeDiscountNodes(first: $first) {
        nodes {
          id
          codeDiscount {
            __typename
            ... on DiscountCodeBasic {
              title
              status
              codes(first: 10) { nodes { code } }
            }
            ... on DiscountCodeBxgy {
              title
              status
              codes(first: 10) { nodes { code } }
            }
            ... on DiscountCodeFreeShipping {
              title
              status
              codes(first: 10) { nodes { code } }
            }
          }
        }
      }
    }
  `;

  const data = await shopifyGraphQL(query, { first });
  return (data.codeDiscountNodes?.nodes || []).map((node) => {
    const cd = node.codeDiscount || {};
    const codes = (cd.codes?.nodes || []).map((c) => c.code);
    return {
      id: node.id,
      name: cd.title || "Untitled Discount",
      code: codes.length ? codes.join(", ") : "—",
      type: mapDiscountType(cd.__typename),
      status: cd.status || "UNKNOWN",
    };
  });
}

export async function deactivateDiscountById(id) {
  const mutation = `
    mutation DeactivateDiscountCode($id: ID!) {
      discountCodeDeactivate(id: $id) {
        codeDiscountNode {
          id
          codeDiscount {
            ... on DiscountCodeBasic { title status }
            ... on DiscountCodeBxgy { title status }
            ... on DiscountCodeFreeShipping { title status }
          }
        }
        userErrors {
          field
          code
          message
        }
      }
    }
  `;

  const data = await shopifyGraphQL(mutation, { id });
  const payload = data.discountCodeDeactivate;
  const userErrors = payload?.userErrors || [];

  if (userErrors.length > 0) {
    return {
      id,
      success: false,
      status: null,
      message: userErrors.map((u) => u.message).join("; "),
    };
  }

  return {
    id,
    success: true,
    status: payload?.codeDiscountNode?.codeDiscount?.status || "EXPIRED",
    message: "Deactivated successfully",
  };
}