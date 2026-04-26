"use client";

/**
 * YouTubePlayer.tsx
 * ─────────────────
 * A production-grade custom video player for the Manasa educational platform.
 *
 * Architecture:
 * - Loads YouTube videos via youtube-nocookie.com (privacy-first embed)
 * - Controls playback via the YouTube IFrame Player API (loaded dynamically)
 * - Renders a 100% custom UI overlay — zero YouTube branding visible
 * - Includes: watermark, right-click blocker, "continue watching", keyboard prevention
 *
 * ⚠️ See VideoProgressStore.ts for full security analysis and alternatives.
 */

import React, { useEffect, useRef, useState, useCallback, useId } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Settings,
  Loader2,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { WatermarkOverlay } from "@/components/video/WatermarkOverlay";
import { cn } from "@/lib/utils";
import {
  extractYouTubeVideoId,
  buildEmbedUrl,
  saveProgress,
  getProgress,
} from "@/components/video/VideoProgressStore";

// ─── Types ───────────────────────────────────────────────────────────────────

interface YouTubePlayerProps {
  /** Any YouTube URL format: youtu.be, youtube.com/watch, /shorts, embed */
  videoUrl: string;
  /** Called every 5 seconds with the current time in seconds */
  onProgress?: (seconds: number) => void;
  /** Called when the video ends */
  onEnded?: () => void;
  /** Called once when the real video duration is known from YouTube API */
  onDurationReady?: (durationSeconds: number) => void;
  /** Student name for watermark display */
  watermarkName?: string;
  /** Student phone/ID for watermark display */
  watermarkPhone?: string;
}

// YouTube IFrame API state codes
enum YT_STATE {
  UNSTARTED = -1,
  ENDED = 0,
  PLAYING = 1,
  PAUSED = 2,
  BUFFERING = 3,
  CUED = 5,
}

declare global {
  interface Window {
    YT: {
      Player: new (
        elementId: string,
        options: {
          videoId: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: (event: { target: YTPlayer }) => void;
            onStateChange?: (event: { data: number }) => void;
            onError?: (event: { data: number }) => void;
          };
        }
      ) => YTPlayer;
      PlayerState: Record<string, number>;
    };
    onYouTubeIframeAPIReady: () => void;
  }
}

interface YTPlayer {
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  setVolume: (volume: number) => void;
  getVolume: () => number;
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;
  setPlaybackRate: (rate: number) => void;
  getPlaybackRate: () => number;
  getVideoLoadedFraction: () => number;
  /** تعيين جودة الفيديو */
  setPlaybackQuality: (quality: string) => void;
  /** الجودة الحالية */
  getPlaybackQuality: () => string;
  /** قائمة الجودات المتاحة للفيديو */
  getAvailableQualityLevels: () => string[];
  destroy: () => void;
}

// ─── Helper ──────────────────────────────────────────────────────────────────

function formatTime(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) return "00:00";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

// ✅ YouTube IFrame API يدعم هذه السرعات فقط (الحد الأقصى 2x)
const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

// ── قائمة جودة ثابتة — YouTube API يحاول تطبيقها ويختار أقرب جودة متاحة ──
const QUALITY_OPTIONS: { value: string; label: string }[] = [
  { value: "auto",   label: "تلقائي" },
  { value: "hd1080", label: "1080p" },
  { value: "hd720",  label: "720p" },
  { value: "large",  label: "480p" },
  { value: "medium", label: "360p" },
  { value: "small",  label: "240p" },
  { value: "tiny",   label: "144p" },
];

// ─── Component ───────────────────────────────────────────────────────────────

export function YouTubePlayer({
  videoUrl,
  onProgress,
  onEnded,
  onDurationReady,
  watermarkName,
  watermarkPhone,
}: YouTubePlayerProps) {
  const durationReportedRef = React.useRef(false);
  /** تتبع هل تم التحميل الأول — بعده BUFFERING لا يعني loading حقيقي */
  const initialLoadDoneRef = React.useRef(false);
  const instanceId = useId().replace(/:/g, "");
  const iframeContainerId = `yt-player-${instanceId}`;

  const playerRef = useRef<YTPlayer | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const progressIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const uiIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const hideControlsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seekbarRef = useRef<HTMLDivElement>(null);

  const [videoId, setVideoId] = useState("");
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(100);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isEnded, setIsEnded] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  // ── جودة الفيديو ──
  const [quality, setQuality] = useState<string>("auto");
  const [showQualityMenu, setShowQualityMenu] = useState(false);
  const [showResumeToast, setShowResumeToast] = useState(false);
  const [resumeTime, setResumeTime] = useState(0);
  const [playerReady, setPlayerReady] = useState(false);
  const [hasError, setHasError] = useState(false);

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  // ─── Extract video ID when URL changes ───────────────────────────────────
  useEffect(() => {
    const id = extractYouTubeVideoId(videoUrl);
    setVideoId(id);
    // Reset state for new video
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setBuffered(0);
    setIsLoading(true);
    setIsEnded(false);
    setHasError(false);
    setPlayerReady(false);
  }, [videoUrl]);

  // ─── Load YouTube IFrame API ─────────────────────────────────────────────
  useEffect(() => {
    if (!videoId) return;

    const initPlayer = () => {
      if (!window.YT || !window.YT.Player) return;

      // Clean up existing player
      if (playerRef.current) {
        try { playerRef.current.destroy(); } catch { /* noop */ }
        playerRef.current = null;
      }

      const savedSeconds = getProgress(videoId);
      if (savedSeconds > 30) {
        setResumeTime(savedSeconds);
        setShowResumeToast(true);
        setTimeout(() => setShowResumeToast(false), 6000);
      }

      playerRef.current = new window.YT.Player(iframeContainerId, {
        videoId,
        playerVars: {
          autoplay: 1,
          controls: 0,         // إخفاء أدوات يوتيوب
          disablekb: 1,         // تعطيل مفاتيح لوحة المفاتيح
          rel: 0,               // لا فيديوهات مقترحة
          modestbranding: 1,    // إخفاء شعار YouTube (جزئياً)
          iv_load_policy: 3,    // إخفاء التعليقات والبطاقات
          fs: 0,                // تعطيل زر الملء (نستخدم زرنا الخاص)
          playsinline: 1,       // تشغيل مضمّن على iOS
          enablejsapi: 1,       // مطلوب للتحكم بالـ API
          cc_load_policy: 0,    // إخفاء الترجمة
          showinfo: 0,          // إخفاء معلومات الفيديو في الأعلى (قديم لكن لا يؤذي)
          origin: typeof window !== "undefined" ? window.location.origin : "",
          start: savedSeconds > 30 ? Math.floor(savedSeconds) : 0,
        },
        events: {
          onReady: (event) => {
            const dur = event.target.getDuration();
            setDuration(dur);
            setPlayerReady(true);
            setIsLoading(false);
            setIsPlaying(true);
            // منع حدوث loading خلال BUFFERING لاحقاً
            initialLoadDoneRef.current = true;
            if (!durationReportedRef.current && dur > 0) {
              durationReportedRef.current = true;
              onDurationReady?.(Math.round(dur));
            }
            // الجودة تُدار عبر قائمة ثابتة في QUALITY_OPTIONS
          },
          onStateChange: (event) => {
            const state = event.data;
            setIsPlaying(state === YT_STATE.PLAYING);
            // ❗ إخفاء الأسود: BUFFERING بعد التحميل الأول لا يعني loading حقيقي
            if (!initialLoadDoneRef.current) {
              setIsLoading(state === YT_STATE.BUFFERING);
            }
            setIsEnded(state === YT_STATE.ENDED);
            if (state === YT_STATE.ENDED) {
              onEnded?.();
            }
            if (state === YT_STATE.PLAYING) {
              const dur = playerRef.current?.getDuration() ?? 0;
              setDuration(dur);
              if (!durationReportedRef.current && dur > 0) {
                durationReportedRef.current = true;
                onDurationReady?.(Math.round(dur));
              }
            }
          },
          onError: () => {
            setHasError(true);
            setIsLoading(false);
          },
        },
      });
    };

    if (window.YT && window.YT.Player) {
      initPlayer();
    } else {
      // Load API script if not already present
      if (!document.getElementById("youtube-api-script")) {
        const script = document.createElement("script");
        script.id = "youtube-api-script";
        script.src = "https://www.youtube.com/iframe_api";
        script.async = true;
        document.head.appendChild(script);
      }
      window.onYouTubeIframeAPIReady = initPlayer;
    }

    return () => {
      if (playerRef.current) {
        try { playerRef.current.destroy(); } catch { /* noop */ }
        playerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId]);

  // ─── UI Polling (time + buffered) ────────────────────────────────────────
  useEffect(() => {
    if (!playerReady) return;

    uiIntervalRef.current = setInterval(() => {
      if (!playerRef.current) return;
      const ct = playerRef.current.getCurrentTime();
      const dur = playerRef.current.getDuration();
      const buf = playerRef.current.getVideoLoadedFraction() * dur;
      setCurrentTime(isFinite(ct) ? ct : 0);
      setDuration(isFinite(dur) ? dur : 0);
      setBuffered(isFinite(buf) ? buf : 0);
    }, 250);

    return () => {
      if (uiIntervalRef.current) clearInterval(uiIntervalRef.current);
    };
  }, [playerReady]);

  // ─── Progress Reporting (every 5s) ──────────────────────────────────────
  useEffect(() => {
    if (!playerReady || !videoId) return;

    progressIntervalRef.current = setInterval(() => {
      if (!playerRef.current) return;
      const ct = playerRef.current.getCurrentTime();
      if (isFinite(ct) && ct > 0) {
        saveProgress(videoId, ct);
        onProgress?.(ct);
      }
    }, 5000);

    return () => {
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
    };
  }, [playerReady, videoId, onProgress]);

  // ─── Fullscreen API sync ─────────────────────────────────────────────────
  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

  // ─── Auto-hide controls ─────────────────────────────────────────────────
  const resetHideTimer = useCallback(() => {
    setShowControls(true);
    if (hideControlsTimerRef.current) clearTimeout(hideControlsTimerRef.current);
    hideControlsTimerRef.current = setTimeout(() => {
      if (isPlaying) setShowControls(false);
    }, 3000);
  }, [isPlaying]);

  // ─── Player Controls ─────────────────────────────────────────────────────

  const togglePlay = useCallback(() => {
    if (!playerRef.current) return;
    const state = playerRef.current.getPlayerState();
    if (state === YT_STATE.PLAYING) {
      playerRef.current.pauseVideo();
    } else {
      playerRef.current.playVideo();
    }
    resetHideTimer();
  }, [resetHideTimer]);

  const handleSeek = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!seekbarRef.current || !playerRef.current || duration === 0) return;
    const rect = seekbarRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const ratio = Math.max(0, Math.min(1, clickX / rect.width));
    const seekSeconds = ratio * duration;
    playerRef.current.seekTo(seekSeconds, true);
    setCurrentTime(seekSeconds);
    resetHideTimer();
  }, [duration, resetHideTimer]);

  const handleVolumeChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const v = Number(e.target.value);
    setVolume(v);
    if (playerRef.current) {
      playerRef.current.setVolume(v);
      if (v === 0) { playerRef.current.mute(); setIsMuted(true); }
      else { playerRef.current.unMute(); setIsMuted(false); }
    }
  }, []);

  const toggleMute = useCallback(() => {
    if (!playerRef.current) return;
    if (isMuted) {
      playerRef.current.unMute();
      playerRef.current.setVolume(volume || 80);
      setIsMuted(false);
    } else {
      playerRef.current.mute();
      setIsMuted(true);
    }
  }, [isMuted, volume]);

  const toggleFullscreen = useCallback(() => {
    if (!containerRef.current) return;
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      containerRef.current.requestFullscreen();
    }
  }, []);

  const changeSpeed = useCallback((s: number) => {
    if (!playerRef.current) return;
    playerRef.current.setPlaybackRate(s);
    setSpeed(s);
    setShowSpeedMenu(false);
  }, []);

  // ── تغيير جودة الفيديو ───────────────────────────────────────────────────
  const changeQuality = useCallback((q: string) => {
    if (!playerRef.current) return;
    try {
      if (q === "auto") {
        // إعادة الضبط التلقائي عبر تعيين أعلى جودة متاحة وترك YouTube يختار
        playerRef.current.setPlaybackQuality("default");
      } else {
        playerRef.current.setPlaybackQuality(q);
      }
    } catch { /* غير مدعوم */ }
    setQuality(q);
    setShowQualityMenu(false);
  }, []);

  const replayVideo = useCallback(() => {
    if (!playerRef.current) return;
    playerRef.current.seekTo(0, true);
    playerRef.current.playVideo();
    setIsEnded(false);
  }, []);

  const skipSeconds = useCallback((secs: number) => {
    if (!playerRef.current) return;
    const newTime = Math.max(0, Math.min(duration, playerRef.current.getCurrentTime() + secs));
    playerRef.current.seekTo(newTime, true);
    resetHideTimer();
  }, [duration, resetHideTimer]);

  // ─── Keyboard handler (container-level, not iframe) ──────────────────────
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    switch (e.code) {
      case "Space": e.preventDefault(); togglePlay(); break;
      case "ArrowRight": e.preventDefault(); skipSeconds(10); break;
      case "ArrowLeft": e.preventDefault(); skipSeconds(-10); break;
      case "KeyF": e.preventDefault(); toggleFullscreen(); break;
      case "KeyM": e.preventDefault(); toggleMute(); break;
    }
  }, [togglePlay, skipSeconds, toggleFullscreen, toggleMute]);

  // ─── Error state ─────────────────────────────────────────────────────────
  if (!videoId) {
    return (
      <div className="w-full aspect-video bg-[#080B14] flex items-center justify-center rounded-2xl border border-white/5">
        <p className="text-[#8896B3] text-sm font-bold">رابط الفيديو غير صالح</p>
      </div>
    );
  }

  if (hasError) {
    return (
      <div className="w-full h-full bg-[#080B14] flex flex-col items-center justify-center gap-4">
        <div className="w-16 h-16 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-center justify-center">
          <Play className="w-8 h-8 text-red-400" />
        </div>
        <p className="text-[#8896B3] text-sm font-bold">تعذر تحميل الفيديو</p>
        <button
          onClick={() => { setHasError(false); setIsLoading(true); }}
          className="text-xs text-blue-400 hover:text-blue-300 font-black border border-blue-500/20 px-4 py-2 rounded-xl"
        >
          إعادة المحاولة
        </button>
      </div>
    );
  }

  // ─── Render ──────────────────────────────────────────────────────────────
  return (
    <div
      ref={containerRef}
      className="relative w-full h-full bg-black overflow-hidden select-none group"
      onMouseMove={resetHideTimer}
      onMouseEnter={() => setShowControls(true)}
      onMouseLeave={() => { if (isPlaying) setShowControls(false); }}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      style={{ outline: "none" }}
    >
      <style jsx global>{`
        /* ── YouTube Stealth Mode: إخفاء كامل لعناصر YouTube UI ── */
        .yt-stealth-mode iframe {
          pointer-events: none !important;
          user-select: none !important;
          border: 0 !important;
        }
        /* التأكد من إخفاء الـ iframe overflow لإخفاء الأزرار الزوايا */
        .yt-iframe-scaler {
          position: absolute;
          /* نكبّر الـ iframe بنسبة 15% في كل اتجاه لإخفاء أزرار يوتيوب */
          top: -9%;
          left: -5%;
          right: -5%;
          bottom: -9%;
          width: 110%;
          height: 118%;
          pointer-events: none;
        }
      `}</style>

      {/* ── iframe container: يظهر دائماً بعد التحميل الأول — بدون أي transition يسبب الأسود ── */}
      <div className={cn(
        "absolute inset-0 w-full h-full overflow-hidden yt-stealth-mode",
        !playerReady ? "opacity-0" : "opacity-100"
      )}>
        {/* المحاذاة: نقلّص الـ viewport لإخفاء أزرار اليوتيوب الزوايا */}
        <div className="absolute inset-0 overflow-hidden">
          <div className="yt-iframe-scaler">
            <div
              id={iframeContainerId}
              className="w-full h-full"
            />
          </div>
        </div>
      </div>

      {/* ── Corner Blocker Overlays (يغطي أزرار YouTube في الزوايا) ── */}
      {/* أعلى يمين: يغطي شعار YouTube وزر الإعدادات */}
      <div
        className="absolute top-0 right-0 w-32 h-14 z-[27] pointer-events-auto"
        onContextMenu={(e) => e.preventDefault()}
        style={{ background: 'transparent' }}
      />
      {/* أعلى يسار: يغطي عنوان الفيديو */}
      <div
        className="absolute top-0 left-0 w-48 h-14 z-[27] pointer-events-auto"
        onContextMenu={(e) => e.preventDefault()}
        style={{ background: 'transparent' }}
      />
      {/* أسفل يمين: يغطي أزرار YouTube السفلية */}
      <div
        className="absolute bottom-0 right-0 w-32 h-14 z-[27] pointer-events-auto"
        onContextMenu={(e) => e.preventDefault()}
        style={{ background: 'transparent' }}
      />

      {/* ── 🎬 Handshake Poster: يظهر فقط أثناء التحميل، لا عند الإيقاف ── */}
      <AnimatePresence>
        {(isLoading || !playerReady) && !isEnded && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.5 } }}
            className="absolute inset-0 z-[25] pointer-events-none"
          >
             <img 
               src={`https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`} 
               alt="" 
               className="w-full h-full object-cover"
               style={{ opacity: 0.35 }}
             />
             <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/10 to-black/70" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Premium Security Overlays ── */}
      
      {/* 1. Ultra-Wide Top Mask (Covers Title Area fully) */}
      <div className="absolute top-0 inset-x-0 h-20 bg-gradient-to-b from-black via-black/40 to-transparent z-[26] pointer-events-none p-6">
        <div className="flex items-center justify-between">
           <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                 <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse shadow-[0_0_15px_rgba(59,130,246,1)]" />
                 <span className="text-[11px] font-black text-white uppercase tracking-[0.3em]">Premium Secure Stream</span>
              </div>
              <div className="h-[1px] w-32 bg-gradient-to-r from-blue-500/50 to-transparent" />
           </div>
           <div className="px-4 py-1.5 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-3xl flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
              <span className="text-[9px] font-black text-emerald-400 tracking-tighter">ANTI-AD SHIELD ACTIVE</span>
           </div>
        </div>
      </div>

      {/* 2. Bottom Shroud (Covers Suggestions/More Videos) */}
      <div className="absolute bottom-0 inset-x-0 h-32 bg-gradient-to-t from-black via-black/20 to-transparent z-[21] pointer-events-none" />

      {/* 3. The Click-Shield (Interaction Blocker) */}
      <div 
        className="absolute inset-0 z-40 pointer-events-auto bg-transparent cursor-pointer"
        onClick={(e) => {
          e.stopPropagation();
          if (showSpeedMenu) { setShowSpeedMenu(false); return; }
          togglePlay();
        }}
        onContextMenu={(e) => e.preventDefault()}
        onDoubleClick={toggleFullscreen}
      />


      {/* ── Watermark (floats above everything, pointer-events:none) ── */}
      {(watermarkName || watermarkPhone) && (
        <WatermarkOverlay
          name={watermarkName || ""}
          phone={watermarkPhone || ""}
        />
      )}

      {/* ── Loading skeleton ── */}
      <AnimatePresence>
        {isLoading && (
          <motion.div
            key="loader"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-30 flex items-center justify-center bg-black/80 backdrop-blur-sm"
          >
            <div className="flex flex-col items-center gap-4">
              <div className="relative">
                <Loader2 className="w-12 h-12 animate-spin text-blue-500" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-6 h-6 bg-blue-500/20 blur-xl animate-pulse rounded-full" />
                </div>
              </div>
              <span className="text-[10px] font-black text-[#8896B3] uppercase tracking-widest animate-pulse">
                جاري تحميل الفيديو...
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Ended — replay overlay ── */}
      <AnimatePresence>
        {isEnded && (
          <motion.div
            key="ended"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/85 backdrop-blur-sm gap-6"
          >
            <div className="w-20 h-20 bg-blue-500/10 border border-blue-500/30 rounded-full flex items-center justify-center">
              <RotateCcw className="w-10 h-10 text-blue-400" />
            </div>
            <p className="text-white font-black text-lg">انتهى الفيديو</p>
            <button
              onClick={replayVideo}
              className="bg-blue-600 hover:bg-blue-500 text-white font-black h-12 px-8 rounded-2xl shadow-xl shadow-blue-500/30 transition-all hover:scale-105 active:scale-95 text-sm flex items-center gap-2 z-40"
            >
              <RotateCcw className="w-4 h-4" />
              إعادة التشغيل
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Center play/pause flash ── */}
      <AnimatePresence mode="wait">
        {showControls && !isLoading && !isEnded && (
          <motion.button
            key={isPlaying ? "pause-center" : "play-center"}
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: isPlaying ? 0 : 0.9, scale: isPlaying ? 0.8 : 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ duration: 0.2 }}
            onClick={togglePlay}
            className="absolute z-20 inset-0 flex items-center justify-center pointer-events-none"
          >
            <div className="w-20 h-20 bg-black/60 backdrop-blur-md rounded-full flex items-center justify-center border border-white/10 shadow-2xl">
              {isPlaying ? (
                <Pause className="w-9 h-9 text-white fill-white" />
              ) : (
                <Play className="w-9 h-9 text-white fill-white ms-1" />
              )}
            </div>
          </motion.button>
        )}
      </AnimatePresence>

      {/* ── Skip forward/backward click zones ── */}
      {!isLoading && !isEnded && (
        <>
          {/* Skip back -10s (right side in RTL) */}
          <button
            onClick={() => skipSeconds(-10)}
            className="absolute right-[15%] top-1/2 -translate-y-1/2 z-20 w-14 h-14 flex flex-col items-center justify-center gap-1 opacity-0 group-hover:opacity-70 hover:!opacity-100 transition-opacity text-white"
          >
            <ChevronRight className="w-5 h-5" />
            <span className="text-[9px] font-black">10ث</span>
          </button>
          {/* Skip forward +10s (left side in RTL) */}
          <button
            onClick={() => skipSeconds(10)}
            className="absolute left-[15%] top-1/2 -translate-y-1/2 z-20 w-14 h-14 flex flex-col items-center justify-center gap-1 opacity-0 group-hover:opacity-70 hover:!opacity-100 transition-opacity text-white"
          >
            <ChevronLeft className="w-5 h-5" />
            <span className="text-[9px] font-black">10ث</span>
          </button>
        </>
      )}

      {/* ── Continue Watching Toast ── */}
      <AnimatePresence>
        {showResumeToast && resumeTime > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute top-4 right-4 z-50 bg-[#0C121E]/95 border border-white/10 backdrop-blur-xl rounded-2xl px-5 py-3 flex items-center gap-3 shadow-2xl"
          >
            <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
            <span className="text-xs font-black text-white">
              استُؤنف من{" "}
              <span className="text-blue-400">{formatTime(resumeTime)}</span>
            </span>
            <button
              onClick={() => setShowResumeToast(false)}
              className="text-[#8896B3] hover:text-white transition-colors text-xs ms-2"
            >
              ✕
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ──────────────────────────────────────────────────────────── */}
      {/* CONTROLS BAR                                                 */}
      {/* ──────────────────────────────────────────────────────────── */}
      <AnimatePresence>
        {showControls && !isEnded && (
          <motion.div
            key="controls"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-x-0 bottom-0 z-40 bg-gradient-to-t from-black/95 via-black/60 to-transparent pt-16 pb-4 px-4"
            onMouseEnter={() => {
              if (hideControlsTimerRef.current) clearTimeout(hideControlsTimerRef.current);
              setShowControls(true);
            }}
          >
            {/* ── Seek Bar ── */}
            <div
              ref={seekbarRef}
              className="w-full h-1.5 bg-white/20 rounded-full cursor-pointer mb-4 relative group/seek hover:h-2.5 transition-all duration-150"
              onClick={handleSeek}
            >
              {/* Buffered */}
              <div
                className="absolute top-0 left-0 h-full bg-white/20 rounded-full transition-all duration-300"
                style={{ width: `${duration > 0 ? (buffered / duration) * 100 : 0}%` }}
              />
              {/* Played */}
              <div
                className="absolute top-0 left-0 h-full rounded-full transition-all duration-100"
                style={{
                  width: `${progressPercent}%`,
                  background: "linear-gradient(90deg, #2563eb, #60a5fa)",
                  boxShadow: "0 0 8px rgba(96, 165, 250, 0.6)",
                }}
              >
                {/* Thumb dot */}
                <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3.5 h-3.5 bg-white rounded-full shadow-lg shadow-blue-500/50 opacity-0 group-hover/seek:opacity-100 transition-opacity" />
              </div>
            </div>

            {/* ── Controls Row ── */}
            <div className="flex items-center justify-between gap-2">
              {/* Right side (RTL: primary controls) */}
              <div className="flex items-center gap-3">
                {/* Play / Pause */}
                <button
                  onClick={togglePlay}
                  className="w-9 h-9 flex items-center justify-center text-white hover:text-blue-400 transition-colors"
                  title={isPlaying ? "إيقاف مؤقت" : "تشغيل"}
                >
                  {isPlaying ? (
                    <Pause className="w-5 h-5 fill-current" />
                  ) : (
                    <Play className="w-5 h-5 fill-current ms-0.5" />
                  )}
                </button>

                {/* Volume */}
                <div className="flex items-center gap-2 group/vol">
                  <button
                    onClick={toggleMute}
                    className="w-8 h-8 flex items-center justify-center text-white hover:text-blue-400 transition-colors"
                    title={isMuted ? "إلغاء الكتم" : "كتم"}
                  >
                    {isMuted || volume === 0 ? (
                      <VolumeX className="w-4 h-4" />
                    ) : (
                      <Volume2 className="w-4 h-4" />
                    )}
                  </button>
                  <div className="w-0 overflow-hidden group-hover/vol:w-20 transition-all duration-300">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={isMuted ? 0 : volume}
                      onChange={handleVolumeChange}
                      className="w-20 h-1 appearance-none cursor-pointer accent-blue-500"
                      style={{ accentColor: "#3b82f6" }}
                    />
                  </div>
                </div>

                {/* Time */}
                <div className="text-white/70 text-[10px] font-black tabular-nums hidden sm:flex items-center gap-1">
                  <span className="text-white">{formatTime(currentTime)}</span>
                  <span>/</span>
                  <span>{formatTime(duration)}</span>
                </div>
              </div>

              {/* Left side (RTL: secondary controls) */}
              <div className="flex items-center gap-2">

                {/* ── Quality Selector (ثابت دائماً بعد تجهيز البلاير) ── */}
                {playerReady && (
                  <div className="relative">
                    <button
                      onClick={() => {
                        setShowQualityMenu((v) => !v);
                        setShowSpeedMenu(false);
                      }}
                      className="flex items-center gap-1 h-7 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 transition-colors text-white text-[10px] font-black"
                      title="جودة الفيديو"
                    >
                      {/* أيقونة جودة */}
                      <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <rect x="2" y="6" width="20" height="12" rx="2" />
                        <path d="M8 10h2M14 10h2M8 14h8" strokeLinecap="round" />
                      </svg>
                      <span>
                        {quality === "auto" ? "HD" : QUALITY_OPTIONS.find(o => o.value === quality)?.label ?? quality}
                      </span>
                    </button>
                    <AnimatePresence>
                      {showQualityMenu && (
                        <motion.div
                          initial={{ opacity: 0, y: 5, scale: 0.95 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 5, scale: 0.95 }}
                          className="absolute bottom-10 left-0 bg-[#0C121E] border border-white/10 rounded-xl overflow-hidden shadow-2xl min-w-[110px] z-50"
                        >
                          {QUALITY_OPTIONS.map((opt) => (
                            <button
                              key={opt.value}
                              onClick={() => changeQuality(opt.value)}
                              className={`w-full px-4 py-2 text-[11px] font-black text-right transition-colors flex items-center justify-between gap-2 ${
                                quality === opt.value
                                  ? "bg-blue-600 text-white"
                                  : "text-[#8896B3] hover:bg-white/5 hover:text-white"
                              }`}
                            >
                              <span>{opt.label}</span>
                              {quality === opt.value && (
                                <span className="text-[9px] opacity-80">✓</span>
                              )}
                            </button>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}

                {/* ── Playback Speed ── */}
                <div className="relative">
                  <button
                    onClick={() => {
                      setShowSpeedMenu((v) => !v);
                      setShowQualityMenu(false);
                    }}
                    className="flex items-center gap-1 h-7 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 transition-colors text-white text-[10px] font-black"
                    title="سرعة التشغيل"
                  >
                    <Settings className="w-3 h-3" />
                    <span>{speed}×</span>
                  </button>
                  <AnimatePresence>
                    {showSpeedMenu && (
                      <motion.div
                        initial={{ opacity: 0, y: 5, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 5, scale: 0.95 }}
                        className="absolute bottom-10 left-0 bg-[#0C121E] border border-white/10 rounded-xl overflow-hidden shadow-2xl min-w-[90px] z-50"
                      >
                        {SPEEDS.map((s) => (
                          <button
                            key={s}
                            onClick={() => changeSpeed(s)}
                            className={`w-full px-4 py-2 text-[11px] font-black text-right transition-colors flex items-center justify-between gap-2 ${
                              speed === s
                                ? "bg-blue-600 text-white"
                                : "text-[#8896B3] hover:bg-white/5 hover:text-white"
                            }`}
                          >
                            <span>{s}×</span>
                            {s === 4 && <span className="text-[8px] bg-orange-500/20 text-orange-400 px-1 rounded">MAX</span>}
                            {speed === s && <span className="text-[9px] opacity-70">✓</span>}
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Fullscreen */}
                <button
                  onClick={toggleFullscreen}
                  className="w-8 h-8 flex items-center justify-center text-white hover:text-blue-400 transition-colors"
                  title="ملء الشاشة"
                >
                  {isFullscreen ? (
                    <Minimize className="w-4 h-4" />
                  ) : (
                    <Maximize className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
