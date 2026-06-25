"use client";

import { useState, useEffect } from "react";
import { 
  Settings, 
  Save, 
  Shield, 
  Globe, 
  Smartphone, 
  MessageCircle, 
  Share, 
  UserCheck, 
  AlertCircle,
  Loader2,
  CheckCircle,
  Info
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { savePlatformSettings, getPlatformSettings } from "@/app/actions/settings";
import { PlatformResetDangerZone } from "@/components/admin/PlatformResetDangerZone";
import { resetPlatformAdmin } from "@/app/actions/admin";

export default function AdminSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("general");

  // Settings State
  const [settings, setSettings] = useState({
    platform_name: "أكاديمية مستر مسعود شوقي",
    platform_description: "المنصة التعليمية الأولى لمادة اللغة العربية",
    maintenance_mode: false,
    auto_approve_students: false,
    support_whatsapp: "",
    support_phone: "",
    support_facebook: "",
    announcement_text: "",
    announcement_active: false,
    primary_theme_color: "#F0A500",
    support_system_active: true
  });

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const res = await getPlatformSettings();

      if (!res.success) throw new Error(res.error);

      if (res.data) {
        const newSettings = { ...settings };
        res.data.forEach((item: any) => {
          if (item.key in newSettings) {
             let val = item.value;
             if (val === 'true' || val === true) val = true;
             else if (val === 'false' || val === false) val = false;
             // @ts-ignore
             newSettings[item.key] = val;
          }
        });
        setSettings(newSettings);
      }
    } catch (error) {
      console.error("Error fetching settings:", error);
      toast.error("فشل تحميل الإعدادات");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      
      const res = await savePlatformSettings(settings);

      if (!res.success) {
        console.error("Server Action Error:", res.error);
        throw new Error(res.error);
      }

      toast.success("تم حفظ جميع التغييرات بنجاح");
    } catch (error: any) {
      console.error("Error saving settings:", error);
      toast.error(error.message || "حدث خطأ أثناء حفظ الإعدادات");
    } finally {
      setSaving(false);
    }
  };

  const updateSetting = (key: string, value: any) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4">
        <Loader2 className="w-12 h-12 text-primary animate-spin" />
        <p className="text-slate-500 font-bold animate-pulse">جاري جلب إعدادات المنصة...</p>
      </div>
    );
  }

  const tabs = [
    { id: "general", label: "إعدادات عامة", icon: Globe },
    { id: "security", label: "الأمان والصيانة", icon: Shield },
    { id: "contact", label: "بيانات التواصل", icon: MessageCircle },
    { id: "students", label: "إدارة الطلاب", icon: UserCheck },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-20 rtl" dir="rtl">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1">
          <h1 className="text-3xl font-black text-slate-900 dark:text-white flex items-center gap-3">
            <div className="p-2 bg-primary text-primary rounded-2xl shadow-lg shadow-primary/20">
              <Settings className="w-8 h-8" />
            </div>
            إعدادات المنصة
          </h1>
          <p className="text-slate-500 dark:text-slate-400 font-medium">
            تحكم بكل تفاصيل موقعك التعليمي من مكان واحد
          </p>
        </div>

        <Button 
          onClick={handleSave} 
          disabled={saving}
          className="h-14 px-8 bg-primary hover:opacity-90 text-primary font-black rounded-2xl shadow-xl shadow-primary/20 transition-all hover:scale-105 active:scale-95 gap-3 border-none"
        >
          {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
          حفظ التغييرات
        </Button>
      </div>

      <div className="grid lg:grid-cols-4 gap-8">
        {/* Sidebar Tabs */}
        <div className="lg:col-span-1 space-y-2">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "w-full flex items-center gap-3 px-6 py-4 rounded-2xl font-bold text-sm transition-all duration-300 text-right",
                activeTab === tab.id 
                  ? "bg-primary text-primary shadow-lg shadow-primary/20 translate-x-1" 
                  : "bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-100 dark:border-slate-800"
              )}
            >
              <tab.icon className="w-5 h-5" />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content Area */}
        <div className="lg:col-span-3">
          <motion.div 
            key={activeTab}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden"
          >
            {/* Tab Header Decoration */}
            <div className="p-8 pb-0">
               <div className="inline-flex items-center gap-2 px-4 py-2 bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-400 font-black text-[10px] uppercase tracking-widest border border-slate-100 dark:border-slate-700">
                  <Info className="w-3.5 h-3.5" />
                  تحرير البيانات
               </div>
            </div>

            <div className="p-8 pt-6 space-y-8">
              
              {/* General Tab */}
              {activeTab === "general" && (
                <div className="space-y-6">
                  <div className="grid gap-6">
                    <div className="space-y-2">
                      <label className="text-sm font-black text-slate-700 dark:text-slate-300 mr-2">اسم المنصة</label>
                      <input 
                        type="text" 
                        value={settings.platform_name}
                        onChange={(e) => updateSetting("platform_name", e.target.value)}
                        className="w-full h-14 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl px-6 text-slate-900 dark:text-white font-bold focus:outline-none focus:ring-4 focus:ring-indigo-600/10 focus:border-indigo-600 transition-all font-cairo"
                        placeholder="أدخل اسم الموقع..."
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-black text-slate-700 dark:text-slate-300 mr-2">وصف المنصة</label>
                      <textarea 
                        rows={4}
                        value={settings.platform_description}
                        onChange={(e) => updateSetting("platform_description", e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 text-slate-900 dark:text-white font-bold focus:outline-none focus:ring-4 focus:ring-indigo-600/10 focus:border-indigo-600 transition-all no-scrollbar font-cairo"
                        placeholder="وصف مختصر للمنصة يظهر في نتائج البحث..."
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Security & Maintenance Tab */}
              {activeTab === "security" && (
                <div className="space-y-8">
                   <div className={cn(
                     "p-8 rounded-3xl border-2 transition-all duration-500",
                     settings.maintenance_mode 
                       ? "bg-rose-50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/50" 
                       : "bg-emerald-50 dark:bg-emerald-950/10 border-emerald-100 dark:border-emerald-900/30"
                   )}>
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                        <div className="flex items-center gap-5">
                           <div className={cn(
                             "w-16 h-16 rounded-[1.5rem] flex items-center justify-center transition-colors",
                             settings.maintenance_mode ? "bg-rose-600 text-white" : "bg-emerald-600 text-white"
                           )}>
                              <Shield className="w-8 h-8" />
                           </div>
                           <div>
                              <h3 className="text-xl font-black text-slate-900 dark:text-white">وضع الصيانة (Maintenance Mode)</h3>
                              <p className="text-slate-500 dark:text-slate-400 text-sm font-medium mt-1">
                                {settings.maintenance_mode 
                                  ? "الموقع مغلق حالياً أمام جميع الطلاب. المسؤلون فقط يمكنهم الدخول." 
                                  : "الموقع متاح للجميع حالياً والطلاب يمكنهم تصفح الكورسات."}
                              </p>
                           </div>
                        </div>

                        <div 
                          onClick={() => updateSetting("maintenance_mode", !settings.maintenance_mode)}
                          className={cn(
                            "relative w-24 h-12 rounded-full cursor-pointer transition-all duration-300 p-1.5",
                            settings.maintenance_mode ? "bg-rose-600" : "bg-slate-200 dark:bg-slate-700"
                          )}
                        >
                           <motion.div 
                             animate={{ x: settings.maintenance_mode ? 48 : 0 }}
                             className="w-9 h-9 bg-white rounded-full shadow-lg"
                           />
                        </div>
                      </div>
                   </div>

                   <div className="bg-amber-50 dark:bg-amber-950/10 border border-amber-200 dark:border-amber-900/50 p-6 rounded-2xl flex gap-4">
                      <AlertCircle className="w-6 h-6 text-amber-600 flex-shrink-0" />
                      <p className="text-sm font-bold text-amber-800 dark:text-amber-400 leading-relaxed">
                        تنبيه: تفعيل وضع الصيانة سيؤدي لمنع الطلاب من الوصول إلى دروسهم واختباراتهم فوراً حتى تقوم بإلغاء تفعيله مرة أخرى.
                      </p>
                   </div>

                   <PlatformResetDangerZone onConfirm={resetPlatformAdmin} />
                </div>
              )}

              {/* Contact Tab */}
              {activeTab === "contact" && (
                <div className="grid md:grid-cols-2 gap-6">
                   <div className="space-y-2">
                      <label className="text-sm font-black text-slate-700 dark:text-slate-300 flex items-center gap-2">
                        <MessageCircle className="w-4 h-4 text-emerald-500" />
                        واتساب الدعم
                      </label>
                      <input 
                        type="text" 
                        value={settings.support_whatsapp}
                        onChange={(e) => updateSetting("support_whatsapp", e.target.value)}
                        className="w-full h-14 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl px-6 text-slate-900 dark:text-white font-bold"
                        placeholder="مثال: 201111111111"
                      />
                   </div>
                   <div className="space-y-2">
                      <label className="text-sm font-black text-slate-700 dark:text-slate-300 flex items-center gap-2">
                        <Smartphone className="w-4 h-4 text-blue-500" />
                        هاتف التواصل
                      </label>
                      <input 
                        type="text" 
                        value={settings.support_phone}
                        onChange={(e) => updateSetting("support_phone", e.target.value)}
                        className="w-full h-14 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl px-6 text-slate-900 dark:text-white font-bold"
                        placeholder="رقم الموبايل..."
                      />
                   </div>
                   <div className="space-y-2 md:col-span-2">
                      <label className="text-sm font-black text-slate-700 dark:text-slate-300 flex items-center gap-2">
                        <Share className="w-4 h-4 text-indigo-600" />
                        رابط صفحة الفيسبوك (اختياري)
                      </label>
                      <input 
                        type="text" 
                        value={settings.support_facebook}
                        onChange={(e) => updateSetting("support_facebook", e.target.value)}
                        className="w-full h-14 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl px-6 text-slate-900 dark:text-white font-bold"
                        placeholder="https://facebook.com/..."
                      />
                   </div>

                   <div className="bg-slate-50 dark:bg-slate-800/40 p-6 rounded-3xl border border-slate-100 dark:border-slate-800 md:col-span-2">
                      <div className="flex items-center justify-between gap-6">
                        <div className="flex items-center gap-5">
                           <div className="w-14 h-14 bg-emerald-100 dark:bg-emerald-900 text-emerald-600 flex items-center justify-center rounded-2xl shadow-inner">
                              <MessageCircle className="w-7 h-7" />
                           </div>
                           <div>
                              <h3 className="text-lg font-black text-slate-900 dark:text-white tabular-nums">تفعيل نظام الدعم الفني</h3>
                              <p className="text-slate-500 dark:text-slate-400 text-sm font-medium mt-1">عند إغلاق هذا الخيار، ستختفي أيقونة الدعم الفني من الموقع لدى جميع الطلاب.</p>
                           </div>
                        </div>

                        <div 
                          onClick={() => updateSetting("support_system_active", !settings.support_system_active)}
                          className={cn(
                            "relative w-20 h-10 rounded-full cursor-pointer transition-all duration-300 p-1.5",
                            settings.support_system_active ? "bg-emerald-600" : "bg-slate-300 dark:bg-slate-700"
                          )}
                        >
                           <motion.div 
                             animate={{ x: settings.support_system_active ? 40 : 0 }}
                             className="w-7 h-7 bg-white rounded-full shadow-md"
                           />
                        </div>
                      </div>
                   </div>
                </div>
              )}

              {/* Students Tab */}
              {activeTab === "students" && (
                <div className="space-y-8">
                   <div className="bg-slate-50 dark:bg-slate-800/40 p-8 rounded-3xl border border-slate-100 dark:border-slate-800">
                      <div className="flex items-center justify-between gap-6">
                        <div className="flex items-center gap-5">
                           <div className="w-14 h-14 bg-indigo-100 dark:bg-indigo-900 text-indigo-600 flex items-center justify-center rounded-2xl shadow-inner">
                              <UserCheck className="w-7 h-7" />
                           </div>
                           <div>
                              <h3 className="text-lg font-black text-slate-900 dark:text-white tabular-nums">القبول التلقائي للطلاب</h3>
                              <p className="text-slate-500 dark:text-slate-400 text-sm font-medium mt-1">تفعيل هذا الخيار سيجعل كل طالب يسجل حساباً مفعلاً فوراً دون الحاجة لموافقتك اليدوية.</p>
                           </div>
                        </div>

                        <div 
                          onClick={() => updateSetting("auto_approve_students", !settings.auto_approve_students)}
                          className={cn(
                            "relative w-20 h-10 rounded-full cursor-pointer transition-all duration-300 p-1.5",
                            settings.auto_approve_students ? "bg-indigo-600" : "bg-slate-300 dark:bg-slate-700"
                          )}
                        >
                           <motion.div 
                             animate={{ x: settings.auto_approve_students ? 40 : 0 }}
                             className="w-7 h-7 bg-white rounded-full shadow-md"
                           />
                        </div>
                      </div>
                   </div>

                   <div className="p-8 bg-white dark:bg-slate-900 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-3xl text-center space-y-4">
                      <div className="w-12 h-12 bg-slate-50 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto text-slate-300">
                         <Info className="w-6 h-6" />
                      </div>
                      <div className="space-y-2">
                        <h4 className="font-black text-slate-800 dark:text-white">تعديل الصفحات العامة</h4>
                        <p className="text-[13px] text-slate-500 dark:text-slate-400 font-bold max-w-sm mx-auto leading-relaxed">
                          صفحات "عن الأكاديمية" و "سياسة الخصوصية" الآن ثابتة الأداء وسريعة التحميل. لتعديل محتواها، يرجى التواصل مع فريق البرمجة أو تعديل الملفات البرمجية مباشرة لضمان أعلى مستوى من الأداء.
                        </p>
                      </div>
                   </div>
                </div>
              )}

            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
