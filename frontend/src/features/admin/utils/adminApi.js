import { buildCertificateVerifyUrl } from "../../certificate/utils/certificateDisplay";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");
const ADMIN_SESSION_KEY = "jamia-academy-admin-session";
const DEFAULT_SESSION_SECONDS = 8 * 60 * 60;

export class AdminApiError extends Error {
  constructor(message, { status = 0, code = "" } = {}) {
    super(message);
    this.name = "AdminApiError";
    this.status = status;
    this.code = code;
  }
}

function getSessionStorage() {
  try {
    if (typeof window === "undefined" || !window.sessionStorage) {
      return null;
    }
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function clearAdminSession() {
  getSessionStorage()?.removeItem(ADMIN_SESSION_KEY);
}

export function getStoredAdminSession() {
  const storage = getSessionStorage();
  if (!storage) {
    return null;
  }

  try {
    const raw = storage.getItem(ADMIN_SESSION_KEY);
    if (!raw) {
      return null;
    }

    const session = JSON.parse(raw);
    if (
      !session ||
      typeof session.accessToken !== "string" ||
      session.accessToken.trim().length === 0 ||
      typeof session.expiresAt !== "number" ||
      !Number.isFinite(session.expiresAt)
    ) {
      clearAdminSession();
      return null;
    }

    if (session.expiresAt <= Date.now()) {
      clearAdminSession();
      return null;
    }

    return session;
  } catch {
    clearAdminSession();
    return null;
  }
}

export function saveAdminSession({ accessToken, expiresIn } = {}) {
  if (typeof accessToken !== "string" || accessToken.trim().length === 0) {
    throw new AdminApiError("Admin login did not return a valid token.", {
      code: "INVALID_ADMIN_SESSION",
    });
  }

  const durationSeconds =
    Number.isFinite(Number(expiresIn)) && Number(expiresIn) > 0
      ? Number(expiresIn)
      : DEFAULT_SESSION_SECONDS;
  const session = {
    accessToken,
    expiresAt: Date.now() + durationSeconds * 1000,
  };

  getSessionStorage()?.setItem(ADMIN_SESSION_KEY, JSON.stringify(session));
  return session;
}

async function adminRequest(path, { method = "GET", body, token, signal } = {}) {
  const headers = {
    Accept: "application/json",
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const options = {
    method,
    headers,
    signal,
  };

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/v1/admin${path}`, options);
  } catch (error) {
    if (error?.name === "AbortError") {
      throw error;
    }
    throw new AdminApiError(
      "Unable to reach the admin API. Please check your connection and try again.",
      { code: "NETWORK_ERROR" }
    );
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok || payload?.success === false) {
    const message =
      typeof payload?.message === "string" && payload.message.trim().length > 0
        ? payload.message
        : `Admin request failed with status ${response.status}.`;
    const code = payload?.error?.code || payload?.code || "";
    throw new AdminApiError(message, { status: response.status, code });
  }

  return payload?.data ?? {};
}

export async function getAdminAuthConfig(signal) {
  const data = await adminRequest("/auth/config", { signal });
  return {
    totpRequired: data?.totpRequired === true,
  };
}

export async function loginAdmin({ username, password, totp }, signal) {
  const body = { username, password };
  const normalizedTotp = typeof totp === "string" ? totp.trim() : "";
  if (normalizedTotp) {
    body.totp = normalizedTotp;
  }

  const data = await adminRequest("/auth/login", {
    method: "POST",
    body,
    signal,
  });
  return {
    accessToken: data.accessToken,
    tokenType: data.tokenType || "Bearer",
    expiresIn: data.expiresIn,
  };
}

export async function getAdminSettings(token, signal) {
  const data = await adminRequest("/settings", { token, signal });
  return data.settings || null;
}

export async function updateAdminSettings(token, input, signal) {
  const data = await adminRequest("/settings", {
    method: "PUT",
    body: input,
    token,
    signal,
  });
  return data.settings || null;
}

function buildQueryString(params = {}) {
  const searchParams = new URLSearchParams();
  if (params && typeof params === "object") {
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (key === "status" && value === "all") {
        continue;
      }
      searchParams.set(key, String(value));
    }
  }
  const query = searchParams.toString();
  return query ? `?${query}` : "";
}

function toListResponse(data, collectionKey) {
  const rawItems = data?.[collectionKey];
  return {
    items: Array.isArray(rawItems) ? rawItems : [],
    pagination:
      data?.pagination && typeof data.pagination === "object"
        ? data.pagination
        : null,
  };
}

export async function listAdminCourses(token, params = {}, signal) {
  const data = await adminRequest(`/courses${buildQueryString(params)}`, {
    token,
    signal,
  });
  return toListResponse(data, "courses");
}

export async function createAdminCourse(token, input, signal) {
  const data = await adminRequest("/courses", {
    method: "POST",
    body: input,
    token,
    signal,
  });
  return data.course || null;
}

export async function updateAdminCourse(token, courseId, input, signal) {
  const data = await adminRequest(
    `/courses/${encodeURIComponent(courseId)}`,
    {
      method: "PATCH",
      body: input,
      token,
      signal,
    }
  );
  return data.course || null;
}

export async function deleteAdminCourse(token, courseId, signal) {
  const data = await adminRequest(
    `/courses/${encodeURIComponent(courseId)}`,
    {
      method: "DELETE",
      token,
      signal,
    }
  );
  return data.id || courseId;
}

export async function listAdminStudents(token, params = {}, signal) {
  const data = await adminRequest(`/students${buildQueryString(params)}`, {
    token,
    signal,
  });
  return toListResponse(data, "students");
}

export async function createAdminStudent(token, input, signal) {
  const data = await adminRequest("/students", {
    method: "POST",
    body: input,
    token,
    signal,
  });
  return data.student || null;
}

export async function updateAdminStudent(token, studentId, input, signal) {
  const data = await adminRequest(
    `/students/${encodeURIComponent(studentId)}`,
    {
      method: "PATCH",
      body: input,
      token,
      signal,
    }
  );
  return data.student || null;
}

export async function deleteAdminStudent(token, studentId, signal) {
  const data = await adminRequest(
    `/students/${encodeURIComponent(studentId)}`,
    {
      method: "DELETE",
      token,
      signal,
    }
  );
  return data.id || studentId;
}

export async function listAdminCertificates(token, params = {}, signal) {
  const data = await adminRequest(`/certificates${buildQueryString(params)}`, {
    token,
    signal,
  });
  return toListResponse(data, "certificates");
}

export async function listAdminAuditLogs(token, params = {}, signal) {
  const data = await adminRequest(`/audit-logs${buildQueryString(params)}`, {
    token,
    signal,
  });
  return toListResponse(data, "logs");
}

export async function issueAdminCertificate(token, input, signal) {
  const data = await adminRequest("/certificates", {
    method: "POST",
    body: input,
    token,
    signal,
  });
  return data.certificate || null;
}

export async function revokeAdminCertificate(token, certificateId, reason, signal) {
  const input = typeof reason === "string" && reason.trim().length > 0 ? { reason } : {};
  const data = await adminRequest(
    `/certificates/${encodeURIComponent(certificateId)}/revoke`,
    {
      method: "POST",
      body: input,
      token,
      signal,
    }
  );
  return data.certificate || null;
}

export function toViewerCertificate(certificate, verificationBaseUrl) {
  if (!certificate) {
    return null;
  }

  const fullName = certificate.fullNameSnapshot || certificate.fullName || "";
  const fatherName = certificate.fatherNameSnapshot || certificate.fatherName || "";
  const courseName = certificate.courseNameSnapshot || certificate.courseName || "";
  const durationMonths =
    certificate.durationMonthsSnapshot ?? certificate.durationMonths ?? 0;
  const skills = Array.isArray(certificate.skillsSnapshot)
    ? certificate.skillsSnapshot
    : Array.isArray(certificate.skills)
      ? certificate.skills
      : [];
  const verifyUrl = certificate.verifyToken
    ? buildCertificateVerifyUrl(
        certificate.verifyToken,
        verificationBaseUrl || certificate.verificationBaseUrl
      )
    : certificate.verifyUrl || "";

  return {
    ...certificate,
    fullName,
    fatherName,
    courseName,
    durationMonths,
    skills,
    verifyUrl,
  };
}
