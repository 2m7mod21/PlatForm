"use client";

import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";

const DEVICE_ID_KEY = "manasa_device_id";
const HEARTBEAT_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

/**
 * Generates or retrieves a persistent device fingerprint stored in localStorage.
 */
export function getOrCreateDeviceId(): string {
  if (typeof window === "undefined") return "";
  const existing = localStorage.getItem(DEVICE_ID_KEY);
  let deviceId = existing;
  
  if (!existing) {
    // Generate a random UUID-style device ID
    deviceId =
      "device-" +
      Math.random().toString(36).substring(2, 10) +
      "-" +
      Math.random().toString(36).substring(2, 10) +
      "-" +
      Date.now().toString(36);

    localStorage.setItem(DEVICE_ID_KEY, deviceId);
  }

  // Ensure cookie is always set for middleware
  if (deviceId && !document.cookie.includes(DEVICE_ID_KEY)) {
    document.cookie = `${DEVICE_ID_KEY}=${deviceId}; path=/; max-age=31536000; SameSite=Lax`;
  }
  
  return deviceId || "";
}

/**
 * Tries to build a human-friendly device name from the browser user agent.
 */
export function buildDeviceName(): string {
  const ua = navigator.userAgent;

  // OS detection
  let os = "Unknown OS";
  if (/iPhone/i.test(ua)) os = "iPhone";
  else if (/iPad/i.test(ua)) os = "iPad";
  else if (/Android/i.test(ua)) {
    const match = ua.match(/Android ([0-9.]+)/);
    os = match ? `Android ${match[1]}` : "Android";
  } else if (/Windows NT ([0-9.]+)/i.test(ua)) {
    const match = ua.match(/Windows NT ([0-9.]+)/);
    const versions: Record<string, string> = {
      "10.0": "Windows 11/10",
      "6.3": "Windows 8.1",
      "6.2": "Windows 8",
      "6.1": "Windows 7",
    };
    os = match ? versions[match[1]] || `Windows ${match[1]}` : "Windows";
  } else if (/Mac OS X ([0-9_]+)/i.test(ua)) {
    const match = ua.match(/Mac OS X ([0-9_]+)/i);
    os = match ? `macOS ${match[1].replace(/_/g, ".")}` : "macOS";
  } else if (/Linux/i.test(ua)) {
    os = "Linux";
  }

  // Browser detection
  let browser = "Unknown Browser";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/OPR\//i.test(ua) || /Opera/i.test(ua)) browser = "Opera";
  else if (/Chrome\/([0-9]+)/i.test(ua) && !/Chromium/i.test(ua)) {
    const match = ua.match(/Chrome\/([0-9]+)/i);
    browser = match ? `Chrome ${match[1]}` : "Chrome";
  } else if (/Firefox\/([0-9]+)/i.test(ua)) {
    const match = ua.match(/Firefox\/([0-9]+)/i);
    browser = match ? `Firefox ${match[1]}` : "Firefox";
  } else if (/Safari\/([0-9]+)/i.test(ua) && !/Chrome/i.test(ua)) {
    browser = "Safari";
  }

  return `${os} — ${browser}`;
}

/**
 * Hook that registers the current device in the `user_devices` table and
 * periodically updates its `last_seen` timestamp.
 *
 * Must be placed in a layout that is only rendered for authenticated students.
 */
export function useDeviceTracker(userId?: string | null) {
  const heartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const registeredRef = useRef(false);

  useEffect(() => {
    if (!userId) return;
    if (registeredRef.current) return;

    const supabase = createClient();

    const registerDevice = async () => {
      try {
        const deviceId = getOrCreateDeviceId();
        const deviceName = buildDeviceName();
        const now = new Date().toISOString();

        // Upsert: insert or update last_seen if device_id already exists for this user
        const { error } = await supabase.from("user_devices").upsert(
          {
            user_id: userId,
            device_id: deviceId,
            device_name: deviceName,
            last_seen: now,
          },
          {
            onConflict: "user_id,device_id",
            ignoreDuplicates: false,
          }
        );

        if (error) {
          console.warn("[DeviceTracker] Failed to register device:", error.message);
        } else {
          registeredRef.current = true;
        }
      } catch (err) {
        console.warn("[DeviceTracker] Unexpected error:", err);
      }
    };

    const updateHeartbeat = async () => {
      try {
        const deviceId = getOrCreateDeviceId();
        if (!deviceId) return;

        await supabase
          .from("user_devices")
          .update({ last_seen: new Date().toISOString() })
          .eq("user_id", userId)
          .eq("device_id", deviceId);
      } catch {
        // Silently ignore heartbeat failures
      }
    };

    void registerDevice();

    // Heartbeat: refresh last_seen every 5 minutes
    heartbeatRef.current = setInterval(() => {
      void updateHeartbeat();
    }, HEARTBEAT_INTERVAL_MS);

    return () => {
      if (heartbeatRef.current) {
        clearInterval(heartbeatRef.current);
        heartbeatRef.current = null;
      }
      registeredRef.current = false;
    };
  }, [userId]);
}
