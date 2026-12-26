"use server";

import { createClient } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/lib/supabase/server";

export async function incrementCouponUsage(code: string) {
  try {
    if (!code) return { success: false, error: "No code provided" };

    // Only a signed-in user (in a real checkout flow) may consume a coupon.
    const supabase = await createServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { success: false, error: "Unauthorized" };

    // Initialize Admin client server-side
    const supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    );
    
    // 1. Get the current used_count to increment it safely
    const { data: coupon, error: fetchError } = await supabaseAdmin
      .from('coupons')
      .select('id, used_count, max_uses, expires_at')
      .eq('code', code.trim().toUpperCase())
      .single();
      
    if (fetchError || !coupon) {
       console.error("Coupon fetch error:", fetchError);
       return { success: false, error: "Coupon not found" };
    }
    
    if (coupon.max_uses && (coupon.used_count || 0) >= coupon.max_uses) {
      return { success: false, error: "Coupon usage limit reached" };
    }
    if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) {
      return { success: false, error: "Coupon expired" };
    }

    // 2. Increment securely
    const { error: updateError } = await supabaseAdmin
      .from('coupons')
      .update({ used_count: (coupon.used_count || 0) + 1 })
      .eq('id', coupon.id);
      
    if (updateError) {
      console.error("Coupon increment error:", updateError);
      return { success: false, error: updateError.message };
    }
    
    return { success: true };
  } catch (error: any) {
    console.error("Increment action error:", error);
    return { success: false, error: error.message };
  }
}
