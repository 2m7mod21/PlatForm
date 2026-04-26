/**
 * VideoProgressStore.ts
 * ─────────────────────
 * LocalStorage-based "Continue Watching" utility.
 * Saves and restores video playback position per video ID.
 *
 * ⚠️ SECURITY NOTE (Educational Context):
 * This approach stores progress client-side only.
 * For production, sync to Supabase `lesson_progress` table instead.
 */

const PREFIX = "yt_progress_";

/**
 * Save current playback position for a given video ID.
 */
export function saveProgress(videoId: string, seconds: number): void {
  if (typeof window === "undefined" || !videoId) return;
  try {
    localStorage.setItem(`${PREFIX}${videoId}`, String(Math.floor(seconds)));
  } catch {
    // localStorage might be disabled in private browsing
  }
}

/**
 * Get saved playback position for a video ID.
 * Returns 0 if no saved position found.
 */
export function getProgress(videoId: string): number {
  if (typeof window === "undefined" || !videoId) return 0;
  try {
    const saved = localStorage.getItem(`${PREFIX}${videoId}`);
    return saved ? parseInt(saved, 10) : 0;
  } catch {
    return 0;
  }
}

/**
 * Clear saved progress for a video (e.g. when marked complete).
 */
export function clearProgress(videoId: string): void {
  if (typeof window === "undefined" || !videoId) return;
  try {
    localStorage.removeItem(`${PREFIX}${videoId}`);
  } catch {
    // ignore
  }
}

/**
 * Extract the YouTube video ID from any YouTube URL format.
 * Supports: youtu.be, youtube.com/watch, youtube.com/shorts, embed URLs.
 */
export function extractYouTubeVideoId(url: string): string {
  if (!url) return "";
  try {
    // Already an embed URL?
    const embedMatch = url.match(/youtube(?:-nocookie)?\.com\/embed\/([a-zA-Z0-9_-]{11})/);
    if (embedMatch) return embedMatch[1];

    // youtu.be short link
    const shortMatch = url.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/);
    if (shortMatch) return shortMatch[1];

    // youtube.com/watch?v=
    const watchMatch = url.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
    if (watchMatch) return watchMatch[1];

    // youtube.com/shorts/
    const shortsMatch = url.match(/\/shorts\/([a-zA-Z0-9_-]{11})/);
    if (shortsMatch) return shortsMatch[1];

    return "";
  } catch {
    return "";
  }
}

/**
 * Build a privacy-enhanced YouTube embed URL using youtube-nocookie.com.
 *
 * ⚠️ SECURITY ANALYSIS:
 * ─────────────────────
 * This method provides a custom UI layer on top of YouTube videos.
 * However, it is NOT fully secure for content protection:
 *
 * 1. VIDEO ID EXPOSURE: The YouTube video ID is visible in the network requests
 *    and can be extracted from DevTools → Network tab.
 *
 * 2. DIRECT ACCESS: Once the video ID is known, users can visit
 *    youtube.com/watch?v=VIDEO_ID directly and download normally.
 *
 * 3. SCREEN RECORDING: Any screen capture tool bypasses all protections.
 *
 * 4. BROWSER EXTENSIONS: Tools like "YouTube Video Downloader" can still
 *    detect embedded videos and offer download options.
 *
 * ✅ BETTER ALTERNATIVES for strong content protection:
 * ────────────────────────────────────────────────────
 * 1. CLOUDFLARE STREAM: Encrypted HLS with signed URLs, DRM support,
 *    domain-locked access, analytics. ~$5/1000 min stored.
 *
 * 2. VIMEO PREMIUM: Private videos with domain-locked embedding,
 *    password protection, viewer tracking, no download option.
 *
 * 3. SELF-HOSTED ENCRYPTED HLS:
 *    - Encode video with FFmpeg → HLS segments (.m3u8 + .ts files)
 *    - AES-128 encryption on segments
 *    - Serve with short-lived signed tokens (Next.js API route)
 *    - Use hls.js on the client side
 *    - Hosted on Cloudflare R2 or AWS S3 + CloudFront
 *
 * For an educational platform with paid content, option 3 is recommended.
 */
export function buildEmbedUrl(videoId: string, startSeconds = 0): string {
  if (!videoId) return "";

  const params = new URLSearchParams({
    autoplay: "1",
    controls: "0",        // Hide YouTube controls
    disablekb: "1",       // Disable keyboard shortcuts on the iframe
    rel: "0",             // No related videos
    modestbranding: "1",  // Remove YouTube logo (partially)
    iv_load_policy: "3",  // Hide video annotations
    fs: "0",              // Disable YouTube fullscreen button (we use our own)
    playsinline: "1",     // iOS inline playback
    enablejsapi: "1",     // Required for IFrame API control
    origin: typeof window !== "undefined" ? window.location.origin : "",
    start: String(startSeconds > 30 ? Math.floor(startSeconds) : 0),
  });

  // youtube-nocookie.com: Enhanced privacy embed that doesn't track users
  // unless they interact with the video, compliant with GDPR.
  return `https://www.youtube-nocookie.com/embed/${videoId}?${params.toString()}`;
}
