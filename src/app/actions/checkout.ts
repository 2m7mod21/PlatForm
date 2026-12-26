"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { invalidateMyCoursesCache } from "@/app/actions/cache";

/**
 * All money/enrollment mutations happen here, on the server, after
 * re-validating price, coupon and wallet balance from the database.
 * The client never writes to profiles.wallet_balance, payments,
 * enrollments or coupons directly (RLS denies those writes).
 */

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("يرجى تسجيل الدخول أولاً");
  return user;
}

async function getCourse(admin: ReturnType<typeof createAdminClient>, courseId: string) {
  const { data: course, error } = await admin
    .from("courses")
    .select("id, title, price, status")
    .eq("id", courseId)
    .maybeSingle();
  if (error || !course) throw new Error("الكورس غير موجود");
  return course;
}

async function getValidCoupon(
  admin: ReturnType<typeof createAdminClient>,
  code: string,
  courseId: string
) {
  const { data: coupon, error } = await admin
    .from("coupons")
    .select("*")
    .eq("code", code.trim().toUpperCase())
    .maybeSingle();
  if (error || !coupon) throw new Error("كود الخصم غير صحيح أو غير موجود");
  if (coupon.is_active === false) throw new Error("كود الخصم غير فعال");
  if (coupon.max_uses && coupon.used_count >= coupon.max_uses) {
    throw new Error("لقد وصل هذا الكود لأقصى عدد استخدام مسموح به");
  }
  if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) {
    throw new Error("انتهت صلاحية هذا الكود");
  }
  if (coupon.course_id && coupon.course_id !== courseId) {
    throw new Error("هذا الكود غير مخصص لهذا الكورس");
  }
  return coupon;
}

function computeDiscount(coupon: any, price: number) {
  let discount = 0;
  if (coupon.discount_type === "full_access") {
    discount = price;
  } else if (coupon.discount_type === "fixed_amount") {
    discount = coupon.discount_value;
  } else {
    discount = Math.round((price * coupon.discount_value) / 100);
  }
  return Math.min(Math.max(discount, 0), price);
}

async function incrementCoupon(
  admin: ReturnType<typeof createAdminClient>,
  coupon: any
) {
  // Conditional update: only succeeds if used_count is still what we read,
  // which prevents two concurrent checkouts from exceeding max_uses.
  const { data, error } = await admin
    .from("coupons")
    .update({ used_count: (coupon.used_count || 0) + 1 })
    .eq("id", coupon.id)
    .eq("used_count", coupon.used_count || 0)
    .select("id");
  if (error || !data || data.length === 0) {
    throw new Error("تعذر استخدام الكود، حاول مرة أخرى");
  }
}

async function enroll(
  admin: ReturnType<typeof createAdminClient>,
  userId: string,
  courseId: string
) {
  const { data: existing } = await admin
    .from("enrollments")
    .select("id")
    .eq("student_id", userId)
    .eq("course_id", courseId)
    .maybeSingle();
  if (existing) return;
  const { error } = await admin.from("enrollments").insert({
    student_id: userId,
    course_id: courseId,
  });
  if (error && error.code !== "23505") throw error;
}

/** Validate a promo code server-side; returns the discount only. */
export async function validateCouponForCourse(courseId: string, code: string) {
  try {
    await requireUser();
    if (!courseId || !code) return { success: false, error: "بيانات ناقصة" };
    const admin = createAdminClient();
    const course = await getCourse(admin, courseId);
    const coupon = await getValidCoupon(admin, code, courseId);
    const discount = computeDiscount(coupon, course.price);
    return { success: true, discount, finalPrice: course.price - discount };
  } catch (err: any) {
    return { success: false, error: err.message || "حدث خطأ أثناء فحص الكود" };
  }
}

/** Redeem a full-access activation code. */
export async function redeemFullAccessCode(courseId: string, code: string) {
  try {
    const user = await requireUser();
    if (!courseId || !code) return { success: false, error: "بيانات ناقصة" };
    const admin = createAdminClient();
    await getCourse(admin, courseId);
    const coupon = await getValidCoupon(admin, code, courseId);
    if (coupon.discount_type !== "full_access") {
      return { success: false, error: "هذا الكود غير صالح للتفعيل المباشر" };
    }
    await incrementCoupon(admin, coupon);
    await enroll(admin, user.id, courseId);
    void invalidateMyCoursesCache(user.id).catch(() => {});
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "حدث خطأ غير متوقع" };
  }
}

/** Pay from the platform wallet: balance is checked and deducted server-side. */
export async function purchaseWithWallet(courseId: string, couponCode?: string) {
  try {
    const user = await requireUser();
    if (!courseId) return { success: false, error: "بيانات ناقصة" };
    const admin = createAdminClient();
    const course = await getCourse(admin, courseId);

    let coupon: any = null;
    let discount = 0;
    if (couponCode) {
      coupon = await getValidCoupon(admin, couponCode, courseId);
      discount = computeDiscount(coupon, course.price);
    }
    const finalCost = course.price - discount;
    if (finalCost < 0) return { success: false, error: "سعر غير صالح" };

    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("wallet_balance")
      .eq("id", user.id)
      .maybeSingle();
    if (profileError || !profile) return { success: false, error: "تعذر تحميل المحفظة" };
    const balance = profile.wallet_balance || 0;
    if (balance < finalCost) return { success: false, error: "الرصيد غير كافٍ" };

    if (finalCost > 0) {
      // Optimistic-lock deduction: fails if the balance changed concurrently.
      const { data: deducted, error: deductError } = await admin
        .from("profiles")
        .update({ wallet_balance: balance - finalCost })
        .eq("id", user.id)
        .eq("wallet_balance", balance)
        .select("id");
      if (deductError || !deducted || deducted.length === 0) {
        return { success: false, error: "تعذر الخصم من المحفظة، حاول مرة أخرى" };
      }
    }

    try {
      const { data: payment, error: payError } = await admin
        .from("payments")
        .insert({
          user_id: user.id,
          amount_egp: finalCost,
          method: "wallet",
          status: "paid",
          processed_at: new Date().toISOString(),
          metadata: {
            type: "wallet_purchase",
            course_id: course.id,
            course_title: course.title,
            promo_used: couponCode || null,
          },
        })
        .select("id")
        .single();
      if (payError) throw payError;

      if (coupon) await incrementCoupon(admin, coupon);
      await enroll(admin, user.id, courseId);
      void invalidateMyCoursesCache(user.id).catch(() => {});
      return { success: true, paymentId: payment.id, newBalance: balance - finalCost };
    } catch (inner: any) {
      // Refund the wallet deduction if enrollment/payment recording failed.
      if (finalCost > 0) {
        await admin
          .from("profiles")
          .update({ wallet_balance: balance })
          .eq("id", user.id)
          .eq("wallet_balance", balance - finalCost);
      }
      throw inner;
    }
  } catch (err: any) {
    return { success: false, error: err.message || "حدث خطأ غير متوقع" };
  }
}

/** Submit a manual payment (e.g. Vodafone Cash) for admin review. */
export async function submitManualPayment(input: {
  courseId: string;
  couponCode?: string;
  method: string;
  senderName: string;
  senderPhone: string;
  screenshotUrl?: string | null;
}) {
  try {
    const user = await requireUser();
    if (!input.courseId || !input.senderName || !input.senderPhone) {
      return { success: false, error: "بيانات ناقصة" };
    }
    const admin = createAdminClient();
    const course = await getCourse(admin, input.courseId);

    let coupon: any = null;
    let discount = 0;
    if (input.couponCode) {
      coupon = await getValidCoupon(admin, input.couponCode, input.courseId);
      discount = computeDiscount(coupon, course.price);
    }
    const amount = course.price - discount;

    const { data: payment, error } = await admin
      .from("payments")
      .insert({
        user_id: user.id,
        amount_egp: amount,
        method: input.method === "wallet" ? "vodafone_cash" : "card",
        status: "pending",
        metadata: {
          sender_name: input.senderName,
          sender_phone: input.senderPhone,
          screenshot_url: input.screenshotUrl || null,
          course_id: course.id,
          course_title: course.title,
          promo_used: input.couponCode || null,
        },
      })
      .select("id")
      .single();
    if (error) throw error;

    if (coupon) await incrementCoupon(admin, coupon);
    return { success: true, paymentId: payment.id };
  } catch (err: any) {
    return { success: false, error: err.message || "حدث خطأ غير متوقع" };
  }
}

/**
 * Invalidates the student's My Courses Redis cache after a successful purchase.
 * Called from the checkout client component after enrollment is confirmed.
 */
export async function invalidateMyCoursesCacheAfterPurchase() {
  try {
    const user = await requireUser();
    await invalidateMyCoursesCache(user.id);
    return { success: true };
  } catch (err) {
    console.error("[Cache] Failed to invalidate after purchase:", err);
    return { success: false };
  }
}
