"use client";

import { useReportWebVitals } from "next/web-vitals";

export type StoredWebVital = {
  id: string;
  name: string;
  value: number;
  delta: number;
  rating: string;
  path: string;
  timestamp: number;
};

const STORAGE_KEY = "manasa:web-vitals";
const MAX_ENTRIES = 120;

function readVitals(): StoredWebVital[] {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredWebVital[]) : [];
  } catch {
    return [];
  }
}

function writeVitals(vitals: StoredWebVital[]) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(vitals.slice(0, MAX_ENTRIES)));
    window.dispatchEvent(new CustomEvent("manasa:web-vitals-updated"));
  } catch {
    // Ignore storage errors.
  }
}

export default function WebVitalsTracker() {
  useReportWebVitals((metric) => {
    const nextEntry: StoredWebVital = {
      id: metric.id,
      name: metric.name,
      value: metric.value,
      delta: metric.delta,
      rating: metric.rating,
      path: typeof window !== "undefined" ? window.location.pathname : "/",
      timestamp: Date.now(),
    };

    const existing = readVitals().filter((entry) => entry.id !== metric.id);
    writeVitals([nextEntry, ...existing]);
  });

  return null;
}

export function getStoredWebVitals() {
  return readVitals();
}
