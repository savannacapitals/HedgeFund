
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));

/**
 * Security headers sent with every response.
 * The content security policy only lets the page load code, images, frames and connections from places the site really uses.
 * If a real feature is ever blocked by it, set CSP_REPORT_ONLY=true in the hosting environment: the browser then only
 * reports problems (to /api/csp-report) instead of blocking, with no code change.
 */
function securityHeaders() {
  let supabase = "";
  let supabaseWs = "";
  try {
    const u = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || "");
    supabase = u.origin;
    supabaseWs = `wss://${u.host}`;
  } catch {
    /* not configured at build time */
  }
  const policy = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${supabase}`.trim(),
    "font-src 'self' data:",
    `connect-src 'self' ${supabase} ${supabaseWs}`.replace(/\s+/g, " ").trim(),
    `media-src 'self' blob: ${supabase}`.trim(),
    "frame-src https://www.youtube-nocookie.com https://player.vimeo.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' mailto:",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests",
    "report-uri /api/csp-report",
  ].join("; ");
  const cspName = process.env.CSP_REPORT_ONLY === "true" ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy";
  return [
    { key: cspName, value: policy },
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
    { key: "X-DNS-Prefetch-Control", value: "off" },
  ];
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingRoot: projectRoot,
  poweredByHeader: false,
  async headers() {
    // Not applied in development, where the dev server needs eval and websockets for hot reload.
    if (process.env.NODE_ENV !== "production") return [];
    return [{ source: "/:path*", headers: securityHeaders() }];
  },
};

export default nextConfig;
