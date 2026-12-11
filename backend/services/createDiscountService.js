
const SHOPIFY_STORE = process.env.SHOPIFY_STORE;
const SHOPIFY_ADMIN_TOKEN = process.env.SHOPIFY_ADMIN_TOKEN;

const SHOPIFY_API_VERSION =
  process.env.API_VERSION || "2026-10";

const discountMutations = {
  amount_off_products: `
    mutation CreateDiscount($discount: DiscountCodeBasicInput!) {
      discountCodeBasicCreate(basicCodeDiscount: $discount) {
        codeDiscountNode {
          id
        }
        userErrors {
          field
          message
        }
      }
    }
  `,

  amount_off_order: `
    mutation CreateDiscount($discount: DiscountCodeBasicInput!) {
      discountCodeBasicCreate(basicCodeDiscount: $discount) {
        codeDiscountNode {
          id
        }
        userErrors {
          field
          message
        }
      }
    }
  `,

  buy_x_get_y: `
    mutation CreateDiscount($discount: DiscountCodeBxgyInput!) {
      discountCodeBxgyCreate(bxgyCodeDiscount: $discount) {
        codeDiscountNode {
          id
        }
        userErrors {
          field
          message
        }
      }
    }
  `,

  free_shipping: `
    mutation CreateDiscount($discount: DiscountCodeFreeShippingInput!) {
      discountCodeFreeShippingCreate(freeShippingCodeDiscount: $discount) {
        codeDiscountNode {
          id
        }
        userErrors {
          field
          message
        }
      }
    }
  `,
};

async function shopifyGraphqlRequest(query, variables) {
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
      body: JSON.stringify({
        query,
        variables,
      }),
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.errors?.[0]?.message || "Shopify API request failed"
    );
  }

  if (result.errors?.length) {
    throw new Error(result.errors[0].message);
  }

  return result.data;
}

export async function createDiscountService(discountType, input) {
  const mutation = discountMutations[discountType];

  if (!mutation) {
    throw new Error("Unsupported discount type");
  }

  const data = await shopifyGraphqlRequest(mutation, {
    discount: input,
  });
  const mutationResult = Object.values(data || {})[0];

  if (mutationResult?.userErrors?.length) {
    throw new Error(
      mutationResult.userErrors
        .map((error) => error.message)
        .join(", ")
    );
  }

  if (!mutationResult?.codeDiscountNode?.id) {
    throw new Error("Shopify did not return a discount ID");
  }

  return {
    id: mutationResult.codeDiscountNode.id,
    discountType,
  };
}

export async function updateBasicDiscountService(discountId, input) {
  const mutation = `
    mutation UpdateBasicDiscount($id: ID!, $basicCodeDiscount: DiscountCodeBasicInput!) {
      discountCodeBasicUpdate(id: $id, basicCodeDiscount: $basicCodeDiscount) {
        codeDiscountNode {
          id
        }
        userErrors {
          field
          message
        }
      }
    }
  `;
  const data = await shopifyGraphqlRequest(mutation, {
    id: discountId,
    basicCodeDiscount: input,
  });
  const result = data?.discountCodeBasicUpdate;

  if (result?.userErrors?.length) {
    throw new Error(
      result.userErrors.map((error) => error.message).join(", ")
    );
  }
  if (!result?.codeDiscountNode?.id) {
    throw new Error("Shopify did not return the updated discount.");
  }

  return { id: result.codeDiscountNode.id };
}

export async function getBasicDiscountConfigurationService(discountId) {
  const query = `
    query GetBasicDiscountConfiguration($id: ID!) {
      discountNode(id: $id) {
        id
        discount {
          __typename
          ... on DiscountCodeBasic {
            title
            startsAt
            endsAt
            usageLimit
            appliesOncePerCustomer
            tags
            combinesWith {
              productDiscounts
              orderDiscounts
              shippingDiscounts
            }
            minimumRequirement {
              __typename
              ... on DiscountMinimumQuantity {
                greaterThanOrEqualToQuantity
              }
              ... on DiscountMinimumSubtotal {
                greaterThanOrEqualToSubtotal {
                  amount
                }
              }
            }
            customerGets {
              appliesOnOneTimePurchase
              appliesOnSubscription
              value {
                __typename
                ... on DiscountPercentage {
                  percentage
                }
                ... on DiscountAmount {
                  amount {
                    amount
                  }
                  appliesOnEachItem
                }
              }
              items {
                __typename
                ... on AllDiscountItems {
                  allItems
                }
                ... on DiscountCollections {
                  collections(first: 250) {
                    nodes {
                      id
                      title
                    }
                    pageInfo {
                      hasNextPage
                    }
                  }
                }
                ... on DiscountProducts {
                  products(first: 250) {
                    nodes {
                      id
                      title
                      featuredImage {
                        url
                      }
                    }
                    pageInfo {
                      hasNextPage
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
  const data = await shopifyGraphqlRequest(query, { id: discountId });
  const discountNode = data?.discountNode;
  const discount = discountNode?.discount;

  if (!discountNode || !discount || discount.__typename !== "DiscountCodeBasic") {
    throw new Error("Shopify could not find this basic discount campaign.");
  }

  return discount;
}

export async function addDiscountRedeemCodesService(discountId, codes) {
  const mutation = `
    mutation AddDiscountRedeemCodes($discountId: ID!, $codes: [DiscountRedeemCodeInput!]!) {
      discountRedeemCodeBulkAdd(discountId: $discountId, codes: $codes) {
        bulkCreation {
          id
          done
          codesCount
          importedCount
          failedCount
        }
        userErrors {
          field
          message
        }
      }
    }
  `;
  const data = await shopifyGraphqlRequest(mutation, {
    discountId,
    codes: codes.map((code) => ({ code })),
  });
  const result = data?.discountRedeemCodeBulkAdd;

  if (result?.userErrors?.length) {
    throw new Error(
      result.userErrors.map((error) => error.message).join(", ")
    );
  }
  if (!result?.bulkCreation?.id) {
    throw new Error("Shopify did not return a bulk code creation ID.");
  }

  return result.bulkCreation;
}

export async function getDiscountRedeemCodeBulkCreationService(bulkCreationId) {
  const query = `
    query GetDiscountRedeemCodeBulkCreation($id: ID!) {
      discountRedeemCodeBulkCreation(id: $id) {
        id
        done
        codesCount
        importedCount
        failedCount
        codes(first: 250) {
          nodes {
            code
            discountRedeemCode {
              id
              code
            }
            errors {
              message
            }
          }
        }
      }
    }
  `;
  const data = await shopifyGraphqlRequest(query, {
    id: bulkCreationId,
  });
  const creation = data?.discountRedeemCodeBulkCreation;

  if (!creation) {
    throw new Error("Shopify could not find the bulk code creation operation.");
  }

  return creation;
}


export async function getDiscountCodeUsageService(discountId) {
  const query = `
    query GetDiscountCodeUsage($id: ID!) {
      codeDiscountNode(id: $id) {
        id
        codeDiscount {
          __typename
          ... on DiscountCodeBasic {
            asyncUsageCount
            codes(first: 250) {
              nodes {
                code
                asyncUsageCount
              }
            }
          }
        }
      }
    }
  `;

  const data = await shopifyGraphqlRequest(query, { id: discountId });
  const discount = data?.codeDiscountNode?.codeDiscount;

  if (!discount || discount.__typename !== "DiscountCodeBasic") {
    return { total: 0, codes: [] };
  }

  return {
    total: discount.asyncUsageCount ?? 0,
    codes: (discount.codes?.nodes || []).map((item) => ({
      code: String(item.code || "").toUpperCase(),
      usedCount: item.asyncUsageCount ?? 0,
    })),
  };
}