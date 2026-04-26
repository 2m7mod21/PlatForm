"use client";

import React from "react";
import { PlusCircle, Search, BarChart3, Trophy, Layers } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

interface ForumSidebarProps {
  categories: Array<{ id: string; name: string; slug: string; icon?: string | null }>;
  activeCategory?: string;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  onCategoryChange?: (categoryId: string) => void;
  questionCount?: number;
  answeredCount?: number;
  showComposeLink?: boolean;
}

export function ForumSidebar({
  categories,
  activeCategory,
  searchValue,
  onSearchChange,
  onCategoryChange,
  questionCount = 0,
  answeredCount = 0,
  showComposeLink = true,
}: ForumSidebarProps) {
  return (
    <div className="space-y-6 rtl" dir="rtl">
      {showComposeLink ? (
        <Link
          href="/forum/ask"
          className="flex items-center justify-center gap-2 rounded-3xl bg-[var(--primary)] px-5 py-4 text-sm font-black text-[var(--primary-foreground)] shadow-xl shadow-[var(--primary-glow)]/20 transition hover:opacity-90"
        >
          <PlusCircle className="h-5 w-5" />
          اطرح سؤالًا جديدًا
        </Link>
      ) : null}

      <div className="relative overflow-hidden rounded-3xl border border-slate-200/60 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="absolute top-0 right-0 h-24 w-24 rounded-full bg-indigo-500/5 blur-3xl" />
        <h3 className="relative z-10 mb-4 flex items-center gap-2 text-xs font-black uppercase tracking-widest text-slate-400">
          <Search className="h-3.5 w-3.5 text-indigo-500" />
          البحث عن إجابة
        </h3>
        <div className="group relative z-10">
          <input
            type="text"
            value={searchValue || ""}
            onChange={(event) => onSearchChange?.(event.target.value)}
            placeholder="ابحث في الأسئلة..."
            className="w-full rounded-2xl border border-slate-100 bg-slate-50 py-3.5 pr-11 pl-4 text-right text-sm font-bold text-slate-900 transition-all focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-800 dark:bg-slate-800 dark:text-white"
          />
          <Search className="absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 transition-colors group-focus-within:text-indigo-500" />
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200/60 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-4 flex items-center gap-2 text-xs font-black uppercase tracking-widest text-slate-400">
          <Layers className="h-3.5 w-3.5 text-emerald-500" />
          الأقسام المتاحة
        </h3>
        <div className="space-y-2">
          {categories.map((cat) => {
            const isActive = activeCategory === cat.id;
            const cardClassName = cn(
              "flex w-full items-center justify-between rounded-2xl border p-3 transition-all group flex-row-reverse",
              isActive
                ? "border-indigo-100 bg-indigo-50 shadow-sm dark:border-indigo-800 dark:bg-indigo-900/20"
                : "border-transparent hover:border-slate-100 hover:bg-slate-50 dark:hover:border-slate-700 dark:hover:bg-slate-800",
            );

            const cardContent = (
              <>
                <div className="flex items-center gap-3 flex-row-reverse">
                  <span className="text-lg transition-transform group-hover:scale-110">{cat.icon || "📚"}</span>
                  <span
                    className={cn(
                      "text-sm font-black transition-colors",
                      isActive ? "text-indigo-600 dark:text-indigo-400" : "text-slate-700 dark:text-slate-300",
                    )}
                  >
                    {cat.name}
                  </span>
                </div>
                <span
                  className={cn(
                    "rounded-lg px-2 py-0.5 text-[10px] font-black whitespace-nowrap",
                    isActive ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-400 dark:bg-slate-800",
                  )}
                >
                  {isActive ? "نشط حاليًا" : "قسم"}
                </span>
              </>
            );

            return onCategoryChange ? (
              <button key={cat.id} type="button" onClick={() => onCategoryChange(cat.id)} className={cardClassName}>
                {cardContent}
              </button>
            ) : (
              <Link key={cat.id} href={cat.id === "all" ? "/forum" : `/forum?category=${cat.slug}`} className={cardClassName}>
                {cardContent}
              </Link>
            );
          })}
        </div>
      </div>

      <div className="group relative overflow-hidden rounded-3xl bg-slate-900 p-8 text-white shadow-xl">
        <div className="absolute top-0 left-0 h-full w-full bg-indigo-600/10 opacity-0 transition-opacity group-hover:opacity-100" />
        <h3 className="relative z-10 flex items-center gap-2 text-xs font-black uppercase tracking-widest text-slate-400">
          <BarChart3 className="h-4 w-4 text-indigo-400" />
          نشاط المنتدى
        </h3>

        <div className="relative z-10 mt-6 grid grid-cols-2 gap-4">
          <div className="rounded-2xl border border-white/5 bg-white/5 p-4 text-center">
            <span className="block text-2xl font-black tabular-nums">{questionCount}</span>
            <span className="mt-1 block text-[9px] font-black uppercase tracking-widest text-indigo-400">سؤال ظاهر</span>
          </div>
          <div className="rounded-2xl border border-white/5 bg-white/5 p-4 text-center">
            <span className="block text-2xl font-black tabular-nums">{answeredCount}</span>
            <span className="mt-1 block text-[9px] font-black uppercase tracking-widest text-emerald-400">تم الرد</span>
          </div>
        </div>

        <div className="relative z-10 mt-4 border-t border-white/10 pt-4">
          <div className="flex items-center justify-between flex-row-reverse">
            <div className="flex items-center gap-2 flex-row-reverse">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-500/20">
                <Trophy className="h-4 w-4 text-amber-500" />
              </div>
              <span className="text-[11px] font-black text-slate-300">الردود تظهر مباشرة داخل القائمة</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
