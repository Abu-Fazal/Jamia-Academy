const REQUEST_TIMEOUT_MS = 10_000;

function normalizeBaseUrl(baseUrl) {
  if (typeof baseUrl !== "string") {
    throw new TypeError("Deployment URL is required");
  }
  const normalized = baseUrl.trim().replace(/\/+$/, "");
  if (!/^https?:\/\/[^\s]+$/i.test(normalized)) {
    throw new TypeError("Deployment URL must start with http:// or https://");
  }
  return normalized;
}

function normalizeOrigin(origin) {
  if (origin == null || origin === "") {
    return "";
  }
  if (typeof origin !== "string") {
    throw new TypeError("Deployment origin must be a string");
  }
  const normalized = origin.trim().replace(/\/+$/, "");
  if (normalized && !/^https?:\/\/[^\s]+$/i.test(normalized)) {
    throw new TypeError("Deployment origin must start with http:// or https://");
  }
  return normalized;
}

async function requestEndpoint({ baseUrl, path, fetchImpl, timeoutMs, origin }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const headers = { Accept: "application/json" };
  if (origin) {
    headers.Origin = origin;
  }
  try {
    const response = await fetchImpl(`${baseUrl}${path}`, {
      method: "GET",
      headers,
      signal: controller.signal,
    });
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    return { response, payload };
  } finally {
    clearTimeout(timer);
  }
}

function checkSecurityHeaders(headers) {
  const expected = [
    ["content-security-policy", (value) => value.includes("default-src")],
    ["cache-control", (value) => value.toLowerCase().includes("no-store")],
    ["x-content-type-options", (value) => value.toLowerCase() === "nosniff"],
    ["x-request-id", (value) => value.length > 0],
    ["x-powered-by", (value) => value.length === 0],
  ];

  return expected.map(([header, isValid]) => {
    const value = headers.get(header) || "";
    return {
      name: `header:${header}`,
      ok: isValid(value),
      detail: isValid(value) ? "ok" : `unexpected or missing value`,
    };
  });
}

export async function verifyDeployment({
  baseUrl,
  origin = "",
  fetchImpl = fetch,
  timeoutMs = REQUEST_TIMEOUT_MS,
} = {}) {
  const normalizedBaseUrl = normalizeBaseUrl(baseUrl);
  const normalizedOrigin = normalizeOrigin(origin);
  const checks = [];

  async function runJsonCheck(name, path, validate) {
    try {
      const { response, payload } = await requestEndpoint({
        baseUrl: normalizedBaseUrl,
        path,
        fetchImpl,
        timeoutMs,
        origin: normalizedOrigin,
      });
      const ok = response.ok && validate(payload);
      checks.push({
        name,
        ok: Boolean(ok),
        status: response.status,
        detail: ok ? "ok" : "unexpected response",
      });
      return { response, payload };
    } catch (error) {
      checks.push({
        name,
        ok: false,
        status: 0,
        detail: error?.name === "AbortError" ? "request timed out" : "request failed",
      });
      return null;
    }
  }

  const root = await runJsonCheck("root", "/", (payload) => payload?.success === true);
  if (root?.response) {
    checks.push(...checkSecurityHeaders(root.response.headers));
  } else {
    checks.push(
      { name: "header:content-security-policy", ok: false, detail: "not checked" },
      { name: "header:cache-control", ok: false, detail: "not checked" },
      { name: "header:x-content-type-options", ok: false, detail: "not checked" },
      { name: "header:x-request-id", ok: false, detail: "not checked" },
      { name: "header:x-powered-by", ok: false, detail: "not checked" }
    );
  }

  await runJsonCheck(
    "healthLive",
    "/api/health/live",
    (payload) => payload?.success === true && payload?.status === "ok"
  );

  await runJsonCheck(
    "healthReady",
    "/api/health/ready",
    (payload) =>
      payload?.success === true &&
      payload?.status === "ready" &&
      payload?.database?.connected === true
  );

  await runJsonCheck(
    "publicCourses",
    "/api/v1/certificates/courses",
    (payload) => payload?.success === true && Array.isArray(payload?.data?.courses)
  );

  await runJsonCheck("adminStatus", "/api/v1/admin", (payload) => payload?.success === true);

  return {
    ok: checks.every((check) => check.ok),
    baseUrl: normalizedBaseUrl,
    origin: normalizedOrigin || null,
    verifiedAt: new Date().toISOString(),
    checks,
  };
}
