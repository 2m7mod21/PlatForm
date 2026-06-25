"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { revalidatePath } from "next/cache";

export async function updateUserPasswordAdmin(userId: string, newPassword: string) {
  try {
    const supabase = createAdminClient();

    const { data, error } = await supabase.auth.admin.updateUserById(userId, {
      password: newPassword,
    });

    if (error) {
      console.error("Error updating password:", error);
      return { success: false, error: error.message };
    }

    revalidatePath("/admin/users");
    return { success: true };
  } catch (error: any) {
    console.error("Unexpected error updating password:", error);
    return { success: false, error: error.message || "An unexpected error occurred" };
  }
}
