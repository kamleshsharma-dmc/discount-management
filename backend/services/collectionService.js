
const SHOPIFY_STORE = process.env.SHOPIFY_STORE;
const SHOPIFY_ADMIN_TOKEN = process.env.SHOPIFY_ADMIN_TOKEN;

const SHOPIFY_API_VERSION =
  process.env.API_VERSION || "2026-10";

const COLLECTIONS_QUERY = `
  query GetCollections($first: Int!, $after: String) {
    collections(
      first: $first
      after: $after
      query: "published_status:published"
    ) {
      edges {
        cursor
        node {
          id
          title
          handle
          description
          image {
            url
            altText
          }
          productsCount {
            count
          }
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`;

export async function fetchCollectionsService() {
  if (!SHOPIFY_STORE || !SHOPIFY_ADMIN_TOKEN) {
    throw new Error("Shopify credentials are missing in .env");
  }

  const endpoint =
    `https://${SHOPIFY_STORE}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`;

  let collections = [];
  let hasNextPage = true;
  let cursor = null;

  while (hasNextPage) {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": SHOPIFY_ADMIN_TOKEN,
      },
      body: JSON.stringify({
        query: COLLECTIONS_QUERY,
        variables: {
          first: 250,
          after: cursor,
        },
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.errors?.[0]?.message || "Shopify API request failed"
      );
    }

    if (result.errors?.length) {
      throw new Error(
        result.errors.map((error) => error.message).join(", ")
      );
    }

    const collectionData = result.data?.collections;

    if (!collectionData) {
      throw new Error("Shopify collections data not found");
    }

    const currentCollections = collectionData.edges.map(({ node }) => ({
      id: node.id,
      title: node.title,
      handle: node.handle,
      description: node.description,
      image: node.image?.url || null,
      imageAlt: node.image?.altText || "",
      productsCount: node.productsCount?.count ?? 0,
    }));

    collections.push(...currentCollections);

    hasNextPage = collectionData.pageInfo.hasNextPage;
    cursor = collectionData.pageInfo.endCursor;
  }

  return collections;
}
