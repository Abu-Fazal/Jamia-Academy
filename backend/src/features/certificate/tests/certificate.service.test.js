import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AppError } from "../../../shared/errors/app-error.js";
import { CERTIFICATE_MESSAGES } from "../certificate.constants.js";
import { createCertificateService } from "../certificate.service.js";

const ISSUE_DATE = new Date("2026-12-12T00:00:00.000Z");
const REVOKED_AT = new Date("2026-12-15T00:00:00.000Z");

const SETTINGS = Object.freeze({
  key: "institute",
  registrationNo: "DL08/0036825",
  verificationBaseUrl: "http://localhost:5173/certificate",
});

const LEGACY_RECORDS = [
  {
    fullName: "Rahul Kumar",
    fatherName: "Mohammad Kumar",
    normalizedFullName: "rahul kumar",
    normalizedFatherName: "mohammad kumar",
    courses: [
      { name: "Advanced Excel", completedAt: "2026-10-15" },
      { name: "Tally Prime", completedAt: "2026-11-10" },
    ],
  },
  {
    fullName: "Rahul Kumar",
    fatherName: "Mohammad Kumar",
    normalizedFullName: "rahul kumar",
    normalizedFatherName: "mohammad kumar",
    courses: [{ name: "Web Development", completedAt: "2026-09-01" }],
  },
  {
    fullName: "Ayesha Khan",
    fatherName: "Tariq Khan",
    courses: [{ name: "Graphic Design", completedAt: "2026-08-20" }],
  },
];

function buildCertificate(overrides = {}) {
  return {
    status: "issued",
    fullNameSnapshot: "Rahul Kumar",
    fatherNameSnapshot: "Mohammad Kumar",
    courseNameSnapshot: "Advanced Excel",
    certificateNo: "JAADFA/26102301",
    registrationNo: "DL08/0036825",
    durationMonthsSnapshot: 6,
    skillsSnapshot: ["Tally Prime", "GST"],
    grade: "S",
    courseStartDate: new Date("2026-06-12T00:00:00.000Z"),
    courseEndDate: ISSUE_DATE,
    issueDate: ISSUE_DATE,
    verifyToken: "AbCdEfGhIjKlMnOpQrStUvWxYz012345",
    revocationReason: "Internal note",
    ...overrides,
  };
}

function makeService({
  certificates = [],
  settings = SETTINGS,
  contextError = null,
  legacyRecords = [],
  legacyError = null,
  connectImpl = async () => {},
  onLegacyLookup = null,
  repositoryOverrides = {},
} = {}) {
  return createCertificateService({
    connectDb: connectImpl,
    repository: {
      async findVerificationCertificatesByIdentity() {
        if (contextError) {
          throw contextError;
        }
        return { certificates, settings };
      },
      async findStudentsByIdentity() {
        if (onLegacyLookup) {
          onLegacyLookup();
        }
        if (legacyError) {
          throw legacyError;
        }
        return legacyRecords;
      },
      ...repositoryOverrides,
    },
  });
}

describe("certificate.service", () => {
  it("verifies an issued canonical certificate with normalized case and spacing", async () => {
    const service = makeService({ certificates: [buildCertificate()] });

    const res = await service.verifyCertificate({
      fullName: "  rAhUl    KuMaR  ",
      fatherName: " MOHAMMAD   KUMAR ",
      courseName: "  advanced   excel ",
    });

    assert.equal(res.verified, true);
    assert.equal(res.data.fullName, "Rahul Kumar");
    assert.equal(res.data.courseName, "Advanced Excel");
    assert.equal(
      res.data.message,
      "Congratulations, Rahul Kumar! You have successfully completed the Advanced Excel course at Jamia Academy."
    );
    assert.deepEqual(res.data.certificate, {
      certificateNo: "JAADFA/26102301",
      registrationNo: "DL08/0036825",
      fullName: "Rahul Kumar",
      courseName: "Advanced Excel",
      durationMonths: 6,
      skills: ["Tally Prime", "GST"],
      grade: "S",
      courseStartDate: new Date("2026-06-12T00:00:00.000Z"),
      courseEndDate: ISSUE_DATE,
      issueDate: ISSUE_DATE,
      status: "issued",
      revokedAt: null,
      verificationBaseUrl: "http://localhost:5173/certificate",
    });
    assert.equal("fatherName" in res.data.certificate, false);
    assert.equal("verifyToken" in res.data.certificate, false);
    assert.equal("revocationReason" in res.data.certificate, false);
  });

  it("verifies when spaces are missing from name, father name, and course inputs", async () => {
    const service = makeService({ certificates: [buildCertificate()] });

    const res = await service.verifyCertificate({
      fullName: "RAHULKUMAR",
      fatherName: "mohammadkumar",
      courseName: "advancedexcel",
    });

    assert.equal(res.verified, true);
    assert.equal(res.data.courseName, "Advanced Excel");
    assert.equal(res.data.certificate.certificateNo, "JAADFA/26102301");
  });

  it("disambiguates multiple issued certificates for the same student by course", async () => {
    const service = makeService({
      certificates: [
        buildCertificate(),
        buildCertificate({
          courseNameSnapshot: "Tally Prime",
          certificateNo: "JATALLY/26102302",
        }),
      ],
    });

    const res = await service.verifyCertificate({
      fullName: "Rahul Kumar",
      fatherName: "Mohammad Kumar",
      courseName: "Tally Prime",
    });

    assert.equal(res.verified, true);
    assert.equal(res.data.courseName, "Tally Prime");
    assert.equal(res.data.certificate.certificateNo, "JATALLY/26102302");
  });

  it("prefers an issued certificate over a revoked certificate for the same course", async () => {
    const service = makeService({
      certificates: [
        buildCertificate({
          status: "revoked",
          revokedAt: REVOKED_AT,
          certificateNo: "JAOLD/26100001",
        }),
        buildCertificate(),
      ],
    });

    const res = await service.verifyCertificate({
      fullName: "Rahul Kumar",
      fatherName: "Mohammad Kumar",
      courseName: "Advanced Excel",
    });

    assert.equal(res.verified, true);
    assert.equal(res.data.certificate.certificateNo, "JAADFA/26102301");
    assert.equal(res.data.certificate.status, "issued");
    assert.equal(res.data.certificate.revokedAt, null);
  });

  it("returns a revoked certificate with status and revokedAt when it is the only match", async () => {
    const service = makeService({
      certificates: [
        buildCertificate({
          status: "revoked",
          revokedAt: REVOKED_AT,
          certificateNo: "JADCA/26000002",
          fullNameSnapshot: "Ayesha Siddiqui",
          fatherNameSnapshot: "Mohammad Siddiqui",
          courseNameSnapshot: "Diploma in Computer Applications",
          grade: "A",
        }),
      ],
      settings: null,
    });

    const res = await service.verifyCertificate({
      fullName: "AYESHA SIDDIQUI",
      fatherName: "MOHAMMAD SIDDIQUI",
      courseName: "DIPLOMA IN COMPUTER APPLICATIONS",
    });

    assert.equal(res.verified, true);
    assert.equal(res.data.certificate.certificateNo, "JADCA/26000002");
    assert.equal(res.data.certificate.status, "revoked");
    assert.equal(res.data.certificate.revokedAt, REVOKED_AT);
    assert.equal(res.data.certificate.grade, "A");
    assert.equal(res.data.certificate.registrationNo, "DL08/0036825");
    assert.equal(
      res.data.certificate.verificationBaseUrl,
      "https://www.jamiaacademy.in/certificate"
    );
  });

  it("returns not issued for a legacy student record without an issued certificate", async () => {
    const service = makeService({ legacyRecords: LEGACY_RECORDS });

    const res = await service.verifyCertificate({
      fullName: "  rahul   kumar ",
      fatherName: "MOHAMMAD KUMAR",
      courseName: " advanced   excel ",
    });

    assert.equal(res.verified, false);
    assert.equal(res.code, "CERTIFICATE_NOT_ISSUED");
    assert.equal(res.message, CERTIFICATE_MESSAGES.NOT_ISSUED);
    assert.equal("data" in res, false);
  });

  it("returns not issued when canonical certificates exist only for another course", async () => {
    const service = makeService({
      certificates: [
        buildCertificate({
          courseNameSnapshot: "Web Development",
          certificateNo: "JAWEB/26000001",
        }),
      ],
      legacyRecords: LEGACY_RECORDS,
    });

    const res = await service.verifyCertificate({
      fullName: "Rahul Kumar",
      fatherName: "Mohammad Kumar",
      courseName: "Advanced Excel",
    });

    assert.equal(res.verified, false);
    assert.equal(res.code, "CERTIFICATE_NOT_ISSUED");
    assert.equal(res.message, CERTIFICATE_MESSAGES.NOT_ISSUED);
    assert.equal("data" in res, false);
  });

  it("does not use fuzzy matching for misspelled names", async () => {
    const service = makeService({ legacyRecords: LEGACY_RECORDS });

    const res = await service.verifyCertificate({
      fullName: "Rahul Kmar",
      fatherName: "Mohammad Kumar",
      courseName: "Advanced Excel",
    });

    assert.equal(res.verified, false);
    assert.equal(res.code, "CERTIFICATE_NOT_FOUND");
    assert.equal(res.message, CERTIFICATE_MESSAGES.NOT_FOUND);
  });

  it("returns not found for incorrect father name or incorrect course", async () => {
    const service = makeService({ legacyRecords: LEGACY_RECORDS });

    const wrongFather = await service.verifyCertificate({
      fullName: "Rahul Kumar",
      fatherName: "Wrong Father",
      courseName: "Advanced Excel",
    });
    assert.equal(wrongFather.verified, false);
    assert.equal(wrongFather.code, "CERTIFICATE_NOT_FOUND");

    const wrongCourse = await service.verifyCertificate({
      fullName: "Rahul Kumar",
      fatherName: "Mohammad Kumar",
      courseName: "Nonexistent Course",
    });
    assert.equal(wrongCourse.verified, false);
    assert.equal(wrongCourse.code, "CERTIFICATE_NOT_FOUND");
  });

  it("throws 503 AppError when database connection fails", async () => {
    const service = makeService({
      connectImpl: async () => {
        throw new Error("MongoNetworkError: connection refused");
      },
    });

    await assert.rejects(
      () =>
        service.verifyCertificate({
          fullName: "Rahul Kumar",
          fatherName: "Mohammad Kumar",
          courseName: "Advanced Excel",
        }),
      (err) => err instanceof AppError && err.statusCode === 503 && err.code === "DB_UNAVAILABLE"
    );
  });

  it("maps canonical lookup failures to a safe 503 instead of silently falling back", async () => {
    let legacyLookupCalled = false;
    const service = makeService({
      contextError: new Error("MongoNetworkError: canonical lookup failed"),
      onLegacyLookup: () => {
        legacyLookupCalled = true;
      },
      legacyRecords: LEGACY_RECORDS,
    });

    await assert.rejects(
      () =>
        service.verifyCertificate({
          fullName: "Rahul Kumar",
          fatherName: "Mohammad Kumar",
          courseName: "Advanced Excel",
        }),
      (err) =>
        err instanceof AppError &&
        err.statusCode === 503 &&
        err.code === "DB_UNAVAILABLE" &&
        err.message === CERTIFICATE_MESSAGES.DB_UNAVAILABLE
    );
    assert.equal(legacyLookupCalled, false);
  });

  it("maps legacy lookup failures to a safe 503 error", async () => {
    const service = makeService({
      legacyError: new Error("MongoNetworkError: legacy lookup failed"),
    });

    await assert.rejects(
      () =>
        service.verifyCertificate({
          fullName: "Rahul Kumar",
          fatherName: "Mohammad Kumar",
          courseName: "Advanced Excel",
        }),
      (err) => err instanceof AppError && err.statusCode === 503 && err.code === "DB_UNAVAILABLE"
    );
  });

  it("falls back to configured defaults when certificate settings are missing", async () => {
    const service = makeService({
      certificates: [buildCertificate({ registrationNo: "" })],
      settings: null,
    });

    const res = await service.verifyCertificate({
      fullName: "Rahul Kumar",
      fatherName: "Mohammad Kumar",
      courseName: "Advanced Excel",
    });

    assert.equal(res.verified, true);
    assert.equal(res.data.certificate.registrationNo, "");
    assert.equal(
      res.data.certificate.verificationBaseUrl,
      "https://www.jamiaacademy.in/certificate"
    );
  });

  it("uses configured registration number and verification URL when certificate lacks them", async () => {
    const service = makeService({
      certificates: [buildCertificate({ registrationNo: "" })],
      settings: {
        key: "institute",
        registrationNo: "DL08/0036825",
        verificationBaseUrl: "http://localhost:5173/certificate",
      },
    });

    const res = await service.verifyCertificate({
      fullName: "Rahul Kumar",
      fatherName: "Mohammad Kumar",
      courseName: "Advanced Excel",
    });

    assert.equal(res.verified, true);
    assert.equal(res.data.certificate.registrationNo, "DL08/0036825");
    assert.equal(
      res.data.certificate.verificationBaseUrl,
      "http://localhost:5173/certificate"
    );
  });

  it("ignores non-object canonical contexts and falls through to legacy checks", async () => {
    const service = makeService({
      legacyRecords: LEGACY_RECORDS,
      repositoryOverrides: {
        async findVerificationCertificatesByIdentity() {
          return null;
        },
      },
    });

    const res = await service.verifyCertificate({
      fullName: "Rahul Kumar",
      fatherName: "Mohammad Kumar",
      courseName: "Advanced Excel",
    });

    assert.equal(res.verified, false);
    assert.equal(res.code, "CERTIFICATE_NOT_ISSUED");
  });
});
