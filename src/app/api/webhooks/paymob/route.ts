import { NextResponse } from "next/server";
import crypto from "crypto";
// import { createClient } from "@supabase/supabase-js"; // Use service role for webhooks

const PAYMOB_HMAC = process.env.PAYMOB_HMAC!;

export async function POST(req: Request) {
  try {
    const url = new URL(req.url);
    const hmacHeader = url.searchParams.get("hmac"); // Or from headers, depends on Paymob config

    const bodyText = await req.text();
    const payload = JSON.parse(bodyText);

    // Paymob HMAC verification logic
    // Concatenate specific fields in alphabetical order as instructed by Paymob docs
    const { obj } = payload;
    const concatenatedString = [
      obj.amount_cents,
      obj.created_at,
      obj.currency,
      obj.error_occured,
      obj.has_parent_transaction,
      obj.id,
      obj.integration_id,
      obj.is_3d_secure,
      obj.is_auth,
      obj.is_capture,
      obj.is_refunded,
      obj.is_standalone_payment,
      obj.is_voided,
      obj.order.id,
      obj.owner,
      obj.pending,
      obj.source_data.pan,
      obj.source_data.sub_type,
      obj.source_data.type,
      obj.success,
    ].join("");

    const hash = crypto
      .createHmac("sha512", PAYMOB_HMAC)
      .update(concatenatedString)
      .digest("hex");

    const headerHmac = req.headers.get("hmac");
    if (hash !== hmacHeader && hash !== headerHmac) {
      console.warn("HMAC verification failed");
      if (process.env.NODE_ENV === "production") {
        return NextResponse.json({ error: "Invalid HMAC" }, { status: 401 });
      }
    }

    // Transaction was successful?
    if (obj.success === true && obj.pending === false) {
       // Update database using Supabase Service Role Key
       // e.g. mark the course enrollment as active.
       console.log(`Payment successful for Order ID: ${obj.order.id}`);
    } else {
       console.log(`Payment failed for Order ID: ${obj.order.id}`);
    }

    // Always return 200 OK so Paymob stops retrying
    return NextResponse.json({ message: "Webhook received" }, { status: 200 });
  } catch (error: any) {
    console.error("Webhook Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
