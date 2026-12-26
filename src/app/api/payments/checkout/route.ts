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

    // Never trust a price sent by the client: derive it from the database.
    const { courseId, couponCode } = await req.json();

    if (!courseId) {
      return NextResponse.json({ error: "Missing parameters" }, { status: 400 });
    }

    const { data: course, error: courseError } = await supabase
      .from("courses")
      .select("id, price")
      .eq("id", courseId)
      .maybeSingle();

    if (courseError || !course) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }
    if (!course.price || course.price <= 0) {
      return NextResponse.json({ error: "Course is not purchasable" }, { status: 400 });
    }

    let discount = 0;
    if (couponCode) {
      const { data: coupon } = await supabase
        .from("coupons")
        .select("*")
        .eq("code", String(couponCode).trim().toUpperCase())
        .maybeSingle();

      if (!coupon) {
        return NextResponse.json({ error: "Invalid coupon" }, { status: 400 });
      }
      if (coupon.max_uses && coupon.used_count >= coupon.max_uses) {
        return NextResponse.json({ error: "Coupon usage limit reached" }, { status: 400 });
      }
      if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) {
        return NextResponse.json({ error: "Coupon expired" }, { status: 400 });
      }
      if (coupon.course_id && coupon.course_id !== courseId) {
        return NextResponse.json({ error: "Coupon is not valid for this course" }, { status: 400 });
      }

      if (coupon.discount_type === "full_access") {
        discount = course.price;
      } else if (coupon.discount_type === "fixed_amount") {
        discount = coupon.discount_value;
      } else {
        discount = Math.round((course.price * coupon.discount_value) / 100);
      }
      discount = Math.min(Math.max(discount, 0), course.price);
    }

    const finalPriceEGP = course.price - discount;
    if (finalPriceEGP <= 0) {
      return NextResponse.json({ error: "Course is not purchasable" }, { status: 400 });
    }

    // Amount needs to be in cents
    const amountCents = Math.round(finalPriceEGP * 100).toString();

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
