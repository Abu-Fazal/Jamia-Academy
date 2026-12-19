import { CertificateCounter } from "../models/certificate-counter.model.js";
import { normalizeUpperText } from "../utils/normalize-certificate-data.js";

function isDuplicateKeyError(error) {
  return error?.code === 11000 || error?.cause?.code === 11000;
}

export function createCounterRepository({
  CounterModel = CertificateCounter,
  maxUpsertAttempts = 3,
} = {}) {
  if (!Number.isInteger(maxUpsertAttempts) || maxUpsertAttempts < 1) {
    throw new TypeError("maxUpsertAttempts must be a positive whole number");
  }

  return {
    async nextSequence(counterKey) {
      const key = normalizeUpperText(counterKey);
      if (!key) {
        throw new TypeError("Certificate counter key is required");
      }

      for (let attempt = 1; attempt <= maxUpsertAttempts; attempt += 1) {
        try {
          const counter = await CounterModel.findOneAndUpdate(
            { _id: key },
            { $inc: { sequence: 1 } },
            {
              new: true,
              upsert: true,
              setDefaultsOnInsert: false,
              lean: true,
            }
          );

          if (!counter || !Number.isInteger(counter.sequence)) {
            throw new Error("Counter update did not return a valid sequence");
          }

          return counter.sequence;
        } catch (error) {
          if (isDuplicateKeyError(error) && attempt < maxUpsertAttempts) {
            continue;
          }
          throw error;
        }
      }

      throw new Error("Unable to allocate certificate counter sequence");
    },
  };
}
