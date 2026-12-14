const SHOPIFY_STORE = process.env.SHOPIFY_STORE;
const SHOPIFY_ADMIN_TOKEN = process.env.SHOPIFY_ADMIN_TOKEN;
const SHOPIFY_API_VERSION = process.env.API_VERSION || "2026-10";
const PAGE_SIZE = 50;

const optionQueries = {
  products: `
    query DiscountProducts($first: Int!, $after: String, $query: String!) {
      products(first: $first, after: $after, query: $query) {
        edges {
          cursor
          node {
            id
            title
            vendor
            featuredImage {
              url
              altText
            }
          }
        }
        pageInfo {
          hasNextPage
          endCursor
        }
      }
    }
  `,
  customerSegments: `
    query DiscountCustomerSegments($first: Int!, $after: String) {
      segments(first: $first, after: $after) {
        edges {
          cursor
          node {
            id
            name
          }
        }
        pageInfo {
          hasNextPage
          endCursor
        }
      }
    }
  `,
};

function escapeSearchTerm(search) {
  return String(search || "")
    .trim()
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"');
}

async function shopifyGraphql(query, variables) {
  if (!SHOPIFY_STORE || !SHOPIFY_ADMIN_TOKEN) {
    throw new Error("Shopify credentials are missing in .env");
  }

  const response = await fetch(
    `https://${SHOPIFY_STORE}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": SHOPIFY_ADMIN_TOKEN,
      },
      body: JSON.stringify({ query, variables }),
    }
  );
  const result = await response.json();

  if (!response.ok || result.errors?.length) {
    throw new Error(
      result.errors?.map((error) => error.message).join(", ") ||
        "Shopify API request failed"
    );
  }

  return result.data;
}


export async function fetchDiscountFormOptions(
  resource,
  search = "",
  after = null
) {
  const query = optionQueries[resource];

  if (!query) {
    throw new Error("Unsupported discount form option.");
  }

  let shopifySearch = null;

  if (resource === "products") {
    const term = escapeSearchTerm(search);

    // Search active products using Shopify's general search.
    shopifySearch = term
      ? `status:active ${term}`
      : "status:active";
  }

  const data = await shopifyGraphql(query, {
    first: resource === "customerSegments" ? 250 : PAGE_SIZE,
    after,
    query: shopifySearch,
  });

  const connectionName =
    resource === "customerSegments" ? "segments" : resource;

  const connection = data?.[connectionName];

  if (!connection) {
    throw new Error("Shopify returned no discount form options.");
  }

  const options = connection.edges.map(({ node }) => {
    if (resource === "products") {
      return {
        id: node.id,
        title: node.title,
        subtitle: node.vendor || "",
        image: node.featuredImage?.url || null,
      };
    }

    return {
      id: node.id,
      title: node.name,
      subtitle: "",
    };
  });

  return {
    options,
    pageInfo: connection.pageInfo,
  };
}

