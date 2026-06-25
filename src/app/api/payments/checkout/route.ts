import { NextResponse } from "next/server";
import { authenticatePaymob, registerOrder, requestPaymentKey, getIframeUrl } from "@/lib/paymob";
import { createClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { courseId, priceEGP } = await req.json();

    if (!courseId || !priceEGP) {
      return NextResponse.json({ error: "Missing parameters" }, { status: 400 });
    }

    // Amount needs to be in cents
    const amountCents = (priceEGP * 100).toString();

    // 1. Get Auth Token
    const authToken = await authenticatePaymob();

    // 2. Register Order
    const orderId = await registerOrder(authToken, amountCents, "EGP", [
       { name: `Course: ${courseId}`, amount_cents: amountCents, description: "Course Subscription", quantity: "1" }
    ]);

    // Fetch user profile to pass to Paymob Billing
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, phone")
      .eq("id", user.id)
      .single();

    // 3. Get Payment Key
    const paymentKey = await requestPaymentKey(authToken, orderId.toString(), amountCents, "EGP", {
       email: user.email,
       first_name: profile?.full_name?.split(" ")[0] || "Student",
       last_name: profile?.full_name?.split(" ").slice(1).join(" ") || "Student",
       phone_number: profile?.phone || "NA"
    });

    // 4. Create Iframe URL
    const iframeUrl = getIframeUrl(paymentKey);

    // * Store the pending transaction in DB here so we can verify it later *
    // (Omitted for brevity, but you'd insert a pending record in `subscriptions` or `transactions`)

    return NextResponse.json({ iframeUrl, orderId });

  } catch (error: any) {
    console.error("Payment Checkout Error:", error);
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 });
  }
}
