import { createHash, timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";
import { period, readStats, StatsError } from "./analytics.js";

const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "X-Robots-Tag": "noindex, nofollow",
};

function authenticated(request, digest) {
  if (typeof digest !== "string" || !/^[a-f0-9]{64}$/.test(digest)) return false;
  const match = /^Bearer ([a-f0-9]{64})$/.exec(request.headers.get("Authorization") || "");
  if (!match) return false;
  // Alinko authenticates administrators. Only its backend holds the raw token.
  const actual = createHash("sha256").update(match[1], "utf8").digest();
  return timingSafeEqual(actual, Buffer.from(digest, "hex"));
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (!["/", "/stats", "/stats/", "/stats/api"].includes(path)) {
      return env.ASSETS.fetch(request);
    }
    if (url.protocol !== "https:" && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
      return new Response("HTTPS required", { status: 403, headers });
    }
    if (request.method !== "GET") {
      return new Response(null, { status: 405, headers: { ...headers, Allow: "GET" } });
    }
    if (path !== "/stats/api") {
      return new Response(null, {
        status: 302,
        headers: { ...headers, Location: "https://alinko.cc/admin?panel=updates" },
      });
    }
    if (!authenticated(request, env.STATS_SERVICE_SHA256)) {
      return Response.json({ error: "服务认证失败" }, { status: 401, headers });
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
