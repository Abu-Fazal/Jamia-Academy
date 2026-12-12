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
});
