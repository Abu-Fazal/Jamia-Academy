import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AppError } from "../../../shared/errors/app-error.js";
import { CERTIFICATE_MESSAGES } from "../certificate.constants.js";
import { createCertificateService } from "../certificate.service.js";

const SAMPLE_STUDENTS = [
  {
    fullName: "Rahul Kumar",
    fatherName: "Mohammad Kumar",
    normalizedFullName: "rahul kumar",
    normalizedFatherName: "mohammad kumar",
    phone: "9876543210",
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
    phone: "9123456789",
    courses: [{ name: "Web Development", completedAt: "2026-09-01" }],
  },
  {
    fullName: "Ayesha Khan",
    fatherName: "Tariq Khan",
    phone: null,
    courses: [{ name: "Graphic Design", completedAt: "2026-08-20" }],
  },
];

function makeService(records = SAMPLE_STUDENTS, connectImpl = async () => {}) {
  return createCertificateService({
    connectDb: connectImpl,
    repository: {
      async findStudentsByIdentity({ normalizedFullName, normalizedFatherName }) {
        return records.filter(
          (item) =>
            item.fullName.toLowerCase() === normalizedFullName &&
            item.fatherName.toLowerCase() === normalizedFatherName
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
      phone: "",
    });

    assert.equal(res.verified, true);
    assert.deepEqual(res.data, {
      fullName: "Rahul Kumar",
      courseName: "Advanced Excel",
      message:
        "Congratulations, Rahul Kumar! You have successfully completed the Advanced Excel course at Jamia Academy.",
    });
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

  it("disambiguates duplicate student names using optional phone or course", async () => {
    const service = makeService();
    const res = await service.verifyCertificate({
      fullName: "Rahul Kumar",
      fatherName: "Mohammad Kumar",
      courseName: "Web Development",
      phone: "9123456789",
    });

    assert.equal(res.verified, true);
    assert.equal(res.data.courseName, "Web Development");
  });

  it("rejects when supplied phone mismatches stored student phone", async () => {
    const service = makeService();
    const res = await service.verifyCertificate({
      fullName: "Rahul Kumar",
      fatherName: "Mohammad Kumar",
      courseName: "Web Development",
      phone: "9999999999",
    });

    assert.equal(res.verified, false);
    assert.equal(res.message, CERTIFICATE_MESSAGES.NOT_FOUND);
  });

  it("verifies student when DB phone is null even if optional phone is passed", async () => {
    const service = makeService();
    const res = await service.verifyCertificate({
      fullName: "Ayesha Khan",
      fatherName: "Tariq Khan",
      courseName: "Graphic Design",
      phone: "9876500000",
    });

    assert.equal(res.verified, true);
    assert.equal(res.data.fullName, "Ayesha Khan");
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
});
