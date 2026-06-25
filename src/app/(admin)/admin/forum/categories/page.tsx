"use client";

import React, { useState, useEffect } from "react";
import { 
  ArrowRight, 
  PlusCircle, 
  Folders, 
  Trash2, 
  FileEdit, 
  FolderPlus,
  ArrowUpRight,
  Search,
  CheckCircle,
  AlertTriangle
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import Link from "next/link";
import { cn } from "@/lib/utils";

export default function AdminForumCategories() {
  const supabase = createClient();
  const [categories, setCategories] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [newCatName, setNewCatName] = useState("");
  const [newCatSlug, setNewCatSlug] = useState("");

  useEffect(() => {
    const fetchCategories = async () => {
      const { data } = await supabase
        .from("forum_categories")
        .select("*")
        .order("name");
      
      if (data) setCategories(data);
      setIsLoading(false);
    };
    fetchCategories();
  }, [supabase]);

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName || !newCatSlug) {
       toast.error("يرجى إدخال الاسم والاسم المطور");
       return;
    }

    const { data, error } = await supabase
      .from("forum_categories")
      .insert({ name: newCatName, slug: newCatSlug, icon: "📂" })
      .select()
      .single();

    if (error) {
      toast.error(error.message);
    } else {
      setCategories([...categories, data]);
      setNewCatName("");
      setNewCatSlug("");
      toast.success("تمت إضافة القسم بنجاح!");
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
         <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-8 rtl pb-20" dir="rtl">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-6 bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-200/60 dark:border-slate-800 shadow-sm relative overflow-hidden group">
         <div className="absolute top-0 right-0 w-40 h-40 bg-emerald-500/10 blur-3xl rounded-full" />
         
         <div className="text-right z-10 shrink-0">
            <Link href="/admin/forum" className="flex items-center gap-1 text-slate-400 hover:text-indigo-600 transition-all text-xs font-bold mb-4 flex-row-reverse">
               <ArrowRight className="w-3.5 h-3.5 rotate-180" />
               إدارة المنتدى
            </Link>
            <h1 className="text-3xl font-black text-slate-900 dark:text-white flex items-center gap-3">
               أقسام ووسوم المنتدى
            </h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm font-medium mt-2">
               قم بتصنيف الأسئلة وتسهيل وصول الطلاب للمعلومات الصحيحة.
            </p>
         </div>

         <div className="bg-emerald-50 dark:bg-emerald-950/30 p-5 rounded-2xl border border-emerald-100 dark:border-emerald-800/50 flex items-center gap-3 z-10">
            <Folders className="w-10 h-10 text-emerald-600" />
            <div className="text-right">
               <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">إجمالي الأقسام</p>
               <p className="text-xl font-black text-slate-900 dark:text-white tabular-nums">{categories.length}</p>
            </div>
         </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-8">
         {/* Add New Category Form */}
         <div className="lg:col-span-1">
            <form onSubmit={handleAddCategory} className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-200/60 dark:border-slate-800 shadow-lg space-y-6 text-right">
               <h3 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2 flex-row-reverse">
                  <FolderPlus className="w-5.5 h-5.5 text-indigo-500" />
                  إضافة قسم جديد
               </h3>
               
               <div className="space-y-2">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">اسم القسم</label>
                  <input
                    type="text"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="مثال: أسئلة اللغة العربية"
                    className="w-full bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 rounded-2xl py-3.5 px-5 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-right"
                  />
               </div>

               <div className="space-y-2">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">الاسم المطور (Slug)</label>
                  <input
                    type="text"
                    value={newCatSlug}
                    onChange={(e) => setNewCatSlug(e.target.value)}
                    placeholder="مثال: physics-q"
                    className="w-full bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 rounded-2xl py-3.5 px-5 text-sm font-bold text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-right"
                  />
               </div>

               <button className="w-full bg-slate-900 dark:bg-indigo-600 text-white rounded-2xl py-4 font-black shadow-lg shadow-indigo-600/20 transition-all active:scale-[0.98] flex items-center justify-center gap-2">
                  <PlusCircle className="w-5 h-5" />
                  تأكيد الإضافة
               </button>
            </form>

            <div className="mt-6 bg-amber-50 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-800/50 p-5 rounded-2xl flex items-center gap-4 flex-row-reverse">
                <AlertTriangle className="w-8 h-8 text-amber-500 shrink-0" />
                <p className="text-[10px] font-bold text-amber-900 dark:text-amber-400 text-right leading-relaxed">
                   تأكد من اختيار Slugs فريدة لتجنب حدوث أخطاء في الروابط (URLs) الخاصة بالمنشورات.
                </p>
            </div>
         </div>

         {/* Categories List */}
         <div className="lg:col-span-2">
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/60 dark:border-slate-800 shadow-xl overflow-hidden">
               <div className="p-6 border-b border-slate-50 dark:border-slate-800 flex items-center justify-between flex-row-reverse">
                  <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-widest flex items-center gap-2 flex-row-reverse">
                     <Folders className="w-4 h-4 text-emerald-500" />
                     الأقسام المتاحة حالياً
                  </h3>
                  <div className="relative group">
                     <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 group-focus-within:text-emerald-500 transition-colors" />
                     <input type="text" placeholder="ابحث..." className="bg-slate-50 dark:bg-slate-800 py-1.5 pr-8 pl-4 rounded-xl text-[10px] font-bold text-right" />
                  </div>
               </div>

               <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-slate-50 dark:bg-slate-800">
                  {categories.map((cat) => (
                    <div key={cat.id} className="bg-white dark:bg-slate-900 p-6 flex items-center justify-between group hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors">
                       <div className="flex items-center gap-4 flex-row-reverse">
                          <div className="w-12 h-12 bg-slate-50 dark:bg-slate-800 rounded-2xl flex items-center justify-center text-xl shadow-sm border border-slate-100 dark:border-slate-800 transition-transform group-hover:scale-110">
                             {cat.icon || "📂"}
                          </div>
                          <div className="text-right">
                             <h4 className="font-black text-slate-900 dark:text-white text-base mb-0.5 group-hover:text-indigo-600 transition-colors">{cat.name}</h4>
                             <p className="text-[10px] font-bold text-slate-400 font-mono">/forum?category={cat.slug}</p>
                          </div>
                       </div>
                       
                       <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-400 hover:text-indigo-600 transition-all border border-slate-100 dark:border-slate-700">
                             <FileEdit className="w-4 h-4" />
                          </button>
                          <button className="p-2 rounded-xl bg-rose-50 dark:bg-rose-900/20 text-rose-500 hover:bg-rose-500 hover:text-white transition-all border border-transparent">
                             <Trash2 className="w-4 h-4" />
                          </button>
                       </div>
                    </div>
                  ))}
               </div>
               
               {categories.length === 0 && (
                  <div className="p-20 flex flex-col items-center gap-4 text-center opacity-30">
                     <FolderPlus className="w-16 h-16" />
                     <p className="font-black text-lg">لم يتم إنشاء أي أقسام بعد.</p>
                  </div>
               )}
            </div>
         </div>
      </div>
    </div>
  );
}
