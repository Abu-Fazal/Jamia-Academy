import { useState } from "react";
import { FiSave } from "react-icons/fi";
import { LoadingSpinner } from "../../../certificate/components/LoadingSpinner";
import { updateAdminSettings } from "../../utils/adminApi";
import {
  BUTTON_PRIMARY,
  CARD_CLASS,
  DEFAULT_VERIFICATION_URL,
  INPUT_CLASS,
  validateSettingsInput,
} from "../../utils/adminDashboard.utils";
import { FieldLabel, Message } from "../AdminUi";

export function AdminSettingsTab({ token, settings, onSettingsSaved, handleApiError }) {
  const [settingsForm, setSettingsForm] = useState({
    registrationNo: settings?.registrationNo || "",
    certificatePrefix: settings?.certificatePrefix || "",
    verificationBaseUrl:
      settings?.verificationBaseUrl || DEFAULT_VERIFICATION_URL,
  });
  const [settingsMessage, setSettingsMessage] = useState({
    tone: "",
    message: "",
  });
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  const hasSettings = Boolean(
    settings?.registrationNo && settings?.certificatePrefix
  );

  const handleSaveSettings = async (event) => {
    event.preventDefault();
    if (isSavingSettings) {
      return;
    }

    const validation = validateSettingsInput(settingsForm);
    if (validation.error) {
      setSettingsMessage({ tone: "error", message: validation.error });
      return;
    }

    setIsSavingSettings(true);
    setSettingsMessage({ tone: "", message: "" });

    try {
      const saved = await updateAdminSettings(token, validation.values);
      if (!saved) {
        throw new Error("Institute settings response was empty.");
      }

      onSettingsSaved(saved);
      setSettingsForm({
        registrationNo: saved.registrationNo || validation.values.registrationNo,
        certificatePrefix:
          saved.certificatePrefix || validation.values.certificatePrefix,
        verificationBaseUrl:
          saved.verificationBaseUrl || validation.values.verificationBaseUrl,
      });
      setSettingsMessage({
        tone: "success",
        message: "Institute certificate settings saved.",
      });
    } catch (error) {
      const message = handleApiError(
        error,
        "Unable to save institute settings."
      );
      if (message) {
        setSettingsMessage({ tone: "error", message });
      }
    } finally {
      setIsSavingSettings(false);
    }
  };

  return (
    <section className={CARD_CLASS}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-[Poppins] text-xl font-bold text-white">
            Institute Certificate Settings
          </h2>
          <p className="mt-1 text-sm text-white/55">
            Registration number and certificate prefix are applied to every
            newly issued certificate.
          </p>
        </div>
        <span
          className={`rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] ${
            hasSettings
              ? "border-[#2A9D8F]/40 bg-[#2A9D8F]/12 text-[#9BE3D9]"
              : "border-[#F4A261]/40 bg-[#F4A261]/12 text-[#FFD166]"
          }`}
        >
          {hasSettings ? "Configured" : "Not Configured"}
        </span>
      </div>

      <form
        onSubmit={handleSaveSettings}
        noValidate
        className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3"
      >
        <div>
          <FieldLabel htmlFor="admin-registration-no">
            Registration No.
          </FieldLabel>
          <input
            id="admin-registration-no"
            type="text"
            required
            aria-required="true"
            maxLength={40}
            value={settingsForm.registrationNo}
            onChange={(event) =>
              setSettingsForm((previous) => ({
                ...previous,
                registrationNo: event.target.value,
              }))
            }
            placeholder="DL08/0036825"
            disabled={isSavingSettings}
            className={INPUT_CLASS}
          />
          <p className="mt-1 text-[11px] text-white/45">
            3 to 40 characters using letters, digits, / or -.
          </p>
        </div>
        <div>
          <FieldLabel htmlFor="admin-certificate-prefix">
            Certificate Prefix
          </FieldLabel>
          <input
            id="admin-certificate-prefix"
            type="text"
            required
            aria-required="true"
            maxLength={8}
            value={settingsForm.certificatePrefix}
            onChange={(event) =>
              setSettingsForm((previous) => ({
                ...previous,
                certificatePrefix: event.target.value,
              }))
            }
            placeholder="JA"
            disabled={isSavingSettings}
            className={INPUT_CLASS}
          />
          <p className="mt-1 text-[11px] text-white/45">
            2 to 8 uppercase letters, for example JA.
          </p>
        </div>
        <div>
          <FieldLabel htmlFor="admin-verification-url">
            Verification Base URL
          </FieldLabel>
          <input
            id="admin-verification-url"
            type="url"
            required
            aria-required="true"
            maxLength={200}
            value={settingsForm.verificationBaseUrl}
            onChange={(event) =>
              setSettingsForm((previous) => ({
                ...previous,
                verificationBaseUrl: event.target.value,
              }))
            }
            placeholder={DEFAULT_VERIFICATION_URL}
            disabled={isSavingSettings}
            className={INPUT_CLASS}
          />
          <p className="mt-1 text-[11px] text-white/45">
            Production: https://www.jamiaacademy.in/certificate. Local testing:
            http://localhost:5173/certificate.
          </p>
        </div>
        <div className="md:col-span-3">
          <p className="mb-3 text-[11px] text-white/45">
            All fields marked * are required.
          </p>
          <button
            type="submit"
            disabled={isSavingSettings}
            className={BUTTON_PRIMARY}
          >
            {isSavingSettings ? (
              <LoadingSpinner className="h-4 w-4" />
            ) : (
              <FiSave className="h-4 w-4" aria-hidden="true" />
            )}
            {isSavingSettings ? "Saving..." : "Save Settings"}
          </button>
          <Message {...settingsMessage} />
        </div>
      </form>
    </section>
  );
}
