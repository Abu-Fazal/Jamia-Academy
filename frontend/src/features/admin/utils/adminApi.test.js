import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AdminApiError,
  getAdminAuthConfig,
  listAdminAuditLogs,
  loginAdmin,
} from "./adminApi";

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("adminApi", () => {
  it("reads whether TOTP is required from the public auth config endpoint", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ success: true, data: { totpRequired: true } })
    );
    vi.stubGlobal("fetch", fetchMock);

    const config = await getAdminAuthConfig();

    expect(config).toEqual({ totpRequired: true });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/v1\/admin\/auth\/config$/),
      expect.objectContaining({ method: "GET" })
    );
  });

  it("sends the authenticator code only when provided", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        success: true,
        data: { accessToken: "token-1", tokenType: "Bearer", expiresIn: 3600 },
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const first = await loginAdmin({
      username: "admin",
      password: "secret",
    });
    expect(first).toEqual({
      accessToken: "token-1",
      tokenType: "Bearer",
      expiresIn: 3600,
    });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      username: "admin",
      password: "secret",
    });

    await loginAdmin({
      username: "admin",
      password: "secret",
      totp: " 123456 ",
    });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
      username: "admin",
      password: "secret",
      totp: "123456",
    });
  });

  it("lists audit logs with token auth, query params, and pagination metadata", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        success: true,
        data: {
          logs: [
            {
              id: "log-1",
              admin: "admin",
              action: "CERTIFICATE_ISSUED",
              entityType: "certificate",
              entityId: "cert-1",
            },
          ],
          pagination: {
            page: 2,
            limit: 10,
            total: 11,
            totalPages: 2,
            hasNextPage: false,
            hasPreviousPage: true,
          },
        },
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await listAdminAuditLogs("jwt-token", {
      page: 2,
      limit: 10,
      search: "revoke",
    });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(
        /\/api\/v1\/admin\/audit-logs\?page=2&limit=10&search=revoke$/
      ),
      expect.objectContaining({
        method: "GET",
        headers: expect.objectContaining({
          Authorization: "Bearer jwt-token",
        }),
      })
    );
    expect(result.items).toHaveLength(1);
    expect(result.items[0].action).toBe("CERTIFICATE_ISSUED");
    expect(result.pagination.total).toBe(11);
  });

  it("throws AdminApiError with status and code from failed responses", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse(
        {
          success: false,
          message: "Invalid username or password",
          error: { code: "INVALID_ADMIN_CREDENTIALS" },
        },
        401
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      loginAdmin({ username: "admin", password: "wrong" })
    ).rejects.toMatchObject({
      name: "AdminApiError",
      message: "Invalid username or password",
      status: 401,
      code: "INVALID_ADMIN_CREDENTIALS",
    });

    const networkFailure = vi.fn(async () => {
      throw new TypeError("failed to fetch");
    });
    vi.stubGlobal("fetch", networkFailure);
    await expect(listAdminAuditLogs("token")).rejects.toBeInstanceOf(
      AdminApiError
    );
  });
});
