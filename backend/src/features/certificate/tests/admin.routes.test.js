import assert from "node:assert/strict";
import { scryptSync } from "node:crypto";
import { describe, it } from "node:test";
import request from "supertest";
import { createApp } from "../../../bootstrap/app.js";
import { AppError } from "../../../shared/errors/app-error.js";
import { createAdminAuthMiddleware } from "../../../shared/middleware/auth.middleware.js";
import { createAdminLoginRateLimiter } from "../../../shared/middleware/rate-limit.middleware.js";
import { createAdminAuthController } from "../admin-auth.controller.js";
import { createAdminRouter } from "../admin.routes.js";
import { createCourseController } from "../course.controller.js";
import { createAdminAuthService } from "../services/admin-auth.service.js";
import { createSettingsController } from "../settings.controller.js";
import { createStudentController } from "../student.controller.js";

const ORIGIN = "http://localhost:5173";
const TEST_USERNAME = "jamia-admin";
const TEST_PASSWORD = "StrongTestPassword!123";
const TEST_SECRET = "test-admin-jwt-secret-0123456789abcdef";
const SALT = Buffer.from("0123456789abcdef", "utf8");
const PASSWORD_HASH = `scrypt$${SALT.toString("base64url")}$${scryptSync(
  TEST_PASSWORD,
  SALT,
  64
).toString("base64url")}`;

const AUTH_CONFIG = Object.freeze({
  adminUsername: TEST_USERNAME,
  adminPasswordHash: PASSWORD_HASH,
  adminJwtSecret: TEST_SECRET,
});

function buildAdminApp(overrides = {}) {
  const state = {
    courseCreateInputs: [],
    courseUpdateInputs: [],
    studentCreateInputs: [],
    studentUpdateInputs: [],
    settingsUpdateInputs: [],
  };

  const courseService = {
    async listCourses() {
      return {
        courses: [
          {
            id: "b".repeat(24),
            name: "ADVANCED EXCEL",
            displayName: "Advanced Excel",
            code: "AEX",
            durationMonths: 3,
            skills: ["Pivot Tables"],
          },
        ],
        pagination: {
          page: 1,
          limit: 20,
          total: 1,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      };
    },
    async getCourse(id) {
      return {
        id,
        name: "ADVANCED EXCEL",
        displayName: "Advanced Excel",
        code: "AEX",
        durationMonths: 3,
        skills: ["Pivot Tables"],
      };
    },
    async createCourse(input) {
      state.courseCreateInputs.push(input);
      return { id: "b".repeat(24), ...input };
    },
    async updateCourse(id, input) {
      state.courseUpdateInputs.push({ id, input });
      return { id, name: "ADVANCED EXCEL", durationMonths: 6, ...input };
    },
    async deleteCourse(id) {
      return { id };
    },
    ...overrides.courseService,
  };

  const studentService = {
    async listStudents() {
      return {
        students: [
          { id: "a".repeat(24), fullName: "Saqib Tauqueer", fatherName: "Mohammad Tauqueer" },
        ],
        pagination: {
          page: 1,
          limit: 20,
          total: 1,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      };
    },
    async getStudent(id) {
      return { id, fullName: "Saqib Tauqueer", fatherName: "Mohammad Tauqueer" };
    },
    async createStudent(input) {
      state.studentCreateInputs.push(input);
      return { id: "a".repeat(24), ...input };
    },
    async updateStudent(id, input) {
      state.studentUpdateInputs.push({ id, input });
      return { id, fullName: "Saqib Tauqueer", fatherName: "Mohammad Tauqueer", ...input };
    },
    async deleteStudent(id) {
      return { id };
    },
    ...overrides.studentService,
  };

  const settingsService = {
    async getSettings() {
      return {
        key: "institute",
        registrationNo: "DL08/0036825",
        certificatePrefix: "JA",
        verificationBaseUrl: "https://www.jamiaacademy.in/certificate",
      };
    },
    async updateSettings(input) {
      state.settingsUpdateInputs.push(input);
      return {
        key: "institute",
        registrationNo: "DL08/0036825",
        certificatePrefix: "JA",
        verificationBaseUrl: "https://www.jamiaacademy.in/certificate",
        ...input,
      };
    },
    ...overrides.settingsService,
  };

  const authService = overrides.authService || createAdminAuthService({ envConfig: AUTH_CONFIG });

  const adminRouter = createAdminRouter({
    authMiddleware: createAdminAuthMiddleware({ authService }),
    authController: createAdminAuthController({ service: authService }),
    courseController: createCourseController({ service: courseService }),
    studentController: createStudentController({ service: studentService }),
    settingsController: createSettingsController({ service: settingsService }),
    loginRateLimiter: overrides.loginRateLimiter,
  });

  const app = createApp({ adminRouter });
  return { app, state, authService };
}

async function login(app) {
  const res = await request(app)
    .post("/api/v1/admin/auth/login")
    .set("Origin", ORIGIN)
    .send({ username: TEST_USERNAME, password: TEST_PASSWORD });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return res.body.data.accessToken;
}

describe("admin routes", () => {
  it("logs in and returns a bearer JWT with safe errors for bad credentials", async () => {
    const { app } = buildAdminApp();

    const success = await request(app)
      .post("/api/v1/admin/auth/login")
      .set("Origin", ORIGIN)
      .send({ username: TEST_USERNAME, password: TEST_PASSWORD });
    assert.equal(success.status, 200);
    assert.equal(success.body.success, true);
    assert.equal(success.body.data.tokenType, "Bearer");
    assert.equal(typeof success.body.data.accessToken, "string");
    assert.equal(success.body.data.expiresIn, 8 * 60 * 60);

    const wrong = await request(app)
      .post("/api/v1/admin/auth/login")
      .set("Origin", ORIGIN)
      .send({ username: TEST_USERNAME, password: "wrong-password" });
    assert.equal(wrong.status, 401);
    assert.equal(wrong.body.success, false);
    assert.equal(wrong.body.message, "Invalid username or password");

    const invalidBody = await request(app)
      .post("/api/v1/admin/auth/login")
      .set("Origin", ORIGIN)
      .send({ username: TEST_USERNAME });
    assert.equal(invalidBody.status, 400);
    assert.equal(invalidBody.body.message, "Invalid request data");

    const getLogin = await request(app).get("/api/v1/admin/auth/login").set("Origin", ORIGIN);
    assert.equal(getLogin.status, 405);

    const config = await request(app).get("/api/v1/admin/auth/config").set("Origin", ORIGIN);
    assert.equal(config.status, 200);
    assert.equal(config.body.success, true);
    assert.deepEqual(config.body.data, { totpRequired: false });

    const configPost = await request(app)
      .post("/api/v1/admin/auth/config")
      .set("Origin", ORIGIN)
      .send({});
    assert.equal(configPost.status, 405);
  });

  it("serves direct admin status check without an Origin header", async () => {
    const { app } = buildAdminApp();

    const res = await request(app).get("/api/v1/admin");

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.message, "Jamia Academy Admin API is running");
  });

  it("protects admin routes and requires an allowlisted origin", async () => {
    const { app } = buildAdminApp();

    const noOrigin = await request(app).get("/api/v1/admin/courses");
    assert.equal(noOrigin.status, 403);
    assert.equal(noOrigin.body.message, "CORS policy: origin not allowed");

    const badOrigin = await request(app)
      .get("/api/v1/admin/courses")
      .set("Origin", "https://evil.example.com");
    assert.equal(badOrigin.status, 403);

    const noToken = await request(app).get("/api/v1/admin/courses").set("Origin", ORIGIN);
    assert.equal(noToken.status, 401);
    assert.equal(noToken.body.success, false);
    assert.equal(noToken.body.message, "Admin authentication is required");

    const malformed = await request(app)
      .get("/api/v1/admin/courses")
      .set("Origin", ORIGIN)
      .set("Authorization", "Token abc");
    assert.equal(malformed.status, 401);

    const invalidToken = await request(app)
      .get("/api/v1/admin/courses")
      .set("Origin", ORIGIN)
      .set("Authorization", "Bearer invalid.token.value");
    assert.equal(invalidToken.status, 401);
    assert.equal(invalidToken.body.message, "Invalid or expired admin token");
  });

  it("supports authorized course CRUD with normalized validated payloads", async () => {
    const { app, state } = buildAdminApp();
    const token = await login(app);
    const auth = (req) => req.set("Origin", ORIGIN).set("Authorization", `Bearer ${token}`);

    const list = await auth(request(app).get("/api/v1/admin/courses"));
    assert.equal(list.status, 200);
    assert.equal(list.body.data.courses.length, 1);
    assert.equal(list.headers["access-control-allow-origin"], ORIGIN);

    const get = await auth(request(app).get(`/api/v1/admin/courses/${"b".repeat(24)}`));
    assert.equal(get.status, 200);
    assert.equal(get.body.data.course.code, "AEX");

    const create = await auth(
      request(app)
        .post("/api/v1/admin/courses")
        .send({
          name: "  advanced   excel ",
          code: " aex ",
          durationMonths: 3,
          skills: [" Pivot Tables ", "pivot tables", "Data Cleaning"],
        })
    );
    assert.equal(create.status, 201);
    assert.deepEqual(state.courseCreateInputs[0], {
      name: "ADVANCED EXCEL",
      code: "AEX",
      durationMonths: 3,
      skills: ["Pivot Tables", "Data Cleaning"],
    });

    const update = await auth(
      request(app)
        .patch(`/api/v1/admin/courses/${"b".repeat(24)}`)
        .send({ durationMonths: 6 })
    );
    assert.equal(update.status, 200);
    assert.deepEqual(state.courseUpdateInputs[0], {
      id: "b".repeat(24),
      input: { durationMonths: 6 },
    });

    const invalidCreate = await auth(
      request(app)
        .post("/api/v1/admin/courses")
        .send({
          name: "Valid Course",
          code: "VC",
          durationMonths: 3,
          skills: ["Excel"],
          certificateNo: "JA/123",
        })
    );
    assert.equal(invalidCreate.status, 400);
    assert.equal(invalidCreate.body.success, false);

    const invalidUpdate = await auth(
      request(app)
        .patch(`/api/v1/admin/courses/${"b".repeat(24)}`)
        .send({})
    );
    assert.equal(invalidUpdate.status, 400);

    const deleted = await auth(request(app).delete(`/api/v1/admin/courses/${"b".repeat(24)}`));
    assert.equal(deleted.status, 200);
    assert.deepEqual(deleted.body.data, { id: "b".repeat(24) });

    const methodNotAllowed = await auth(
      request(app).put(`/api/v1/admin/courses/${"b".repeat(24)}`)
    );
    assert.equal(methodNotAllowed.status, 405);
  });

  it("supports authorized student and settings routes", async () => {
    const { app, state } = buildAdminApp();
    const token = await login(app);
    const auth = (req) => req.set("Origin", ORIGIN).set("Authorization", `Bearer ${token}`);

    const list = await auth(request(app).get("/api/v1/admin/students"));
    assert.equal(list.status, 200);
    assert.equal(list.body.data.students[0].fullName, "Saqib Tauqueer");

    const create = await auth(
      request(app)
        .post("/api/v1/admin/students")
        .send({ fullName: "  Saqib   Tauqueer ", fatherName: " Mohammad   Tauqueer " })
    );
    assert.equal(create.status, 201);
    assert.deepEqual(state.studentCreateInputs[0], {
      fullName: "Saqib Tauqueer",
      fatherName: "Mohammad Tauqueer",
    });

    const update = await auth(
      request(app)
        .patch(`/api/v1/admin/students/${"a".repeat(24)}`)
        .send({ fatherName: "  Ahmad   Tauqueer " })
    );
    assert.equal(update.status, 200);
    assert.deepEqual(state.studentUpdateInputs[0].input, {
      fatherName: "Ahmad Tauqueer",
    });

    const deleted = await auth(request(app).delete(`/api/v1/admin/students/${"a".repeat(24)}`));
    assert.equal(deleted.status, 200);

    const settings = await auth(request(app).get("/api/v1/admin/settings"));
    assert.equal(settings.status, 200);
    assert.equal(settings.body.data.settings.certificatePrefix, "JA");

    const updateSettings = await auth(
      request(app).put("/api/v1/admin/settings").send({
        certificatePrefix: " jaa ",
        verificationBaseUrl: " https://www.jamiaacademy.in/verify ",
      })
    );
    assert.equal(updateSettings.status, 200);
    assert.deepEqual(state.settingsUpdateInputs[0], {
      certificatePrefix: "JAA",
      verificationBaseUrl: "https://www.jamiaacademy.in/verify",
    });

    const badSettings = await auth(request(app).put("/api/v1/admin/settings").send({}));
    assert.equal(badSettings.status, 400);
  });

  it("allows admin CORS preflight with Authorization and PATCH/PUT/DELETE", async () => {
    const { app } = buildAdminApp();

    const res = await request(app)
      .options("/api/v1/admin/courses")
      .set("Origin", ORIGIN)
      .set("Access-Control-Request-Method", "PATCH")
      .set("Access-Control-Request-Headers", "authorization,content-type");

    assert.equal(res.status, 204);
    assert.equal(res.headers["access-control-allow-origin"], ORIGIN);
    assert.match(res.headers["access-control-allow-methods"], /PATCH/);
    assert.match(res.headers["access-control-allow-methods"], /DELETE/);
    assert.match(res.headers["access-control-allow-headers"], /Authorization/i);
  });

  it("preserves operational AppError messages from admin services", async () => {
    const { app } = buildAdminApp({
      settingsService: {
        async getSettings() {
          throw new AppError(
            "Institute certificate settings are not configured",
            404,
            "SETTINGS_NOT_FOUND"
          );
        },
      },
      courseService: {
        async listCourses() {
          throw new AppError(
            "Unable to process course request right now. Please try again later.",
            503,
            "DB_UNAVAILABLE"
          );
        },
      },
    });
    const token = await login(app);
    const auth = (req) => req.set("Origin", ORIGIN).set("Authorization", `Bearer ${token}`);

    const settings = await auth(request(app).get("/api/v1/admin/settings"));
    assert.equal(settings.status, 404);
    assert.equal(settings.body.message, "Institute certificate settings are not configured");

    const courses = await auth(request(app).get("/api/v1/admin/courses"));
    assert.equal(courses.status, 503);
    assert.equal(
      courses.body.message,
      "Unable to process course request right now. Please try again later."
    );
  });

  it("rate limits repeated admin login attempts", async () => {
    const prevFlag = process.env.ENABLE_RATE_LIMIT_IN_TEST;
    process.env.ENABLE_RATE_LIMIT_IN_TEST = "true";
    try {
      const { app } = buildAdminApp({
        loginRateLimiter: createAdminLoginRateLimiter({ windowMs: 60_000, max: 2 }),
      });
      const payload = { username: TEST_USERNAME, password: "wrong-password" };

      const first = await request(app)
        .post("/api/v1/admin/auth/login")
        .set("Origin", ORIGIN)
        .send(payload);
      const second = await request(app)
        .post("/api/v1/admin/auth/login")
        .set("Origin", ORIGIN)
        .send(payload);
      const third = await request(app)
        .post("/api/v1/admin/auth/login")
        .set("Origin", ORIGIN)
        .send(payload);

      assert.equal(first.status, 401);
      assert.equal(second.status, 401);
      assert.equal(third.status, 429);
      assert.equal(third.body.success, false);
      assert.equal(third.body.message, "Too many login attempts. Please try again later.");
    } finally {
      if (prevFlag === undefined) {
        delete process.env.ENABLE_RATE_LIMIT_IN_TEST;
      } else {
        process.env.ENABLE_RATE_LIMIT_IN_TEST = prevFlag;
      }
    }
  });
});
