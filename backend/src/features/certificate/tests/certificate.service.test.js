import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AppError } from "../../../shared/errors/app-error.js";
import { createCertificateService } from "../certificate.service.js";

const SAMPLE_STUDENTS = [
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

function makeService(records = SAMPLE_STUDENTS, connectImpl = async () => {}) {
  return createCertificateService({
    connectDb: connectImpl,
    repository: {
      async findStudentsByIdentity({ identityFullName, identityFatherName }) {
        return records.filter(
          (item) =>
            item.fullName.toLowerCase().replace(/\s+/g, "") === identityFullName &&
            item.fatherName.toLowerCase().replace(/\s+/g, "") === identityFatherName
        );
      },
    },
  });
}

describe("certificate.service", () => {
  it("verifies a student with exact details and normalizes spacing/case", async () => {
    const service = makeService();
    const res = await service.verifyCertificate({
      fullName: "  rahul   kumar ",
      fatherName: "MOHAMMAD KUMAR",
      courseName: " advanced   excel ",
    });

    assert.equal(res.verified, true);
    assert.deepEqual(res.data, {
      fullName: "Rahul Kumar",
      courseName: "Advanced Excel",
      message:
        "Congratulations, Rahul Kumar! You have successfully completed the Advanced Excel course at Jamia Academy.",
    });
  });

  it("verifies when casing differs and spaces are missing or extra", async () => {
    const service = makeService();

    const noSpace = await service.verifyCertificate({
      fullName: "RAHULKUMAR",
      fatherName: "mohammadkumar",
      courseName: "advancedexcel",
    });
    assert.equal(noSpace.verified, true);
    assert.equal(noSpace.data.fullName, "Rahul Kumar");
    assert.equal(noSpace.data.courseName, "Advanced Excel");

    const extraSpace = await service.verifyCertificate({
      fullName: "  rAhUl    KuMaR  ",
      fatherName: "  MoHaMmAd   KuMaR ",
      courseName: "  AdVaNcEd   ExCeL  ",
    });
    assert.equal(extraSpace.verified, true);
    assert.equal(extraSpace.data.courseName, "Advanced Excel");
  });

  it("verifies multiple courses for the same student", async () => {
    const service = makeService();
    const res = await service.verifyCertificate({
      fullName: "Rahul Kumar",
      fatherName: "Mohammad Kumar",
      courseName: "Tally Prime",
    });

    assert.equal(res.verified, true);
    assert.equal(res.data.courseName, "Tally Prime");
  });

  it("disambiguates duplicate student names using course", async () => {
    const service = makeService();
    const res = await service.verifyCertificate({
      fullName: "Rahul Kumar",
      fatherName: "Mohammad Kumar",
      courseName: "Web Development",
    });

    assert.equal(res.verified, true);
    assert.equal(res.data.courseName, "Web Development");
  });

  it("does not use fuzzy matching for misspelled names", async () => {
    const service = makeService();
    const res = await service.verifyCertificate({
      fullName: "Rahul Kmar",
      fatherName: "Mohammad Kumar",
      courseName: "Advanced Excel",
    });

    assert.equal(res.verified, false);
  });

  it("returns not found for incorrect father name or incorrect course", async () => {
    const service = makeService();

    const wrongFather = await service.verifyCertificate({
      fullName: "Rahul Kumar",
      fatherName: "Wrong Father",
      courseName: "Advanced Excel",
    });
    assert.equal(wrongFather.verified, false);

    const wrongCourse = await service.verifyCertificate({
      fullName: "Rahul Kumar",
      fatherName: "Mohammad Kumar",
      courseName: "Nonexistent Course",
    });
    assert.equal(wrongCourse.verified, false);
  });

  it("throws 503 AppError when database connection fails", async () => {
    const service = makeService(SAMPLE_STUDENTS, async () => {
      throw new Error("MongoNetworkError: connection refused");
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

  it("attaches matched issued certificate snapshot data without leaking private fields", async () => {
    const issueDate = new Date("2026-12-12T00:00:00.000Z");
    const service = createCertificateService({
      connectDb: async () => {},
      repository: {
        async findStudentsByIdentity() {
          return [SAMPLE_STUDENTS[0]];
        },
        async findVerificationCertificateContext() {
          return {
            certificates: [
              {
                status: "revoked",
                fullNameSnapshot: "Rahul Kumar",
                fatherNameSnapshot: "Mohammad Kumar",
                courseNameSnapshot: "Advanced Excel",
                certificateNo: "JAOLD/26100001",
                registrationNo: "DL08/0036825",
                durationMonthsSnapshot: 3,
                skillsSnapshot: ["Legacy Skill"],
                grade: "A",
                issueDate: new Date("2026-10-15T00:00:00.000Z"),
                revokedAt: new Date("2026-10-20T00:00:00.000Z"),
                revocationReason: "Internal note",
              },
              {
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
                courseEndDate: issueDate,
                issueDate,
                verifyToken: "AbCdEfGhIjKlMnOpQrStUvWxYz012345",
              },
            ],
            settings: {
              key: "institute",
              registrationNo: "DL08/0036825",
              verificationBaseUrl: "http://localhost:5173/certificate",
            },
          };
        },
      },
    });

    const res = await service.verifyCertificate({
      fullName: "Rahul Kumar",
      fatherName: "Mohammad Kumar",
      courseName: "Advanced Excel",
    });

    assert.equal(res.verified, true);
    assert.deepEqual(res.data.certificate, {
      certificateNo: "JAADFA/26102301",
      registrationNo: "DL08/0036825",
      fullName: "Rahul Kumar",
      courseName: "Advanced Excel",
      durationMonths: 6,
      skills: ["Tally Prime", "GST"],
      grade: "S",
      courseStartDate: new Date("2026-06-12T00:00:00.000Z"),
      courseEndDate: issueDate,
      issueDate,
      status: "issued",
      revokedAt: null,
      verificationBaseUrl: "http://localhost:5173/certificate",
    });
    assert.equal("fatherName" in res.data.certificate, false);
    assert.equal("verifyToken" in res.data.certificate, false);
    assert.equal("revocationReason" in res.data.certificate, false);
  });

  it("falls back to configured defaults when no certificate record exists", async () => {
    const service = createCertificateService({
      connectDb: async () => {},
      repository: {
        async findStudentsByIdentity() {
          return [SAMPLE_STUDENTS[0]];
        },
        async findVerificationCertificateContext() {
          return {
            certificates: [],
            settings: {
              key: "institute",
              registrationNo: "DL08/0036825",
              verificationBaseUrl: "http://localhost:5173/certificate",
            },
          };
        },
      },
    });

    const res = await service.verifyCertificate({
      fullName: "Rahul Kumar",
      fatherName: "Mohammad Kumar",
      courseName: "Advanced Excel",
    });

    assert.equal(res.verified, true);
    assert.deepEqual(res.data.certificate, {
      certificateNo: "",
      registrationNo: "DL08/0036825",
      fullName: "Rahul Kumar",
      courseName: "Advanced Excel",
      durationMonths: null,
      skills: [],
      grade: "",
      courseStartDate: null,
      courseEndDate: null,
      issueDate: null,
      status: "verified",
      revokedAt: null,
      verificationBaseUrl: "http://localhost:5173/certificate",
    });

    const missingSettingsService = createCertificateService({
      connectDb: async () => {},
      repository: {
        async findStudentsByIdentity() {
          return [SAMPLE_STUDENTS[0]];
        },
        async findVerificationCertificateContext() {
          return { certificates: [], settings: null };
        },
      },
    });
    const fallback = await missingSettingsService.verifyCertificate({
      fullName: "Rahul Kumar",
      fatherName: "Mohammad Kumar",
      courseName: "Advanced Excel",
    });
    assert.equal(
      fallback.data.certificate.verificationBaseUrl,
      "https://www.jamiaacademy.in/certificate"
    );
    assert.equal(fallback.data.certificate.registrationNo, "");
  });

  it("verifies an issued certificate directly from canonical certificate data without a legacy student record", async () => {
    const issueDate = new Date("2026-12-12T00:00:00.000Z");
    let legacyLookupCalled = false;

    const service = createCertificateService({
      connectDb: async () => {},
      repository: {
        async findVerificationCertificatesByIdentity() {
          return {
            certificates: [
              {
                status: "revoked",
                fullNameSnapshot: "Rahul Kumar",
                fatherNameSnapshot: "Mohammad Kumar",
                courseNameSnapshot: "Advanced Excel",
                certificateNo: "JAOLD/26100001",
                registrationNo: "DL08/0036825",
                durationMonthsSnapshot: 3,
                skillsSnapshot: ["Legacy Skill"],
                grade: "A",
                issueDate: new Date("2026-10-15T00:00:00.000Z"),
                revokedAt: new Date("2026-10-20T00:00:00.000Z"),
              },
              {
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
                courseEndDate: issueDate,
                issueDate,
                verifyToken: "AbCdEfGhIjKlMnOpQrStUvWxYz012345",
              },
            ],
            settings: {
              key: "institute",
              registrationNo: "DL08/0036825",
              verificationBaseUrl: "http://localhost:5173/certificate",
            },
          };
        },
        async findStudentsByIdentity() {
          legacyLookupCalled = true;
          return [];
        },
      },
    });

    const res = await service.verifyCertificate({
      fullName: "  rAhUl    KuMaR  ",
      fatherName: " MOHAMMAD   KUMAR ",
      courseName: "  advanced   excel ",
    });

    assert.equal(legacyLookupCalled, false);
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
      courseEndDate: issueDate,
      issueDate,
      status: "issued",
      revokedAt: null,
      verificationBaseUrl: "http://localhost:5173/certificate",
    });
    assert.equal("fatherName" in res.data.certificate, false);
    assert.equal("verifyToken" in res.data.certificate, false);
  });

  it("returns a revoked canonical certificate when it is the only match", async () => {
    const revokedAt = new Date("2026-12-15T00:00:00.000Z");
    const service = createCertificateService({
      connectDb: async () => {},
      repository: {
        async findVerificationCertificatesByIdentity() {
          return {
            certificates: [
              {
                status: "revoked",
                fullNameSnapshot: "Ayesha Siddiqui",
                fatherNameSnapshot: "Mohammad Siddiqui",
                courseNameSnapshot: "Diploma in Computer Applications",
                certificateNo: "JADCA/26000002",
                registrationNo: "DL08/0036825",
                grade: "S",
                revokedAt,
              },
            ],
            settings: null,
          };
        },
        async findStudentsByIdentity() {
          return [];
        },
      },
    });

    const res = await service.verifyCertificate({
      fullName: "AYESHA SIDDIQUI",
      fatherName: "MOHAMMAD SIDDIQUI",
      courseName: "DIPLOMA IN COMPUTER APPLICATIONS",
    });

    assert.equal(res.verified, true);
    assert.equal(res.data.certificate.certificateNo, "JADCA/26000002");
    assert.equal(res.data.certificate.status, "revoked");
    assert.equal(res.data.certificate.revokedAt, revokedAt);
    assert.equal(res.data.certificate.grade, "S");
    assert.equal(res.data.certificate.registrationNo, "DL08/0036825");
    assert.equal(
      res.data.certificate.verificationBaseUrl,
      "https://www.jamiaacademy.in/certificate"
    );
  });

  it("falls back to legacy student verification when canonical certificates have no matching course", async () => {
    const service = createCertificateService({
      connectDb: async () => {},
      repository: {
        async findVerificationCertificatesByIdentity() {
          return {
            certificates: [
              {
                status: "issued",
                fullNameSnapshot: "Rahul Kumar",
                fatherNameSnapshot: "Mohammad Kumar",
                courseNameSnapshot: "Web Development",
                certificateNo: "JAWEB/26000001",
              },
            ],
            settings: {
              key: "institute",
              registrationNo: "DL08/0036825",
            },
          };
        },
        async findStudentsByIdentity() {
          return [SAMPLE_STUDENTS[0]];
        },
      },
    });

    const res = await service.verifyCertificate({
      fullName: "Rahul Kumar",
      fatherName: "Mohammad Kumar",
      courseName: "Advanced Excel",
    });

    assert.equal(res.verified, true);
    assert.equal(res.data.courseName, "Advanced Excel");
    assert.equal(res.data.certificate.certificateNo, "");
    assert.equal(res.data.certificate.registrationNo, "DL08/0036825");
    assert.equal(res.data.certificate.status, "verified");
  });
});
