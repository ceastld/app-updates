import test from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.js";
import { period, readStats } from "./analytics.js";

const env = {
  STATS_PASSWORD: "fixture-only",
  STATS_ZONE_ID: "zone-for-test",
  STATS_ANALYTICS_TOKEN: "token-for-test",
};
const at = Date.parse("2026-12-27T16:00:00Z");
const hour = 3600_000;
const day = 24 * hour;
const request = (path, password = env.STATS_PASSWORD) => new Request("https://update.alinko.cc" + path, {
  headers: password ? { Authorization: "Basic " + btoa("admin:" + password) } : {},
});
const row = (time, product, status, count, sampleInterval = 1) => ({
  count, avg: { sampleInterval },
  dimensions: {
    datetimeHour: new Date(time).toISOString(),
    clientRequestPath: "/" + product + "/version.json",
    edgeResponseStatus: status,
  },
});
const response = rows => Response.json({ data: { viewer: { zones: [{ httpRequestsAdaptiveGroups: rows }] } } });

test("public JSON retains the asset response, including CORS and cache policy", async () => {
  const file = new Response("{}", { headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "public" } });
  for (const path of ["/eaclip/version.json", "/index.json", "/omnitrigger/version.json"]) {
    const req = request(path, null);
    const result = await worker.fetch(req, { ASSETS: { fetch(r) { assert.equal(r, req); return file; } } });
    assert.equal(result, file);
  }
});

test("disabled by default and both dashboard and API require authentication", async () => {
  for (const path of ["/stats/", "/stats/api"]) {
    assert.equal((await worker.fetch(request(path), {})).status, 404);
    for (const pwd of [null, "wrong-secret"]) {
      const res = await worker.fetch(request(path, pwd), env);
      assert.equal(res.status, 401);
      assert.match(res.headers.get("www-authenticate"), /^Basic /);
      assert.match(res.headers.get("cache-control"), /no-store/);
      assert.equal(res.headers.get("access-control-allow-origin"), null);
    }
  }
  const page = await worker.fetch(request("/stats/"), env);
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /更新请求统计/);
  const nonce = /<script nonce="([^"]+)"/.exec(html)[1];
  assert.ok(page.headers.get("content-security-policy").includes("nonce-" + nonce));
  for (const secret of Object.values(env)) assert.ok(!html.includes(secret));
  assert.equal((await worker.fetch(request("/"), env)).headers.get("location"), "/stats/");
  assert.equal((await worker.fetch(request("/stats/api?range=all"), env)).status, 400);
  assert.equal((await worker.fetch(request("/stats/api"), { STATS_PASSWORD: env.STATS_PASSWORD })).status, 503);
});

test("Asia/Shanghai midnight has a new partial hour and exactly 24 previous hours", async () => {
  assert.deepEqual(period("yesterday", at), { start: at - day, end: at, step: hour });
  const today = await readStats(env, "today", at, () => assert.fail("empty interval"));
  assert.deepEqual(today.buckets.map(b => b.label), ["00:00"]);
  const prev = await readStats(env, "yesterday", at, async () => response([]));
  assert.equal(prev.buckets.length, 24);
  assert.equal(prev.buckets.at(-1).label, "23:00");
  assert.equal(prev.buckets.at(-1).products.eaclip.requests, 0);
});

test("query includes only public GET manifests and counts 304 as normal without reweighting", async () => {
  const result = await readStats(env, "today", at + 2.5 * hour, async (url, opts) => {
    assert.equal(url, "https://api.cloudflare.com/client/v4/graphql");
    assert.equal(opts.redirect, "manual");
    const { variables: { zone, filter } } = JSON.parse(opts.body);
    assert.equal(zone, env.STATS_ZONE_ID);
    assert.equal(filter.requestSource, "eyeball");
    assert.equal(filter.clientRequestHttpHost, "update.alinko.cc");
    assert.equal(filter.clientRequestHttpMethodName, "GET");
    assert.equal(filter.datetime_geq, "2026-12-27T16:00:00.000Z");
    assert.equal(filter.datetime_lt, "2026-12-27T18:30:00.000Z");
    assert.ok(filter.clientRequestPath_in.includes("/eaclip/version.json"));
    assert.ok(filter.clientRequestPath_in.every(p => /^\/[a-z0-9.-]+\/version\.json$/.test(p)));
    return response([row(at, "eaclip", 304, 80, 4), row(at, "eaclip", 502, 3), row(at, "omnitrigger", 200, 8)]);
  });
  assert.equal(result.estimated, true);
  assert.equal(result.buckets.length, 3);
  assert.deepEqual(result.buckets[0].products.eaclip, { requests: 83, errors: 3 });
  assert.equal(result.buckets[0].products.omnitrigger.requests, 8);
  assert.equal(result.buckets[1].products.eaclip.requests, 0);
});

test("seven calendar days use local midnight even when crossing a year", async () => {
  const jan1 = Date.parse("2026-12-31T16:00:00Z");
  const result = await readStats(env, "7d", jan1 + hour, async () => response([
    row(jan1 - hour, "eaclip", 200, 10), row(jan1, "eaclip", 404, 1),
  ]));
  assert.equal(result.buckets.length, 7);
  assert.equal(result.buckets[0].label, "2026-12-26");
  assert.equal(result.buckets[5].products.eaclip.requests, 10);
  assert.equal(result.buckets[6].label, "2027-01-01");
  assert.equal(result.buckets[6].products.eaclip.errors, 1);
});

test("invalid, incomplete or unauthorized upstream responses never appear as zero traffic", async () => {
  for (const reply of [
    Response.json({ errors: [{ message: "denied" }] }),
    Response.json({ data: { viewer: { zones: [] } } }),
    response([row(at, "unlisted", 200, 1)]),
    response(Array(10000).fill(null)),
    Response.redirect("https://example.invalid/", 302),
    new Response(null, { status: 403 }),
  ]) {
    await assert.rejects(() => readStats(env, "today", at + hour, async () => reply));
  }
});

test("diagnostics never relay upstream identities, even for a partial response", async () => {
  const denied = async () => Response.json({
    data: { viewer: { zones: [{ httpRequestsAdaptiveGroups: [] }] } },
    errors: [{ message: "Actor private-id does not have permission for zone private-zone" }],
  });
  await assert.rejects(() => readStats(env, "today", at + hour, denied), { message: "permission" });
});
