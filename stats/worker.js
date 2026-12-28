import { timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";
import { period, readStats, StatsError } from "./analytics.js";
import { renderPage } from "./ui.js";

const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "X-Robots-Tag": "noindex, nofollow",
};

function authenticated(request, password) {
  const expected = Buffer.from("Basic " + Buffer.from("admin:" + password).toString("base64"));
  const actual = Buffer.from(request.headers.get("Authorization") || "");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (!["/", "/stats", "/stats/", "/stats/api"].includes(path)) {
      return env.ASSETS.fetch(request);
    }
    if (!env.STATS_PASSWORD) return new Response("Not found", { status: 404, headers });
    if (url.protocol !== "https:" && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
      return new Response("HTTPS required", { status: 403, headers });
    }
    if (request.method !== "GET") {
      return new Response(null, { status: 405, headers: { ...headers, Allow: "GET" } });
    }
    // Challenge only below /stats/ so browsers scope credentials to this directory.
    if (path === "/" || path === "/stats") {
      return new Response(null, { status: 302, headers: { ...headers, Location: "/stats/" } });
    }
    if (!authenticated(request, env.STATS_PASSWORD)) {
      return new Response("Authentication required", {
        status: 401,
        headers: { ...headers, "WWW-Authenticate": 'Basic realm="Alinko Stats", charset="UTF-8"' },
      });
    }
    if (path === "/stats/") {
      const nonce = crypto.randomUUID().replaceAll("-", "");
      return new Response(renderPage(nonce), {
        headers: {
          ...headers,
          "Content-Type": "text/html; charset=utf-8",
          "Content-Security-Policy": `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'`,
        },
      });
    }
    const range = url.searchParams.get("range") ?? "today";
    if (!period(range, Date.now())) {
      return Response.json({ error: "日期范围无效" }, { status: 400, headers });
    }
    if (!env.STATS_ZONE_ID || !env.STATS_ANALYTICS_TOKEN) {
      return Response.json({ error: "尚未配置请求统计数据源" }, { status: 503, headers });
    }
    try {
      return Response.json(await readStats(env, range), { headers });
    } catch (err) {
      const code = err instanceof StatsError ? err.message : err?.name === "TimeoutError" ? "timeout" : "network";
      return Response.json({ error: "未能获取完整的请求统计，请稍后重试或检查数据源权限。", code },
        { status: 502, headers });
    }
  },
};
