import {
  FiClock,
  FiFileText,
  FiGlobe,
  FiRefreshCw,
  FiSearch,
  FiUser,
} from "react-icons/fi";
import { LoadingSpinner } from "../../../certificate/components/LoadingSpinner";
import {
  BUTTON_SECONDARY,
  CARD_CLASS,
  INPUT_CLASS,
  SUB_CARD_CLASS,
} from "../../utils/adminDashboard.utils";
import { Message, PaginationControls } from "../AdminUi";

function formatAuditTimestamp(value) {
  if (!value) {
    return "Unknown time";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return String(value);
  }
  return date.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "medium",
  });
}

function formatChangeValue(value) {
  if (value === null || value === undefined) {
    return "None";
  }
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

export function AdminAuditLogsTab({ resource }) {
  const items = resource.items || [];

  return (
    <section className={CARD_CLASS}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-[Poppins] text-xl font-bold text-white">
            Audit Logs
          </h2>
          <p className="mt-1 text-sm text-white/55">
            Append-only record of administrative certificate, course, student,
            and settings actions.
          </p>
        </div>
        <button
          type="button"
          onClick={resource.reload}
          disabled={resource.isLoading}
          className={BUTTON_SECONDARY}
        >
          <FiRefreshCw className="h-4 w-4" aria-hidden="true" />
          Refresh
        </button>
      </div>

      <div className="relative mt-5">
        <FiSearch
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40"
          aria-hidden="true"
        />
        <input
          type="search"
          value={resource.searchInput}
          onChange={(event) => resource.setSearchInput(event.target.value)}
          placeholder="Search admin, action, entity, or entity ID"
          aria-label="Search audit logs"
          className={`${INPUT_CLASS} pl-10`}
        />
      </div>
      <p className="mt-1 text-[11px] text-white/45">
        Showing {items.length} of {resource.total} audit logs.
      </p>
      {resource.error ? (
        <Message tone="error" message={resource.error} />
      ) : null}

      {resource.isLoading && items.length === 0 ? (
        <div className="mt-5 flex items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03] py-12">
          <LoadingSpinner className="h-6 w-6 text-[#2A9D8F]" />
        </div>
      ) : items.length === 0 ? (
        <p className="mt-5 rounded-2xl border border-dashed border-white/15 p-8 text-center text-sm leading-relaxed text-white/55">
          {resource.searchInput.trim()
            ? "No audit logs matched this search."
            : "No administrative actions have been recorded yet."}
        </p>
      ) : (
        <ul className="mt-5 flex flex-col gap-4">
          {items.map((log) => {
            const isDestructive = /revoke|delete/i.test(log.action || "");
            return (
              <li
                key={log.id || `${log.action}-${log.createdAt}`}
                className={SUB_CARD_CLASS}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-2 font-[Poppins] text-base font-bold text-white">
                      <FiFileText
                        className="h-4 w-4 shrink-0 text-[#9BE3D9]"
                        aria-hidden="true"
                      />
                      <span className="break-all">{log.action || "Unknown action"}</span>
                    </p>
                    <p className="mt-1 text-xs text-white/50">
                      {log.entityType || "Unknown entity"}
                      {log.entityId ? ` · ${log.entityId}` : ""}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] ${
                      isDestructive
                        ? "border-[#E63946]/40 bg-[#E63946]/12 text-[#FFB4B9]"
                        : "border-[#2A9D8F]/40 bg-[#2A9D8F]/12 text-[#9BE3D9]"
                    }`}
                  >
                    {isDestructive ? "Restricted Action" : "Admin Action"}
                  </span>
                </div>

                <dl className="mt-4 grid grid-cols-1 gap-3 rounded-2xl border border-white/10 bg-black/10 p-3.5 text-xs sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <dt className="flex items-center gap-1.5 text-white/40">
                      <FiUser className="h-3.5 w-3.5" aria-hidden="true" />
                      Admin
                    </dt>
                    <dd className="mt-1 break-all font-medium text-white/80">
                      {log.admin || "unknown"}
                      {log.adminRole ? ` (${log.adminRole})` : ""}
                    </dd>
                  </div>
                  <div>
                    <dt className="flex items-center gap-1.5 text-white/40">
                      <FiClock className="h-3.5 w-3.5" aria-hidden="true" />
                      Timestamp
                    </dt>
                    <dd className="mt-1 font-medium text-white/80">
                      {formatAuditTimestamp(log.createdAt)}
                    </dd>
                  </div>
                  <div>
                    <dt className="flex items-center gap-1.5 text-white/40">
                      <FiGlobe className="h-3.5 w-3.5" aria-hidden="true" />
                      IP Address
                    </dt>
                    <dd className="mt-1 break-all font-medium text-white/80">
                      {log.ipAddress || "Not recorded"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-white/40">User Agent</dt>
                    <dd className="mt-1 break-all font-medium text-white/80">
                      {log.userAgent || "Not recorded"}
                    </dd>
                  </div>
                </dl>

                {log.before || log.after ? (
                  <details className="mt-3 rounded-2xl border border-white/10 bg-black/10 px-3.5 py-3 text-xs text-white/65">
                    <summary className="cursor-pointer select-none font-medium text-white/70">
                      View before and after values
                    </summary>
                    <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/40">
                          Before
                        </p>
                        <pre className="mt-1.5 max-h-56 overflow-auto whitespace-pre-wrap break-all rounded-xl border border-white/10 bg-black/20 p-3 text-[11px] leading-relaxed text-white/70">
                          {formatChangeValue(log.before)}
                        </pre>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/40">
                          After
                        </p>
                        <pre className="mt-1.5 max-h-56 overflow-auto whitespace-pre-wrap break-all rounded-xl border border-white/10 bg-black/20 p-3 text-[11px] leading-relaxed text-white/70">
                          {formatChangeValue(log.after)}
                        </pre>
                      </div>
                    </div>
                  </details>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <PaginationControls
        pagination={resource.pagination}
        isLoading={resource.isLoading}
        onPageChange={resource.setPage}
      />
    </section>
  );
}
