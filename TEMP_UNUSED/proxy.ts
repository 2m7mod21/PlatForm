import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

const publicRoutes = [
  "/",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/api/webhooks/paymob",
  "/verify",
  "/public",
  "/maintenance",
  "/about",
  "/courses",
  "/admin-login",
  "/device-limit",
];

function isPublicPath(path: string) {
  return publicRoutes.some((route) => path === route || path.startsWith(`${route}/`));
}

function hasSupabaseSessionCookie(request: NextRequest) {
  return request.cookies.getAll().some(({ name }) =>
    name.startsWith("sb-") || name.includes("supabase")
  );
}

export default async function middleware(request: NextRequest) {
  const response = NextResponse.next({
    request: { headers: request.headers },
  });

  const supabaseContextUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const supabaseContextKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

  if (!supabaseContextUrl || !supabaseContextKey) return response;

  const path = request.nextUrl.pathname;

  // ✅ FAST PATH: Skip all logic for API routes and static assets
  if (path.startsWith("/api") && !path.startsWith("/api/webhooks")) {
    return response;
  }

  response.headers.set("x-locale", "ar");

  const isPublicRoute = isPublicPath(path);
  const hasAuthCookie = hasSupabaseSessionCookie(request);

  // ✅ FAST PATH: No session cookie → redirect to login immediately (no DB call)
  if (!hasAuthCookie && !isPublicRoute) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    redirectUrl.searchParams.set("redirectTo", path);
    return NextResponse.redirect(redirectUrl);
  }

  // ✅ FAST PATH: No session cookie on public route → just return
  if (!hasAuthCookie) {
    return response;
  }

  const supabase = createServerClient(supabaseContextUrl, supabaseContextKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
          response.cookies.set(name, value);
        });
      },
    },
  });

  // ✅ CHECK CACHED PROFILE — the main performance optimization
  const cachedProfileRaw = request.cookies.get("manasa-user-profile")?.value;
  const currentDeviceId = request.cookies.get("manasa_device_id")?.value;
  const cachedDeviceCheck = request.cookies.get("manasa-device-ok")?.value;
  const cachedMaintenance = request.cookies.get("manasa-maintenance-mode")?.value;

  let profile: { role: string; approval_status: string; grade_level: string | null } | null = null;

  if (cachedProfileRaw) {
    try {
      profile = JSON.parse(decodeURIComponent(cachedProfileRaw));
    } catch {
      profile = null;
    }
  }

  const canReuseDeviceCheck = !!currentDeviceId && cachedDeviceCheck === currentDeviceId;

  // ✅ FAST PATH: If we have cached profile AND device is verified → skip ALL DB calls
  const needsProfileFetch = !profile || path === "/pending-approval";
  const needsDeviceFetch = profile?.role === "student" && !canReuseDeviceCheck;

  let user: { id: string } | null = null;
  let deviceIds: string[] = [];

  if (needsProfileFetch || needsDeviceFetch) {
    // Only call getUser when we actually need fresh data
    const { data: { user: authUser } } = await supabase.auth.getUser();

    if (!authUser) {
      if (!isPublicRoute) {
        const redirectUrl = request.nextUrl.clone();
        redirectUrl.pathname = "/login";
        return NextResponse.redirect(redirectUrl);
      }
      return response;
    }
    user = authUser;

    // Fetch only what's needed in parallel
    const [profileRes, maintRes, devicesRes] = await Promise.all([
      needsProfileFetch
        ? supabase.from("profiles").select("role, approval_status, grade_level").eq("id", authUser.id).single()
        : Promise.resolve({ data: profile, error: null }),
      !cachedMaintenance
        ? supabase.from("platform_settings").select("value").eq("key", "maintenance_mode").single()
        : Promise.resolve({ data: null, error: null }),
      needsDeviceFetch
        ? supabase.from("user_devices").select("device_id").eq("user_id", authUser.id)
        : Promise.resolve({ data: null, error: null }),
    ]);

    if (profileRes?.data) {
      profile = profileRes.data as { role: string; approval_status: string; grade_level: string | null };
      response.cookies.set("manasa-user-profile", encodeURIComponent(JSON.stringify(profile)), {
        maxAge: 600,
        path: "/",
      });
    }

    if (!cachedMaintenance && maintRes?.data) {
      const isMaintVal = (maintRes.data as { value: unknown })?.value === true || (maintRes.data as { value: unknown })?.value === "true";
      response.cookies.set("manasa-maintenance-mode", String(isMaintVal), { maxAge: 300, path: "/" });
    }

    if (needsDeviceFetch && devicesRes?.data) {
      deviceIds = (devicesRes.data as { device_id: string }[]).map((d) => d.device_id);
    }
  } else {
    // ✅ FULLY CACHED — No DB calls at all, just use auth user id from profile
    // We still need the user id for headers — but we stored it? No, let's get it cheaply
    // Actually for routing we only need profile, which we have cached. Skip getUser entirely.
    user = { id: "cached" }; // We don't need the real ID for routing decisions
  }

  if (!profile) return response;

  // MAINTENANCE CHECK
  const isMaintenance = request.cookies.get("manasa-maintenance-mode")?.value === "true"
    || response.cookies.get("manasa-maintenance-mode")?.value === "true";

  if (!isMaintenance && path === "/maintenance") {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/";
    return NextResponse.redirect(redirectUrl);
  }

  if (isMaintenance) {
    if (path.startsWith("/maintenance") || path.startsWith("/admin-login") || path.startsWith("/login") || path.startsWith("/api")) {
      return response;
    }
    const isAdmin = profile.role === "admin" || profile.role === "super_admin";
    if (!isAdmin) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/maintenance";
      return NextResponse.redirect(redirectUrl);
    }
  }

  const isAdmin = profile.role === "admin" || profile.role === "super_admin";

  // DEVICE CHECK (Students only, skip if already verified)
  if (profile.role === "student" && !canReuseDeviceCheck && !path.startsWith("/device-limit") && path !== "/pending-approval") {
    const isRegistered = currentDeviceId ? deviceIds.includes(currentDeviceId) : false;
    if (!isRegistered && deviceIds.length >= 2) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/device-limit";
      const redirectResponse = NextResponse.redirect(redirectUrl);
      redirectResponse.cookies.set("manasa-user-profile", encodeURIComponent(JSON.stringify(profile)), { maxAge: 600 });
      return redirectResponse;
    }
    if (currentDeviceId && isRegistered) {
      // Cache device check for 60s to skip device DB query on next navigation
      response.cookies.set("manasa-device-ok", currentDeviceId, { maxAge: 60, path: "/" });
    }
  }

  // APPROVAL & ROUTING
  const isPendingApproval = ["pending", "pending_verification"].includes(profile.approval_status);
  const isApproved = ["approved", "active"].includes(profile.approval_status);

  if (profile.role === "student" && (isPendingApproval || !isApproved) && path !== "/pending-approval") {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/pending-approval";
    redirectUrl.search = "";
    return NextResponse.redirect(redirectUrl);
  }

  const role = profile.role;

  if (role === "student" && (path.startsWith("/admin") || path.startsWith("/studio") || path.startsWith("/parent"))) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  if (isAdmin && (path.startsWith("/dashboard") || path.startsWith("/courses") || path.startsWith("/studio") || path.startsWith("/parent") || path === "/")) {
    return NextResponse.redirect(new URL("/admin", request.url));
  }

  if (path.startsWith("/admin") && !path.startsWith("/admin-login") && !isAdmin) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  if (path.startsWith("/studio") && role !== "instructor" && !isAdmin) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  if (path.startsWith("/parent") && role !== "parent" && !isAdmin) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  if ((path === "/login" || path === "/register" || path === "/" || path === "/admin-login") && !request.nextUrl.searchParams.has("logout")) {
    const dest = isAdmin ? "/admin" : role === "parent" ? "/parent/dashboard" : "/dashboard";
    return NextResponse.redirect(new URL(dest, request.url));
  }

  // SET HEADERS FOR DOWNSTREAM
  if (user?.id && user.id !== "cached") {
    response.headers.set("x-user-id", user.id);
  }
  response.headers.set("x-user-role", profile.role || "student");
  if (profile.grade_level) {
    response.headers.set("x-user-grade", encodeURIComponent(profile.grade_level));
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sw\\.js|manifest\\.json|manifest\\.webmanifest|workbox-.*|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
