import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FiAlertTriangle,
  FiAward,
  FiBookOpen,
  FiFileText,
  FiLayers,
  FiLogOut,
  FiRefreshCw,
  FiSettings,
  FiUsers,
} from "react-icons/fi";
import { LoadingSpinner } from "../../certificate/components/LoadingSpinner";
import {
  listAdminAuditLogs,
  listAdminCertificates,
  listAdminCourses,
  listAdminStudents,
  getAdminSettings,
} from "../utils/adminApi";
import {
  BUTTON_PRIMARY,
  BUTTON_SECONDARY,
  CARD_CLASS,
  DEFAULT_LIST_LIMIT,
  getErrorMessage,
} from "../utils/adminDashboard.utils";
import { usePaginatedResource } from "../hooks/usePaginatedResource";
import { AdminAuditLogsTab } from "./tabs/AdminAuditLogsTab";
import { AdminCertificatesTab } from "./tabs/AdminCertificatesTab";
import { AdminCoursesTab } from "./tabs/AdminCoursesTab";
import { AdminIssueTab } from "./tabs/AdminIssueTab";
import { AdminSettingsTab } from "./tabs/AdminSettingsTab";
import { AdminStudentsTab } from "./tabs/AdminStudentsTab";

export function AdminDashboard({ token, onLogout, onSessionExpired }) {
  const [activeTab, setActiveTab] = useState("issue");
  const [reloadKey, setReloadKey] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [settings, setSettings] = useState(null);
  const [issuedCertificate, setIssuedCertificate] = useState(null);
  const [certificateStatusFilter, setCertificateStatusFilter] = useState("all");

  const handleApiError = useCallback(
    (error, fallback) => {
      if (error?.status === 401) {
        onSessionExpired?.();
        return "";
      }
      return getErrorMessage(error, fallback);
    },
    [onSessionExpired]
  );

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    async function loadSettings() {
      setIsLoading(true);
      setLoadError("");

      try {
        let settingsData = null;
        try {
          settingsData = await getAdminSettings(token, controller.signal);
        } catch (error) {
          if (error?.status !== 404) {
            throw error;
          }
        }

        if (!isActive) {
          return;
        }
        setSettings(settingsData);
      } catch (error) {
        if (!isActive || error?.name === "AbortError") {
          return;
        }
        const message = handleApiError(
          error,
          "Unable to load admin settings."
        );
        if (message) {
          setLoadError(message);
        }
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    loadSettings();

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [handleApiError, reloadKey, token]);

  const coursesResource = usePaginatedResource({
    token,
    fetcher: listAdminCourses,
    limit: DEFAULT_LIST_LIMIT,
    onError: handleApiError,
  });

  const studentsResource = usePaginatedResource({
    token,
    fetcher: listAdminStudents,
    limit: DEFAULT_LIST_LIMIT,
    onError: handleApiError,
  });

  const certificateFilters = useMemo(
    () =>
      certificateStatusFilter === "all"
        ? {}
        : { status: certificateStatusFilter },
    [certificateStatusFilter]
  );

  const certificatesResource = usePaginatedResource({
    token,
    fetcher: listAdminCertificates,
    limit: DEFAULT_LIST_LIMIT,
    filters: certificateFilters,
    onError: handleApiError,
  });

  const auditLogsResource = usePaginatedResource({
    token,
    fetcher: listAdminAuditLogs,
    limit: DEFAULT_LIST_LIMIT,
    onError: handleApiError,
  });

  const reloadCertificates = certificatesResource.reload;

  const handleIssued = useCallback(
    (created) => {
      setIssuedCertificate(created);
      reloadCertificates();
    },
    [reloadCertificates]
  );

  const handleCertificateUpdated = useCallback((updated) => {
    setIssuedCertificate((previous) =>
      previous && previous.id === updated.id ? updated : previous
    );
  }, []);

  const hasSettings = Boolean(
    settings?.registrationNo && settings?.certificatePrefix
  );

  const tabs = [
    { id: "issue", label: "Issue Certificate", icon: FiAward },
    {
      id: "certificates",
      label: `Certificates (${certificatesResource.total})`,
      icon: FiLayers,
    },
    {
      id: "courses",
      label: `Courses (${coursesResource.total})`,
      icon: FiBookOpen,
    },
    {
      id: "students",
      label: `Students (${studentsResource.total})`,
      icon: FiUsers,
    },
    {
      id: "audit",
      label: `Audit Logs (${auditLogsResource.total})`,
      icon: FiFileText,
    },
    { id: "settings", label: "Settings", icon: FiSettings },
  ];

  if (isLoading) {
    return (
      <div
        className={`${CARD_CLASS} mx-auto flex max-w-6xl flex-col items-center justify-center py-16 text-center`}
      >
        <LoadingSpinner className="h-8 w-8 text-[#2A9D8F]" />
        <p className="mt-4 text-sm text-white/65">Loading admin panel...</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className={`${CARD_CLASS} mx-auto max-w-2xl text-center`}>
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E63946]/40 bg-[#E63946]/12 text-[#FFB4B9]">
          <FiAlertTriangle className="h-6 w-6" aria-hidden="true" />
        </span>
        <h1 className="mt-4 font-[Poppins] text-2xl font-bold text-white">
          Unable To Load Admin Panel
        </h1>
        <p role="alert" className="mt-2 text-sm leading-relaxed text-white/65">
          {loadError}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => setReloadKey((value) => value + 1)}
            className={BUTTON_PRIMARY}
          >
            <FiRefreshCw className="h-4 w-4" aria-hidden="true" />
            Retry
          </button>
          <button type="button" onClick={onLogout} className={BUTTON_SECONDARY}>
            <FiLogOut className="h-4 w-4" aria-hidden="true" />
            Logout
          </button>
        </div>
      </div>
    );
  }

  return (
    <section
      className="mx-auto w-full max-w-6xl text-white"
      aria-label="Admin panel"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F4A261]">
            Jamia Academy
          </p>
          <h1 className="mt-1 font-[Poppins] text-3xl font-extrabold tracking-tight sm:text-4xl">
            Certificate Admin
          </h1>
          <p className="mt-1 text-sm text-white/55">
            Manage settings, courses, students, and issue, verify, download, or
            revoke certificates.
          </p>
        </div>
        <button type="button" onClick={onLogout} className={BUTTON_SECONDARY}>
          <FiLogOut className="h-4 w-4" aria-hidden="true" />
          Logout
        </button>
      </div>

      <nav
        aria-label="Admin sections"
        className="mb-5 flex flex-wrap gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-1.5"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-current={isActive ? "page" : undefined}
              className={`inline-flex h-10 min-w-[132px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold transition sm:text-sm ${
                isActive
                  ? "bg-[#2A9D8F] text-white shadow-[0_6px_20px_rgba(42,157,143,0.28)]"
                  : "text-white/65 hover:bg-white/[0.08] hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </nav>

      {activeTab === "settings" && (
        <AdminSettingsTab
          key={settings?.updatedAt || "settings"}
          token={token}
          settings={settings}
          onSettingsSaved={setSettings}
          handleApiError={handleApiError}
        />
      )}

      {activeTab === "courses" && (
        <AdminCoursesTab
          token={token}
          resource={coursesResource}
          handleApiError={handleApiError}
        />
      )}

      {activeTab === "students" && (
        <AdminStudentsTab
          token={token}
          resource={studentsResource}
          handleApiError={handleApiError}
        />
      )}

      {activeTab === "issue" && (
        <AdminIssueTab
          token={token}
          handleApiError={handleApiError}
          hasSettings={hasSettings}
          setActiveTab={setActiveTab}
          issuedCertificate={issuedCertificate}
          onIssued={handleIssued}
          settings={settings}
        />
      )}

      {activeTab === "certificates" && (
        <AdminCertificatesTab
          token={token}
          resource={certificatesResource}
          settings={settings}
          handleApiError={handleApiError}
          statusFilter={certificateStatusFilter}
          onStatusFilterChange={setCertificateStatusFilter}
          onCertificateUpdated={handleCertificateUpdated}
        />
      )}

      {activeTab === "audit" && (
        <AdminAuditLogsTab resource={auditLogsResource} />
      )}
    </section>
  );
}

export default AdminDashboard;
