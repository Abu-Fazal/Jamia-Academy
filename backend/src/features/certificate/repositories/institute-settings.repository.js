import { INSTITUTE_SETTINGS_KEY } from "../certificate.constants.js";
import { InstituteSettings } from "../models/institute-settings.model.js";
import { normalizeDisplayText } from "../utils/normalize-student-data.js";

export function createInstituteSettingsRepository({
  InstituteSettingsModel = InstituteSettings,
} = {}) {
  return {
    async findByKey(key = INSTITUTE_SETTINGS_KEY) {
      const normalizedKey = normalizeDisplayText(key).toLowerCase();
      if (!normalizedKey) {
        throw new TypeError("Institute settings key is required");
      }

      return InstituteSettingsModel.findOne({ key: normalizedKey }).lean();
    },
  };
}
