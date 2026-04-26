"use client";

import React, { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { WatermarkOverlay } from "@/components/video/WatermarkOverlay";
import { extractYouTubeVideoId, saveProgress, getProgress } from "@/components/video/VideoProgressStore";
import { Loader2 } from "lucide-react";

import { YT } from "@/types/youtube";


interface ProfessionalVideoPlayerProps {
  videoUrl: string;
  onProgress?: (seconds: number) => void;
  onEnded?: () => void;
  onDurationReady?: (durationSeconds: number) => void;
  watermarkName?: string;
  watermarkPhone?: string;
}

// Singleton: Load YouTube IFrame API once
let ytApiLoaded = false;
let ytApiLoading = false;
const ytApiCallbacks: (() => void)[] = [];

function loadYouTubeAPI(cb: () => void) {
  if (ytApiLoaded && window.YT?.Player) {
    cb();
    return;
  }
  ytApiCallbacks.push(cb);
  if (!ytApiLoading) {
    ytApiLoading = true;
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(tag);
    window.onYouTubeIframeAPIReady = () => {
      ytApiLoaded = true;
      ytApiCallbacks.forEach((fn) => fn());
      ytApiCallbacks.length = 0;
    };
  }
}

export function ProfessionalVideoPlayer({
  videoUrl,
  onProgress,
  onEnded,
  onDurationReady,
  watermarkName,
  watermarkPhone,
}: ProfessionalVideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<any>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [playerDivId] = useState(() => `yt-player-${Math.random().toString(36).slice(2)}`);

  // Stable refs for callbacks
  const onProgressRef = useRef(onProgress);
  const onEndedRef = useRef(onEnded);
  const onDurationReadyRef = useRef(onDurationReady);
  const durationReportedRef = useRef(false);
  useEffect(() => { onProgressRef.current = onProgress; }, [onProgress]);
  useEffect(() => { onEndedRef.current = onEnded; }, [onEnded]);
  useEffect(() => { onDurationReadyRef.current = onDurationReady; }, [onDurationReady]);

  const videoId = useMemo(() => extractYouTubeVideoId(videoUrl), [videoUrl]);

  // Destroy existing player safely
  const destroyPlayer = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (playerRef.current) {
      try {
        playerRef.current.destroy();
      } catch (_) {}
      playerRef.current = null;
    }
    setIsReady(false);
  }, []);

  // Initialize YouTube player
  const initPlayer = useCallback((vidId: string) => {
    destroyPlayer();

    if (!containerRef.current) return;

    // Create the inner div that YT replaces
    const div = document.createElement("div");
    div.id = playerDivId;
    // Clear container and append fresh div
    while (containerRef.current.firstChild) {
      containerRef.current.removeChild(containerRef.current.firstChild);
    }
    containerRef.current.appendChild(div);

    const savedTime = getProgress(vidId);

    playerRef.current = new window.YT.Player(playerDivId, {
      videoId: vidId,
      playerVars: {
        autoplay: 1,
        controls: 1,
        modestbranding: 1,
        rel: 0,
        iv_load_policy: 3,
        start: savedTime > 30 ? Math.floor(savedTime) : 0,
        enablejsapi: 1,
        origin: window.location.origin,
        playsinline: 1,
        fs: 1,
      },
      events: {
        onReady: (event: any) => {
          setIsReady(true);
          const duration = event.target.getDuration?.() || 0;
          if (duration > 0) {
            durationReportedRef.current = true;
            onDurationReadyRef.current?.(Math.round(duration));
          }

          // Track progress every 2 seconds
          intervalRef.current = setInterval(() => {
            try {
              if (!playerRef.current?.getCurrentTime) return;
              const time = playerRef.current.getCurrentTime();
              const dur = playerRef.current.getDuration?.() || 0;
              if (time > 0) {
                saveProgress(vidId, time);
                onProgressRef.current?.(time);

                // Re-report duration once we have it
                if (dur > 0 && !durationReportedRef.current) {
                  durationReportedRef.current = true;
                  onDurationReadyRef.current?.(Math.round(dur));
                }
              }
            } catch (_) {}
          }, 2000);
        },
        onStateChange: (event: any) => {
          // YT.PlayerState.ENDED = 0
          if (event.data === 0) {
            onEndedRef.current?.();
          }
        },
        onError: () => {
          setIsReady(true); // Stop spinner even on error
        },
      },
    });
  }, [playerDivId, destroyPlayer]);

  useEffect(() => {
    if (!videoId) return;

    loadYouTubeAPI(() => {
      initPlayer(videoId);
    });

    return () => {
      destroyPlayer();
    };
  }, [videoId, initPlayer, destroyPlayer]);

  if (!videoId) return null;

  return (
    <div className="relative w-full" style={{ aspectRatio: "16/9", background: "#000" }}>
      {/* YouTube player mounts here */}
      <div
        ref={containerRef}
        className="absolute inset-0 w-full h-full"
        onContextMenu={(e) => e.preventDefault()}
      >
        {/* Placeholder rendered before YT API mounts */}
        <div
          id={playerDivId}
          className="w-full h-full"
          style={{ background: "#000" }}
        />
      </div>

      {/* Top gradient to hide YT branding */}
      <div
        className="absolute top-0 left-0 w-full pointer-events-none"
        style={{
          height: "60px",
          background: "linear-gradient(to bottom, rgba(0,0,0,0.8) 0%, transparent 100%)",
          zIndex: 3,
        }}
      />

      {/* Right-side block over YT logo */}
      <div
        className="absolute top-0 right-0"
        style={{ width: "200px", height: "60px", zIndex: 4 }}
      />

      {/* Loading spinner */}
      {!isReady && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/90">
          <Loader2 className="w-10 h-10 animate-spin text-blue-500" />
        </div>
      )}

      {/* Watermark */}
      {(watermarkName || watermarkPhone) && (
        <WatermarkOverlay name={watermarkName || ""} phone={watermarkPhone || ""} />
      )}
    </div>
  );
}
