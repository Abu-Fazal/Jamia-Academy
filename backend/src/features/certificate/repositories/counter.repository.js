import { CertificateCounter } from "../models/certificate-counter.model.js";
import { normalizeUpperText } from "../utils/normalize-certificate-data.js";

function isDuplicateKeyError(error) {
  return error?.code === 11000 || error?.cause?.code === 11000;
}

function normalizeCounterKey(counterKey) {
  const key = normalizeUpperText(counterKey);
  if (!key) {
    throw new TypeError("Certificate counter key is required");
  }
  return key;
}

export function createCounterRepository({
  CounterModel = CertificateCounter,
  maxUpsertAttempts = 3,
} = {}) {
  if (!Number.isInteger(maxUpsertAttempts) || maxUpsertAttempts < 1) {
    throw new TypeError("maxUpsertAttempts must be a positive whole number");
  }

  return {
    async nextSequence(counterKey, options = {}) {
      const key = normalizeCounterKey(counterKey);

      for (let attempt = 1; attempt <= maxUpsertAttempts; attempt += 1) {
        try {
          const updateOptions = {
            new: true,
            upsert: true,
            setDefaultsOnInsert: false,
            lean: true,
          };
          if (options?.session) {
            updateOptions.session = options.session;
          }

          const counter = await CounterModel.findOneAndUpdate(
            { _id: key },
            { $inc: { sequence: 1 } },
            updateOptions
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

    async releaseSequence(counterKey, sequence, options = {}) {
      const key = normalizeCounterKey(counterKey);
      if (!Number.isInteger(sequence) || sequence < 1) {
        throw new TypeError("Certificate counter sequence must be a positive integer");
      }

      const updateOptions = { new: true, lean: true };
      if (options?.session) {
        updateOptions.session = options.session;
      }

      // Only release when this allocation is still the latest sequence. If a
      // concurrent request advanced the counter, the sequence stays consumed
      // instead of overlapping another certificate number.
      const released = await CounterModel.findOneAndUpdate(
        { _id: key, sequence },
        { $inc: { sequence: -1 } },
        updateOptions
      );

      return Boolean(released);
    },
  };
}
