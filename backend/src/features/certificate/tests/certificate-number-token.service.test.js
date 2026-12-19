import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AppError } from "../../../shared/errors/app-error.js";
import { createCertificateNumberService } from "../services/certificate-number.service.js";
import { createCertificateTokenService } from "../services/certificate-token.service.js";
import {
  buildCertificateCounterKey,
  formatCertificateNumber,
  getCertificateYearCode,
} from "../utils/format-certificate-number.js";

const ISSUE_DATE = new Date("2026-12-12T00:00:00.000Z");

describe("certificate number generation", () => {
  it("formats certificate numbers and counter keys predictably", () => {
    assert.equal(getCertificateYearCode(ISSUE_DATE), "26");
    assert.equal(
      buildCertificateCounterKey({ courseCode: " adfa ", issueDate: ISSUE_DATE }),
      "ADFA-26"
    );
    assert.equal(
      formatCertificateNumber({
        certificatePrefix: " ja ",
        courseCode: " adfa ",
        issueDate: ISSUE_DATE,
        sequence: 102301,
      }),
      "JAADFA/26102301"
    );
    assert.equal(
      formatCertificateNumber({
        certificatePrefix: "JA",
        courseCode: "ADFA",
        issueDate: ISSUE_DATE,
        sequence: 1,
      }),
      "JAADFA/26000001"
    );
    assert.equal(
      formatCertificateNumber({
        certificatePrefix: "JA",
        courseCode: "ADFA",
        issueDate: new Date("2029-01-01T00:00:00.000Z"),
        sequence: 1,
      }),
      "JAADFA/29000001"
    );
  });

  it("rejects invalid prefix, code, date, and sequence values", () => {
    assert.throws(
      () => buildCertificateCounterKey({ courseCode: "!", issueDate: ISSUE_DATE }),
      TypeError
    );
    assert.throws(
      () => buildCertificateCounterKey({ courseCode: "ADFA", issueDate: new Date("invalid") }),
      TypeError
    );
    assert.throws(
      () =>
        formatCertificateNumber({
          certificatePrefix: "J",
          courseCode: "ADFA",
          issueDate: ISSUE_DATE,
          sequence: 1,
        }),
      TypeError
    );
    assert.throws(
      () =>
        formatCertificateNumber({
          certificatePrefix: "JA",
          courseCode: "ADFA",
          issueDate: ISSUE_DATE,
          sequence: 0,
        }),
      RangeError
    );
    assert.throws(
      () =>
        formatCertificateNumber({
          certificatePrefix: "JA",
          courseCode: "ADFA",
          issueDate: ISSUE_DATE,
          sequence: 1.5,
        }),
      RangeError
    );
    assert.throws(
      () =>
        formatCertificateNumber({
          certificatePrefix: "JA",
          courseCode: "ADFA",
          issueDate: ISSUE_DATE,
          sequence: 1000000,
        }),
      RangeError
    );
  });

  it("allocates the next sequence from the atomic counter repository", async () => {
    const counterKeys = [];
    const service = createCertificateNumberService({
      counterRepository: {
        async nextSequence(counterKey) {
          counterKeys.push(counterKey);
          return 102301;
        },
      },
    });

    const certificateNo = await service.generateNextCertificateNumber({
      certificatePrefix: "JA",
      courseCode: "ADFA",
      issueDate: ISSUE_DATE,
    });

    assert.equal(certificateNo, "JAADFA/26102301");
    assert.deepEqual(counterKeys, ["ADFA-26"]);
  });

  it("validates configuration before consuming a counter sequence", async () => {
    let counterCalled = false;
    const service = createCertificateNumberService({
      counterRepository: {
        async nextSequence() {
          counterCalled = true;
          return 1;
        },
      },
    });

    await assert.rejects(
      () =>
        service.generateNextCertificateNumber({
          certificatePrefix: "J",
          courseCode: "ADFA",
          issueDate: ISSUE_DATE,
        }),
      (error) =>
        error instanceof AppError &&
        error.code === "INVALID_NUMBERING_CONFIG" &&
        error.statusCode === 503
    );
    assert.equal(counterCalled, false);
  });

  it("rejects exhausted or invalid counter sequences", async () => {
    const exhaustedService = createCertificateNumberService({
      counterRepository: {
        async nextSequence() {
          return 1000;
        },
      },
      maxSequence: 999,
    });

    await assert.rejects(
      () =>
        exhaustedService.generateNextCertificateNumber({
          certificatePrefix: "JA",
          courseCode: "ADFA",
          issueDate: ISSUE_DATE,
        }),
      (error) =>
        error instanceof AppError &&
        error.code === "CERTIFICATE_SEQUENCE_EXHAUSTED" &&
        error.statusCode === 503
    );

    const invalidSequenceService = createCertificateNumberService({
      counterRepository: {
        async nextSequence() {
          return 0;
        },
      },
    });

    await assert.rejects(
      () =>
        invalidSequenceService.generateNextCertificateNumber({
          certificatePrefix: "JA",
          courseCode: "ADFA",
          issueDate: ISSUE_DATE,
        }),
      (error) =>
        error instanceof AppError &&
        error.code === "INVALID_COUNTER_SEQUENCE" &&
        error.statusCode === 503
    );
  });
});

describe("certificate verification token generation", () => {
  it("generates unique URL-safe tokens with the required length", () => {
    const service = createCertificateTokenService();
    const firstToken = service.generateToken();
    const secondToken = service.generateToken();

    assert.match(firstToken, /^[A-Za-z0-9_-]{32}$/);
    assert.match(secondToken, /^[A-Za-z0-9_-]{32}$/);
    assert.notEqual(firstToken, secondToken);
  });

  it("supports injected random bytes and rejects invalid configuration", () => {
    const deterministicService = createCertificateTokenService({
      randomBytesImpl: () => Buffer.alloc(24, 0xab),
    });

    assert.equal(deterministicService.generateToken(), deterministicService.generateToken());
    assert.throws(() => createCertificateTokenService({ byteLength: 12 }), TypeError);
    assert.throws(() => createCertificateTokenService({ randomBytesImpl: null }), TypeError);

    const invalidOutputService = createCertificateTokenService({
      randomBytesImpl: () => ({ toString: () => "" }),
    });
    assert.throws(() => invalidOutputService.generateToken(), Error);
  });
});
