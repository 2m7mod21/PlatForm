"use server";

import { createClient } from "@/lib/supabase/server";
import { assertSelfOrAdmin, verifyAdmin } from "@/lib/auth/verify-admin";
import { redis, buildCacheKey } from "@/lib/redis";
import { revalidatePath } from "next/cache";

export type WalletTransactionData = {
  id: string;
  amount: number;
  status: string;
  created_at: string;
  type: string;
  description: string;
  source: string;
  rejection_reason: string | null;
};

export type WalletCachePayload = {
  balance: number;
  transactions: WalletTransactionData[];
  fetchedAt: number;
};

export async function buildWalletKey(userId: string) {
  return buildCacheKey("student", userId, "wallet");
}

export async function getWalletDataAction(): Promise<WalletCachePayload | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return null;

  const cacheKey = await buildWalletKey(user.id);

  if (redis) {
    try {
      const cached = await redis.get<WalletCachePayload>(cacheKey);
      if (cached) {
        console.log(`🚀 [Redis] Wallet cache HIT for student: ${user.id}`);
        return cached;
      }
    } catch (err) {
      console.error("[Redis] Wallet read error:", err);
    }
  }

  console.log(`📡 [Supabase] Wallet cache MISS for student: ${user.id}. Fetching...`);

  // Fetch balance
  const { data: profile } = await supabase
    .from("profiles")
    .select("wallet_balance")
    .eq("id", user.id)
    .single();

  const balance = profile?.wallet_balance || 0;

  // Fetch transactions
  const [paymentsResult, walletTxResult] = await Promise.all([
    supabase.from("payments").select("id, amount_egp, status, created_at, metadata").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100),
    supabase.from("wallet_transactions").select("id, amount, type, description, created_at, metadata").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100)
  ]);

  const payments = paymentsResult.data || [];
  const walletTx = walletTxResult.data || [];

  const unified: WalletTransactionData[] = [
    ...payments.map((p: any) => ({
      id: p.id,
      amount: p.amount_egp,
      status: p.status,
      created_at: p.created_at,
      type: p.metadata?.type === "wallet_topup" ? "deposit" : "purchase",
      description: p.metadata?.type === "wallet_topup" ? "شحن رصيد المحفظة" : `دفع ثمن كورس: ${p.metadata?.course_title || "كورس تعليمي"}`,
      source: "payment",
      rejection_reason: p.metadata?.rejection_reason || null
    })),
    ...walletTx.map((t: any) => ({
      id: t.id,
      amount: t.amount,
      status: "paid",
      created_at: t.created_at,
      type: t.metadata?.type || t.type,
      description: t.description || (t.type === "deposit" ? "إيداع في المحفظة" : "عملية في المحفظة"),
      source: "transaction",
      rejection_reason: null
    }))
  ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const payload: WalletCachePayload = {
    balance,
    transactions: unified,
    fetchedAt: Date.now()
  };

  if (redis) {
    try {
      // Cache wallet data for 24 hours (will be manually invalidated)
      await redis.set(cacheKey, payload, { ex: 86400 });
    } catch (err) {
      console.error("[Redis] Wallet write error:", err);
    }
  }

  return payload;
}

export async function invalidateWalletCache(userId: string) {
  await assertSelfOrAdmin(userId);
  if (!redis) return;
  try {
    const cacheKey = await buildWalletKey(userId);
    await redis.del(cacheKey);
    console.log(`🗑️ Invalidated wallet cache for student: ${userId}`);
    revalidatePath("/wallet");
  } catch (error) {
    console.error("Wallet cache invalidation error:", error);
  }
}
