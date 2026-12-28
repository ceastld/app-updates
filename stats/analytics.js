import { isIP } from "node:net";
import catalog from "../public/index.json" with { type: "json" };

const HOUR = 3600_000;
const DAY = 24 * HOUR;
const BEIJING = 8 * HOUR;
const LIMIT = 10000;

// Admin-only diagnostics: only expose the category, never upstream messages,
// request headers, account identifiers or token values.
export class StatsError extends Error {}

function queryError(errors) {
  const msg = String(errors?.[0]?.message || "");
  const kind = /does not have permission|not authorized|access denied|forbidden/i.test(msg) ? "permission"
    : /authentication|invalid token|invalid access/i.test(msg) ? "auth"
    : /cannot request|time range|duration|too far|older than|date range/i.test(msg) ? "period"
    : /query.*limit|page size|row limit|limit of|exceeds.*limit/i.test(msg) ? "limit"
    : /rate limit|too many requests/i.test(msg) ? "rate"
    : /unknown|invalid|expected|cannot query|not supported|unavailable|not available|no such/i.test(msg) ? "schema"
    : "query";
  const field = ["clientRequestHttpHost", "clientRequestHttpMethodName", "clientRequestPath_in",
    "clientRequestPath", "datetimeHour", "datetime_geq", "datetime_lt", "requestSource",
    "sampleInterval", "edgeResponseStatus", "clientIp", "httpRequestsAdaptiveGroups", "zoneTag", "filter"]
    .find(name => msg.toLowerCase().includes(name.toLowerCase()));
  return new StatsError(field ? kind + "/" + field : kind);
}

// Reflex has a public manifest but isn't listed in the legacy catalog.
const manifests = new Map([...catalog.products, "/reflex/version.json"]
  .map(path => [path, path.split("/")[1]]));

const groups = fields => `query UpdateRequests($zone: string!, $filter: ZoneHttpRequestsAdaptiveGroupsFilter_InputObject!) {
  viewer {
    zones(filter: {zoneTag: $zone}) {
      httpRequestsAdaptiveGroups(filter: $filter, limit: ${LIMIT}) {
        avg { sampleInterval }
        ${fields}
      }
    }
  }
}`;
const requestsQuery = groups("count dimensions { datetimeHour clientRequestPath edgeResponseStatus }");
const visitorsQuery = groups("dimensions { clientIp clientRequestPath }");

async function queryRows(env, request, query, filter, signal) {
  const response = await request("https://api.cloudflare.com/client/v4/graphql", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + env.STATS_ANALYTICS_TOKEN,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, variables: { zone: env.STATS_ZONE_ID, filter } }),
    signal,
    // workerd accepts "manual" or "follow". Reject redirects via response.ok.
    redirect: "manual",
  });
  if (!response.ok) throw new StatsError("http-" + response.status);
  const { data, errors } = await response.json();
  if (errors?.length) throw queryError(errors);
  const zones = data?.viewer?.zones;
  const rows = zones?.[0]?.httpRequestsAdaptiveGroups;
  if (zones?.length !== 1 || !Array.isArray(rows)) throw new StatsError("zone");
  return rows;
}

// Only the cardinalities leave this invocation. Never log or persist addresses.
async function visitors(env, request, filter, start, until) {
  const signal = AbortSignal.timeout(9500);
  const all = new Set();
  const sets = new Map(Array.from(manifests.values(), id => [id, new Set()]));
  let sampled = false;
  async function collect(from, to, depth) {
    const rows = await queryRows(env, request, visitorsQuery, {
      ...filter, edgeResponseStatus_geq: 200, edgeResponseStatus_lt: 400,
      datetime_geq: new Date(from).toISOString(), datetime_lt: new Date(to).toISOString(),
    }, signal);
    if (rows.length >= LIMIT) {
      const mid = Math.floor((from + to) / 2000) * 1000;
      if (depth === 2 || mid <= from || mid >= to) throw new StatsError("truncated");
      // Discard incomplete pages. Union disjoint time windows, never sum distinct counts.
      await Promise.all([collect(from, mid, depth + 1), collect(mid, to, depth + 1)]);
      return;
    }
    for (const row of rows) {
      const { clientIp, clientRequestPath } = row.dimensions;
      const product = sets.get(manifests.get(clientRequestPath));
      if (!product || !isIP(clientIp) || clientIp === "0.0.0.0" || clientIp === "::") throw new StatsError("address");
      sampled ||= row.avg?.sampleInterval !== 1;
      product.add(clientIp);
      all.add(clientIp);
    }
  }
  // A week already exceeds a single page. Avoid a wasted 10,000-row round trip.
  if (until - start > DAY) {
    const mid = Math.floor((start + until) / 2000) * 1000;
    await Promise.all([collect(start, mid, 1), collect(mid, until, 1)]);
  } else {
    await collect(start, until, 0);
  }
  return { total: all.size, products: Object.fromEntries(Array.from(sets, ([id, set]) => [id, set.size])), sampled };
}

// Boundaries are instants in UTC. Only calendar arithmetic and labels use UTC+8.
export function period(range, now) {
  const midnight = Math.floor((now + BEIJING) / DAY) * DAY - BEIJING;
  if (range === "today") return { start: midnight, end: now, step: HOUR };
  if (range === "yesterday") return { start: midnight - DAY, end: midnight, step: HOUR };
  if (range === "7d") return { start: midnight - 6 * DAY, end: now, step: DAY };
  return null;
}

export async function readStats(env, range, now = Date.now(), request = fetch) {
  const { start, end, step } = period(range, now);
  const generatedAt = new Date(now).toISOString();
  const buckets = [];
  const length = range === "yesterday" ? 24 : Math.floor((end - start) / step) + 1;
  for (let index = 0; index < length; index++) {
    const t = start + index * step;
    const local = new Date(t + BEIJING).toISOString();
    const label = step === DAY ? local.slice(0, 10) : local.slice(11, 16);
    const products = Object.fromEntries(Array.from(manifests.values(),
      name => [name, { requests: 0, errors: 0 }]));
    buckets.push({ label, products });
  }
  const result = { range, generatedAt, buckets, estimated: false };
  const until = Math.floor(end / 1000) * 1000;
  if (until <= start) return result;

  const filter = {
    requestSource: "eyeball",
    clientRequestHttpHost: "update.alinko.cc",
    clientRequestHttpMethodName: "GET",
    clientRequestPath_in: Array.from(manifests.keys()),
    datetime_geq: new Date(start).toISOString(),
    datetime_lt: new Date(until).toISOString(),
  };
  const [rows, audience] = await Promise.all([
    queryRows(env, request, requestsQuery, filter, AbortSignal.timeout(12000)),
    visitors(env, request, filter, start, until).catch(e => ({
      reason: e instanceof StatsError ? e.message : e?.name === "TimeoutError" ? "timeout" : "unavailable",
    })),
  ]);
  if (rows.length >= LIMIT) throw new StatsError("truncated");
  for (const row of rows) {
    const { datetimeHour, clientRequestPath, edgeResponseStatus } = row.dimensions;
    const time = Date.parse(datetimeHour);
    const bucket = buckets[Math.floor((time - start) / step)];
    const product = bucket?.products[manifests.get(clientRequestPath)];
    if (!product || time >= until || !Number.isSafeInteger(row.count) || row.count < 0 ||
        !Number.isInteger(edgeResponseStatus)) {
      throw new StatsError("group");
    }
    // GraphQL already scales counts for sampling. Never multiply them again.
    result.estimated ||= row.avg?.sampleInterval > 1;
    product.requests += row.count;
    if (edgeResponseStatus >= 400) product.errors += row.count;
  }
  if (audience.reason) result.visitorsUnavailable = audience.reason;
  else if (audience.total === 0 && rows.some(row => row.count > 0 && row.dimensions.edgeResponseStatus < 400)) {
    result.visitorsUnavailable = "empty";
  } else result.visitors = audience;
  return result;
}
