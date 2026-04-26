"use client";

import { useState, useEffect } from "react";
import {
  Smartphone,
  Monitor,
  Laptop,
  Trash2,
  Loader2,
  Shield,
  ShieldCheck,
  Wifi,
  WifiOff,
  TabletSmartphone,
  AlertCircle,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

export type DeviceItem = {
  id: string;
  device_id: string;
  device_name: string | null;
  last_seen: string;
};

type ConnectedDevicesPanelProps = {
  devices: DeviceItem[];
  maxDevices?: number;
  isDeletingDevice: string | null;
  onRemove: (id: string) => void;
};

function getDeviceType(deviceName: string | null): "mobile" | "tablet" | "laptop" | "desktop" {
  const name = (deviceName || "").toLowerCase();
  if (name.includes("iphone") || name.includes("android") || name.includes("mobile")) return "mobile";
  if (name.includes("ipad") || name.includes("tablet")) return "tablet";
  if (name.includes("macbook") || name.includes("laptop") || name.includes("notebook")) return "laptop";
  return "desktop";
}

function DeviceIcon({ type, className }: { type: "mobile" | "tablet" | "laptop" | "desktop"; className?: string }) {
  switch (type) {
    case "mobile":
      return <Smartphone className={className} />;
    case "tablet":
      return <TabletSmartphone className={className} />;
    case "laptop":
      return <Laptop className={className} />;
    default:
      return <Monitor className={className} />;
  }
}

function getDeviceLabel(deviceName: string | null): string {
  const name = (deviceName || "").toLowerCase();
  if (name.includes("iphone")) return "iPhone";
  if (name.includes("ipad")) return "iPad";
  if (name.includes("android")) return "Android";
  if (name.includes("macbook")) return "MacBook";
  if (name.includes("windows")) return "Windows PC";
  if (name.includes("mac")) return "Mac";
  if (name.includes("linux")) return "Linux";
  if (name.includes("mobile")) return "جهاز محمول";
  if (name.includes("tablet")) return "تابلت";
  if (name.includes("laptop")) return "لابتوب";
  return "جهاز سطح مكتب";
}

function isRecentlyActive(lastSeen: string): boolean {
  const diffMs = Date.now() - new Date(lastSeen).getTime();
  return diffMs < 1000 * 60 * 30; // active in last 30 minutes
}

export function ConnectedDevicesPanel({
  devices,
  maxDevices = 2,
  isDeletingDevice,
  onRemove,
}: ConnectedDevicesPanelProps) {
  const [currentDeviceId, setCurrentDeviceId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setCurrentDeviceId(localStorage.getItem("manasa_device_id"));
    }
  }, []);

  const usagePercent = Math.min(100, Math.round((devices.length / maxDevices) * 100));
  const isFull = devices.length >= maxDevices;
  const usageColor = isFull
    ? "text-rose-500"
    : devices.length >= maxDevices - 1
    ? "text-amber-500"
    : "text-emerald-500";
  const barColor = isFull
    ? "bg-rose-500"
    : devices.length >= maxDevices - 1
    ? "bg-amber-400"
    : "bg-emerald-500";

  return (
    <div className="bg-[var(--card)] rounded-[2rem] border-2 border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-6 pt-6 pb-4 flex items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800/60">
        <div className="flex flex-col gap-1">
          {/* Usage bar */}
          <div className="flex items-center gap-2 mt-1">
            <div className="h-1.5 w-28 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${usagePercent}%` }}
                transition={{ duration: 1, ease: "circOut" }}
                className={cn("h-full rounded-full", barColor)}
              />
            </div>
            <span className={cn("text-[10px] font-black tabular-nums", usageColor)}>
              {devices.length}/{maxDevices} جهاز
            </span>
          </div>
          {isFull && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-1.5 text-[10px] text-rose-500 font-bold"
            >
              <AlertCircle className="w-3 h-3" />
              <span>وصلت للحد الأقصى — احذف جهازاً لإضافة جديد</span>
            </motion.div>
          )}
        </div>
        <div className="text-right">
          <h3 className="font-black text-lg text-slate-950 dark:text-white leading-tight">الأجهزة المتصلة</h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
            يمكنك الدخول من {maxDevices} أجهزة بحد أقصى
          </p>
        </div>
        <div className="w-11 h-11 rounded-2xl bg-indigo-50 dark:bg-indigo-900/20 flex items-center justify-center shrink-0">
          {isFull ? (
            <Shield className="w-5 h-5 text-rose-500" />
          ) : (
            <ShieldCheck className="w-5 h-5 text-indigo-500 dark:text-indigo-400" />
          )}
        </div>
      </div>

      {/* Device List */}
      <div className="p-5 space-y-3">
        <AnimatePresence mode="popLayout">
          {devices.length > 0 ? (
            devices.map((device, index) => {
              const isCurrent = device.device_id === currentDeviceId;
              const deviceType = getDeviceType(device.device_name);
              const isOnline = isRecentlyActive(device.last_seen);
              const label = getDeviceLabel(device.device_name);
              const isDeleting = isDeletingDevice === device.id;

              return (
                <motion.div
                  key={device.id}
                  layout
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20, scale: 0.95 }}
                  transition={{ delay: index * 0.06, duration: 0.3 }}
                  className={cn(
                    "group relative flex items-center gap-4 p-4 rounded-2xl border-2 transition-all duration-200",
                    isCurrent
                      ? "bg-indigo-50/60 dark:bg-indigo-900/10 border-indigo-200 dark:border-indigo-800/60"
                      : "bg-slate-50 dark:bg-slate-800/40 border-slate-100 dark:border-slate-800 hover:border-slate-200 dark:hover:border-slate-700"
                  )}
                >
                  {/* Device Icon */}
                  <div
                    className={cn(
                      "w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-sm",
                      isCurrent
                        ? "bg-indigo-100 dark:bg-indigo-900/40"
                        : "bg-white dark:bg-slate-900"
                    )}
                  >
                    <DeviceIcon
                      type={deviceType}
                      className={cn(
                        "w-6 h-6",
                        isCurrent ? "text-indigo-600 dark:text-indigo-400" : "text-slate-400 dark:text-slate-500"
                      )}
                    />
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0 text-right">
                    <div className="flex items-center justify-end gap-2 flex-wrap">
                      <p className="text-sm font-black text-slate-950 dark:text-white truncate">
                        {label}
                      </p>
                      {isCurrent && (
                        <span className="text-[9px] font-black bg-indigo-500 text-white px-2 py-0.5 rounded-full shrink-0">
                          هذا الجهاز
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-2 mt-1.5">
                      {/* Online status */}
                      <span
                        className={cn(
                          "flex items-center gap-1 text-[9px] font-bold",
                          isOnline ? "text-emerald-500" : "text-slate-400"
                        )}
                      >
                        {isOnline ? (
                          <><Wifi className="w-2.5 h-2.5" /><span>نشط الآن</span></>
                        ) : (
                          <><WifiOff className="w-2.5 h-2.5" /><span>غير نشط</span></>
                        )}
                      </span>

                      <span className="w-px h-3 bg-slate-200 dark:bg-slate-700" />

                      <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium" dir="rtl">
                        آخر ظهور:{" "}
                        <span className="font-bold text-slate-700 dark:text-slate-300">
                          {new Date(device.last_seen).toLocaleDateString("ar-EG", {
                            day: "numeric",
                            month: "short",
                          })}{" "}
                          —{" "}
                          {new Date(device.last_seen).toLocaleTimeString("ar-EG", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </p>
                    </div>

                    {/* Device name subtle text */}
                    {device.device_name && (
                      <p
                        className="text-[9px] text-slate-400 dark:text-slate-600 mt-0.5 truncate font-mono opacity-0 group-hover:opacity-100 transition-opacity"
                        dir="ltr"
                      >
                        {device.device_name.length > 40
                          ? device.device_name.substring(0, 40) + "..."
                          : device.device_name}
                      </p>
                    )}
                  </div>

                  {/* Delete Button */}
                  <button
                    onClick={() => !isCurrent && onRemove(device.id)}
                    disabled={isDeleting || isCurrent}
                    className={cn(
                      "w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-200 active:scale-95 disabled:opacity-50 shrink-0",
                      isCurrent 
                        ? "bg-slate-100 dark:bg-slate-800 text-slate-300 cursor-not-allowed"
                        : "bg-rose-50 dark:bg-rose-900/20 text-rose-400 hover:bg-rose-500 hover:text-white hover:shadow-lg hover:shadow-rose-500/30"
                    )}
                    title={isCurrent ? "لا يمكن إزالة الجهاز الحالي من هنا" : "إزالة هذا الجهاز"}
                  >
                    {isDeleting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                  </button>
                </motion.div>
              );
            })
          ) : (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="py-10 text-center bg-slate-50 dark:bg-slate-800/30 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800"
            >
              <Monitor className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
              <p className="text-xs text-slate-400 dark:text-slate-500 font-bold">لا توجد أجهزة مسجلة حاليًا</p>
              <p className="text-[10px] text-slate-300 dark:text-slate-600 mt-1">
                سيظهر جهازك تلقائيًا عند تسجيل الدخول
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Empty slots */}
      {devices.length < maxDevices && devices.length > 0 && (
        <div className="px-5 pb-5 space-y-2">
          {Array.from({ length: maxDevices - devices.length }).map((_, i) => (
            <div
              key={`empty-${i}`}
              className="flex items-center gap-3 p-3 rounded-xl border-2 border-dashed border-slate-100 dark:border-slate-800/60"
            >
              <div className="w-8 h-8 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center justify-center">
                <Monitor className="w-4 h-4 text-slate-200 dark:text-slate-700" />
              </div>
              <p className="text-[10px] text-slate-300 dark:text-slate-600 font-bold">
                فتحة متاحة — يمكنك الدخول من جهاز إضافي
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
