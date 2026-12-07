
const SHOPIFY_STORE_DOMAIN = process.env.SHOPIFY_STORE_DOMAIN;
const SHOPIFY_ACCESS_TOKEN = process.env.SHOPIFY_ACCESS_TOKEN;
const SHOPIFY_API_VERSION = process.env.SHOPIFY_API_VERSION || "2026-10";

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

export async function createDiscountService(discountType, input) {
  if (!SHOPIFY_STORE_DOMAIN || !SHOPIFY_ACCESS_TOKEN) {
    throw new Error("Shopify credentials are missing in .env");
  }

  const mutation = discountMutations[discountType];

  if (!mutation) {
    throw new Error("Unsupported discount type");
  }

  const response = await fetch(
    `https://${SHOPIFY_STORE_DOMAIN}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": SHOPIFY_ACCESS_TOKEN,
      },
      body: JSON.stringify({
        query: mutation,
        variables: {
          discount: input,
        },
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

  const mutationResult = Object.values(result.data || {})[0];

  if (mutationResult?.userErrors?.length) {
    throw new Error(
      mutationResult.userErrors.map((error) => error.message).join(", ")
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
