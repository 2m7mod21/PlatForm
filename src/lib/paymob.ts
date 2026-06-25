// Paymob Integration Helper Functions

const PAYMOB_API_KEY = process.env.PAYMOB_API_KEY!;
const PAYMOB_INTEGRATION_ID = process.env.PAYMOB_INTEGRATION_ID!;
const PAYMOB_IFRAME_ID = process.env.PAYMOB_IFRAME_ID!;

/**
 * 1. Authentication Configuration
 * Get an authentication token from Paymob using API Key
 */
export async function authenticatePaymob(): Promise<string> {
  const response = await fetch("https://accept.paymob.com/api/auth/tokens", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ api_key: PAYMOB_API_KEY }),
  });

  if (!response.ok) {
    throw new Error("Failed to authenticate with Paymob");
  }

  const data = await response.json();
  return data.token;
}

/**
 * 2. Order Registration
 * Register an order to Paymob
 */
export async function registerOrder(authToken: string, amountCents: string, currency: string = "EGP", items: any[] = []): Promise<string> {
  const response = await fetch("https://accept.paymob.com/api/ecommerce/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      auth_token: authToken,
      delivery_needed: "false",
      amount_cents: amountCents,
      currency,
      items,
    }),
  });

  if (!response.ok) {
    throw new Error("Failed to register order with Paymob");
  }

  const data = await response.json();
  return data.id; // Order ID
}

/**
 * 3. Payment Key Generation
 * Generate the key needed to load the iframe
 */
export async function requestPaymentKey(
  authToken: string,
  orderId: string,
  amountCents: string,
  currency: string = "EGP",
  billingData: any
): Promise<string> {
  const response = await fetch("https://accept.paymob.com/api/acceptance/payment_keys", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      auth_token: authToken,
      amount_cents: amountCents,
      expiration: 3600,
      order_id: orderId,
      billing_data: {
        apartment: "NA",
        email: billingData.email || "student@manasa.com",
        floor: "NA",
        first_name: billingData.first_name || "Student",
        street: "NA",
        building: "NA",
        phone_number: billingData.phone_number || "NA",
        shipping_method: "NA",
        postal_code: "NA",
        city: "NA",
        country: "EG",
        last_name: billingData.last_name || "Name",
        state: "NA",
      },
      currency,
      integration_id: PAYMOB_INTEGRATION_ID,
    }),
  });

  if (!response.ok) {
    throw new Error("Failed to generate payment key");
  }

  const data = await response.json();
  return data.token; // Payment Key
}

/**
 * 4. Get Iframe URL
 * Construct the final Payment Link
 */
export function getIframeUrl(paymentKey: string): string {
  return `https://accept.paymob.com/api/acceptance/iframes/${PAYMOB_IFRAME_ID}?payment_token=${paymentKey}`;
}
