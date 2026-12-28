import catalog from "../public/index.json" with { type: "json" };

const HOUR = 3600_000;
const DAY = 24 * HOUR;
const BEIJING = 8 * HOUR;
const LIMIT = 10000;

// Reflex has a public manifest but isn't listed in the legacy catalog.
const manifests = new Map([...catalog.products, "/reflex/version.json"]
  .map(path => [path, path.split("/")[1]]));

const query = `query UpdateRequests($zone: string!, $filter: ZoneHttpRequestsAdaptiveGroupsFilter_InputObject!) {
  viewer {
    zones(filter: {zoneTag: $zone}) {
      httpRequestsAdaptiveGroups(filter: $filter, limit: ${LIMIT}) {
        count
        avg { sampleInterval }
        dimensions { datetimeHour clientRequestPath edgeResponseStatus }
      }
    }
  }
}`;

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
  const response = await request("https://api.cloudflare.com/client/v4/graphql", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + env.STATS_ANALYTICS_TOKEN,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, variables: { zone: env.STATS_ZONE_ID, filter } }),
    signal: AbortSignal.timeout(12000),
    redirect: "error",
  });
  if (!response.ok) throw new Error("Analytics unavailable");
  const { data, errors } = await response.json();
  const zones = data?.viewer?.zones;
  const rows = zones?.[0]?.httpRequestsAdaptiveGroups;
  if (errors?.length || zones?.length !== 1 || !Array.isArray(rows) || rows.length >= LIMIT) {
    throw new Error("Incomplete analytics response");
  }
  for (const row of rows) {
    const { datetimeHour, clientRequestPath, edgeResponseStatus } = row.dimensions;
    const time = Date.parse(datetimeHour);
    const bucket = buckets[Math.floor((time - start) / step)];
    const product = bucket?.products[manifests.get(clientRequestPath)];
    if (!product || time >= until || !Number.isSafeInteger(row.count) || row.count < 0 ||
        !Number.isInteger(edgeResponseStatus)) {
      throw new Error("Invalid analytics group");
    }
    // GraphQL already scales counts for sampling. Never multiply them again.
    result.estimated ||= row.avg?.sampleInterval > 1;
    product.requests += row.count;
    if (edgeResponseStatus >= 400) product.errors += row.count;
  }
  return result;
}
