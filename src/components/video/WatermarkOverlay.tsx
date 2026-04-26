"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";

interface WatermarkOverlayProps {
  name: string;
  phone: string;
}

/**
 * WatermarkOverlay
 * ─────────────────
 * Renders two protection layers:
 *  1. A diagonal tiled grid of the user's name + phone (very subtle, full-screen)
 *  2. A single highly-visible animated floating watermark
 *
 * Both layers use pointer-events:none so they don't interfere with player controls.
 *
 * ⚠️ This is a soft deterrent, not DRM. Determined users can still:
 * - Screen record (watermark will be visible but video still captured)
 * - Use DevTools to find the YouTube video ID
 * For real protection, use Cloudflare Stream or self-hosted HLS with token auth.
 */
export function WatermarkOverlay({ name, phone }: WatermarkOverlayProps) {
  // Floating single watermark position
  const [position, setPosition] = useState({ x: 10, y: 15 });

  useEffect(() => {
    const interval = setInterval(() => {
      const x = Math.floor(Math.random() * 70) + 5;
      const y = Math.floor(Math.random() * 70) + 5;
      setPosition({ x, y });
    }, 7000);
    return () => clearInterval(interval);
  }, []);

  if (!name && !phone) return null;

  const displayLabel = [name, phone].filter(Boolean).join(" | ");

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-[50]">
      {/* ── Layer 1: Diagonal tiled watermark grid (subtle) ── */}
      <div
        className="absolute inset-0 w-full h-full"
        style={{
          backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(
            `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="130">
              <text
                x="50%"
                y="50%"
                dominant-baseline="middle"
                text-anchor="middle"
                transform="rotate(-30, 130, 65)"
                font-family="monospace"
                font-size="11"
                font-weight="bold"
                fill="rgba(255,255,255,0.055)"
              >${displayLabel}</text>
            </svg>`
          )}")`,
          backgroundRepeat: "repeat",
          backgroundSize: "260px 130px",
        }}
      />

      {/* ── Layer 2: Single animated floating watermark (more visible) ── */}
      <motion.div
        animate={{
          left: `${position.x}%`,
          top: `${position.y}%`,
        }}
        transition={{
          duration: 5,
          ease: "easeInOut",
        }}
        className="absolute whitespace-nowrap select-none"
        style={{ zIndex: 51 }}
      >
        <motion.div
          animate={{ opacity: [0.12, 0.28, 0.12] }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          className="flex flex-col items-center justify-center bg-transparent drop-shadow-lg"
          style={{
            filter: "drop-shadow(0 1px 2px rgba(0,0,0,0.9))",
          }}
        >
          <span className="text-[11px] md:text-[13px] font-black text-white tracking-widest">
            {name}
          </span>
          {phone && (
            <span className="text-[10px] md:text-[11px] font-bold text-white/80 tracking-wider">
              {phone}
            </span>
          )}
        </motion.div>
      </motion.div>
    </div>
  );
}
