/* ──────────────────────────────────────────
   Fellow Impact Reports – List Page
   (Most Significant Change – End of Programme)
   Mentors: full submit/draft/manage view + Fellows Remaining strip.
   Higher roles: strictly read-only, grouped by mentor.
   ────────────────────────────────────────── */
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  FileDown,
  FilePen,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { Header } from "@/components/layout";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { api, type Fellow, type FellowImpactReport } from "@/lib/api-client";
import { GEOPOLITICAL_ZONES, STATES, UserRole } from "@/lib/constants";
import { safeFormatISO } from "@/lib/date-helpers";
import { exportToCSV } from "@/lib/export";
import {
  FELLOW_IMPACT_QUESTIONS,
  countAnsweredQuestions,
} from "@/lib/fellow-impact-questions";

interface MentorGroup {
  key: string;
  mentorId: string;
  label: string;
  reports: FellowImpactReport[];
}

function groupReportsByMentor(reports: FellowImpactReport[]): MentorGroup[] {
  const map = new Map<string, MentorGroup>();
  for (const r of reports) {
    const mentorId = String(r.mentor?._id ?? "unknown");
    let group = map.get(mentorId);
    if (!group) {
      group = {
        key: `mentor:${mentorId}`,
        mentorId,
        label: r.mentorName || r.mentor?.authId?.name || "Unknown mentor",
        reports: [],
      };
      map.set(mentorId, group);
    }
    group.reports.push(r);
  }
  return Array.from(map.values());
}

/* ─── Drafts Modal (Mentors only) ────────── */
function DraftsModal({
  open,
  onClose,
  onChanged,
}: {
  open: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [drafts, setDrafts] = useState<FellowImpactReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await api.reports.fellowImpact.list({ status: "draft", limit: "100" });
      setDrafts(result.data);
    } catch (err) {
      setError((err as Error).message ?? "Failed to load drafts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) load();
  }, [open, load]);

  if (!open) return null;

  const handleDelete = async (id: string) => {
    if (!window.confirm("Discard this draft? This cannot be undone.")) return;
    setDeletingId(id);
    try {
      await api.reports.fellowImpact.delete(id);
      await load();
      onChanged();
    } catch (err) {
      setError((err as Error).message ?? "Failed to discard draft.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="impact-drafts-title"
    >
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b">
          <div>
            <h2 id="impact-drafts-title" className="text-lg font-semibold text-gray-900">
              Saved Impact Report Drafts
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Private until you submit them. Pick up right where you left off.
            </p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-2">
          {error && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded p-2">
              {error}
            </p>
          )}
          {loading ? (
            <p className="text-sm text-gray-400 text-center py-8">Loading drafts…</p>
          ) : !drafts.length ? (
            <p className="text-sm text-gray-500 text-center py-8">
              You have no saved impact report drafts.
            </p>
          ) : (
            drafts.map((d) => {
              const answered = countAnsweredQuestions(d);
              return (
                <div
                  key={d._id}
                  className="flex items-center justify-between gap-3 border rounded-lg p-3 hover:bg-gray-50"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-sm text-gray-900 truncate">{d.fellowName}</p>
                    <p className="text-xs text-gray-500">
                      {d.fellowLGA || "—"} · {answered}/{FELLOW_IMPACT_QUESTIONS.length} prompts · Updated{" "}
                      {safeFormatISO(d.updatedAt, "dd MMM yyyy")}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Link href={`/reports/fellow-impact/${d._id}/edit`} onClick={onClose}>
                      <Button size="sm" variant="outline">
                        Continue
                      </Button>
                    </Link>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Discard draft for ${d.fellowName}`}
                      disabled={deletingId === d._id}
                      onClick={() => handleDelete(d._id)}
                    >
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="px-5 py-3 border-t flex justify-end">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function FellowImpactReportsPage() {
  const { data: session, status: sessionStatus } = useSession();
  const userRole = session?.user?.role;
  const isMentor = userRole === UserRole.MENTOR;
  // Higher roles are strictly read-only
  const canCreate = isMentor;
  const canDelete = isMentor;
  const groupByMentor = userRole !== undefined && !isMentor;

  const [reports, setReports] = useState<FellowImpactReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(100);
  const [mentorsPerPage, setMentorsPerPage] = useState(10);
  const [reportTotal, setReportTotal] = useState(0);
  const [fellowCounts, setFellowCounts] = useState<Record<string, number>>({});

  // Mentor completion & remaining fellows
  const [myFellows, setMyFellows] = useState<Fellow[]>([]);
  const [myDrafts, setMyDrafts] = useState<FellowImpactReport[]>([]);
  const [showDrafts, setShowDrafts] = useState(false);

  // Filters
  const [nameFilter, setNameFilter] = useState("");
  const [debouncedName, setDebouncedName] = useState("");
  const [mentorFilter, setMentorFilter] = useState("");
  const [debouncedMentor, setDebouncedMentor] = useState("");
  const [stateFilter, setStateFilter] = useState("");
  const [zoneFilter, setZoneFilter] = useState("");
  const [scopedStates, setScopedStates] = useState<string[]>([]);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [exportingCsv, setExportingCsv] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedName(nameFilter.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [nameFilter]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedMentor(mentorFilter.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [mentorFilter]);

  const fetchReports = useCallback(async () => {
    if (sessionStatus === "loading") return;
    setLoading(true);
    try {
      const params: Record<string, string> = { page: String(page) };
      if (stateFilter) params.state = stateFilter;
      if (zoneFilter) params.zone = zoneFilter;
      if (debouncedName) params.q = debouncedName;

      if (groupByMentor) {
        params.sort = "mentor";
        params.mentorsPerPage = String(mentorsPerPage);
        if (debouncedMentor) params.mentorQ = debouncedMentor;
      } else {
        params.limit = String(pageSize);
      }

      const result = await api.reports.fellowImpact.list(params);
      setReports(result.data);
      setPagination(result.pagination);
      setReportTotal(result.totalReports ?? result.pagination.total);
      setFellowCounts(result.mentorFellowCounts ?? {});
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  }, [
    sessionStatus,
    page,
    pageSize,
    mentorsPerPage,
    stateFilter,
    zoneFilter,
    debouncedName,
    debouncedMentor,
    groupByMentor,
  ]);

  const fetchMentorHelpers = useCallback(async () => {
    if (!isMentor) return;
    try {
      const [fellowsRes, draftsRes] = await Promise.all([
        api.fellows.list({ limit: "500" }),
        api.reports.fellowImpact.list({ status: "draft", limit: "500" }),
      ]);
      setMyFellows(fellowsRes.data);
      setMyDrafts(draftsRes.data);
    } catch {
      // non-critical
    }
  }, [isMentor]);

  useEffect(() => {
    async function fetchScopedStates() {
      if (userRole !== UserRole.COORDINATOR && userRole !== UserRole.ZONAL_DESK_OFFICER) {
        setScopedStates([]);
        return;
      }
      try {
        const res = await fetch("/api/profile");
        if (!res.ok) return;
        const data = await res.json();
        const states = (data?.roleDetails?.states ?? []) as string[];
        setScopedStates(
          Array.from(new Set(states.map((s) => String(s).toUpperCase().trim()).filter(Boolean))),
        );
      } catch {
        // no-op
      }
    }
    fetchScopedStates();
  }, [userRole]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  useEffect(() => {
    fetchMentorHelpers();
  }, [fetchMentorHelpers]);

  const groups = useMemo(() => groupReportsByMentor(reports), [reports]);
  const allGroupKeys = useMemo(() => groups.map((g) => g.key), [groups]);

  useEffect(() => {
    if (!groups.length) {
      setExpanded(new Set());
      return;
    }
    if (debouncedName || debouncedMentor) {
      setExpanded(new Set(allGroupKeys));
      return;
    }
    setExpanded(new Set([groups[0].key]));
  }, [groups, allGroupKeys, debouncedName, debouncedMentor]);

  const toggleGroup = (key: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const allExpanded = allGroupKeys.length > 0 && allGroupKeys.every((k) => expanded.has(k));

  // Mentor completion metrics
  const submittedFellowIds = useMemo(
    () =>
      new Set(
        reports.map((r) =>
          String((r.fellow as { _id?: string } | undefined)?._id ?? r.fellow ?? ""),
        ),
      ),
    [reports],
  );

  const draftByFellowId = useMemo(() => {
    const map = new Map<string, FellowImpactReport>();
    for (const d of myDrafts) {
      const fid = String((d.fellow as { _id?: string } | undefined)?._id ?? d.fellow ?? "");
      if (fid) map.set(fid, d);
    }
    return map;
  }, [myDrafts]);

  const remainingFellows = useMemo(
    () => myFellows.filter((f) => !submittedFellowIds.has(f._id)),
    [myFellows, submittedFellowIds],
  );

  const handleDelete = async (id: string, fellowName: string) => {
    if (!window.confirm(`Delete impact report for ${fellowName}? This cannot be undone.`)) {
      return;
    }
    try {
      await api.reports.fellowImpact.delete(id);
      fetchReports();
      fetchMentorHelpers();
    } catch (err) {
      alert(`Failed to delete: ${(err as Error).message}`);
    }
  };

  const handleExportCSV = async () => {
    setExportingCsv(true);
    try {
      const params: Record<string, string> = { limit: "200", page: "1" };
      if (stateFilter) params.state = stateFilter;
      if (zoneFilter) params.zone = zoneFilter;
      if (debouncedName) params.q = debouncedName;
      if (groupByMentor && debouncedMentor) params.mentorQ = debouncedMentor;

      const res = await api.reports.fellowImpact.list(params);
      const rows = res.data.map((r) => {
        const base: Record<string, string | number> = {
          "Fellow Name": r.fellowName,
          LGA: r.fellowLGA,
          State: r.state || "",
          Zone: r.zone || "",
          Qualification: r.fellowQualification || "",
          Mentor: r.mentorName || r.mentor?.authId?.name || "",
          "Number of Fellows": r.numberOfFellows ?? 0,
          "Recorded Sessions": r.recordedSessionsCount ?? 0,
          "Frequency of Contact": r.contactFrequency || "",
          "Submitted At": safeFormatISO(r.submittedAt || r.createdAt, "yyyy-MM-dd HH:mm"),
        };
        for (const q of FELLOW_IMPACT_QUESTIONS) {
          base[`Q${q.number}: ${q.shortLabel}`] = r[q.key] || "";
        }
        return base;
      });
      exportToCSV(rows, "fellow-impact-reports");
    } catch (err) {
      alert(`Export failed: ${(err as Error).message}`);
    } finally {
      setExportingCsv(false);
    }
  };

  const canFilterZone =
    userRole === UserRole.ADMIN ||
    userRole === UserRole.ME_OFFICER ||
    userRole === UserRole.TEAM_RESEARCH_LEAD;

  return (
    <>
      <Header
        title="Fellow Impact Reports"
        subtitle="End-of-programme Most Significant Change (MSC) evaluations"
      />

      <div className="p-4 sm:p-6 space-y-4">
        {/* Mentor Completion Progress + Quick-Start Remaining Fellows */}
        {isMentor && myFellows.length > 0 && (
          <Card>
            <CardContent className="pt-4 pb-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-orange-700" />
                  <span className="text-sm font-semibold text-gray-900">
                    End-of-Programme Progress: {myFellows.length - remainingFellows.length} of{" "}
                    {myFellows.length} fellow{myFellows.length === 1 ? "" : "s"} completed
                  </span>
                </div>
                <span className="text-xs text-gray-500">
                  {remainingFellows.length === 0
                    ? "All assigned fellows reported"
                    : `${remainingFellows.length} remaining`}
                </span>
              </div>

              <div className="h-2 w-full rounded-full bg-gray-100 overflow-hidden">
                <div
                  className="h-full bg-orange-600 transition-all"
                  style={{
                    width: `${Math.round(
                      ((myFellows.length - remainingFellows.length) / myFellows.length) * 100,
                    )}%`,
                  }}
                />
              </div>

              {remainingFellows.length > 0 && (
                <div className="pt-1">
                  <p className="text-xs font-medium text-gray-500 mb-2">
                    Tap a fellow below to start or resume their impact report:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {remainingFellows.map((f) => {
                      const draft = draftByFellowId.get(f._id);
                      const href = draft
                        ? `/reports/fellow-impact/${draft._id}/edit`
                        : `/reports/fellow-impact/new?fellowId=${f._id}`;
                      return (
                        <Link
                          key={f._id}
                          href={href}
                          className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 hover:bg-orange-50 hover:border-orange-300 px-3 py-2 text-xs font-medium text-gray-800 transition-colors min-h-[38px]"
                        >
                          <span>{f.name}</span>
                          {draft ? (
                            <span className="rounded-full bg-amber-100 text-amber-800 px-1.5 py-0.5 text-[10px] font-semibold">
                              Draft
                            </span>
                          ) : (
                            <Plus className="h-3.5 w-3.5 text-orange-700" />
                          )}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Toolbar & Filters */}
        <Card>
          <CardContent className="pt-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="text-sm text-gray-600">
                {reportTotal} report{reportTotal === 1 ? "" : "s"}
                {groupByMentor && pagination.total > 0 && (
                  <span className="text-gray-400">
                    {" "}
                    · {pagination.total} mentor{pagination.total === 1 ? "" : "s"}
                  </span>
                )}
              </div>

              <Input
                type="search"
                value={nameFilter}
                onChange={(e) => setNameFilter(e.target.value)}
                placeholder="Search fellow name…"
                className="w-full sm:w-52"
              />

              {groupByMentor && (
                <Input
                  type="search"
                  value={mentorFilter}
                  onChange={(e) => setMentorFilter(e.target.value)}
                  placeholder="Search mentor name…"
                  className="w-full sm:w-52"
                />
              )}

              {!isMentor && (
                <Select
                  value={stateFilter}
                  onChange={(e) => {
                    setStateFilter(e.target.value);
                    setPage(1);
                  }}
                  options={[
                    { label: "All States", value: "" },
                    ...(userRole === UserRole.COORDINATOR || userRole === UserRole.ZONAL_DESK_OFFICER
                      ? scopedStates
                      : STATES
                    ).map((s) => ({ label: s, value: s })),
                  ]}
                  className="w-full sm:w-44"
                />
              )}

              {canFilterZone && (
                <Select
                  value={zoneFilter}
                  onChange={(e) => {
                    setZoneFilter(e.target.value);
                    setPage(1);
                  }}
                  options={[
                    { label: "All Zones", value: "" },
                    ...Object.keys(GEOPOLITICAL_ZONES).map((z) => ({ label: z, value: z })),
                  ]}
                  className="w-full sm:w-44"
                />
              )}

              {groupByMentor && groups.length > 0 && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setExpanded(allExpanded ? new Set() : new Set(allGroupKeys))}
                >
                  {allExpanded ? (
                    <ChevronUp className="h-4 w-4 mr-1" />
                  ) : (
                    <ChevronDown className="h-4 w-4 mr-1" />
                  )}
                  {allExpanded ? "Collapse all" : "Expand all"}
                </Button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {reports.length > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleExportCSV}
                  disabled={exportingCsv}
                  tooltip="Export impact reports to CSV"
                >
                  <FileDown className="h-4 w-4 mr-1" />
                  {exportingCsv ? "Exporting…" : "Export CSV"}
                </Button>
              )}

              {canCreate && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowDrafts(true)}
                    tooltip="View saved impact report drafts"
                  >
                    <FilePen className="h-4 w-4 mr-1" />
                    Drafts
                    {myDrafts.length > 0 && (
                      <span className="ml-1.5 rounded-full bg-orange-100 text-orange-700 px-1.5 text-xs font-semibold">
                        {myDrafts.length}
                      </span>
                    )}
                  </Button>
                  <Link href="/reports/fellow-impact/new">
                    <Button size="sm" tooltip="Create a new fellow impact report">
                      <Plus className="h-4 w-4 mr-1" /> New Impact Report
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Mobile Cards (Mentors or ungrouped view) */}
        {!groupByMentor && (
          <div className="sm:hidden space-y-3">
            {loading ? (
              <Card>
                <CardContent className="py-8 text-center text-sm text-gray-400">
                  Loading reports…
                </CardContent>
              </Card>
            ) : !reports.length ? (
              <Card>
                <CardContent className="py-8 text-center text-sm text-gray-400 space-y-2">
                  <Sparkles className="h-7 w-7 text-gray-300 mx-auto" />
                  <p>No fellow impact reports submitted yet.</p>
                </CardContent>
              </Card>
            ) : (
              reports.map((r) => (
                <Card key={r._id}>
                  <CardContent className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-gray-900">{r.fellowName}</p>
                        <p className="text-xs text-gray-500">
                          {r.mentorLocation || r.fellowLGA || "—"}
                        </p>
                      </div>
                      {r.contactFrequency && (
                        <span className="rounded-full bg-orange-50 text-orange-800 px-2.5 py-0.5 text-xs font-medium">
                          {r.contactFrequency}
                        </span>
                      )}
                    </div>
                    {r.mscChange && (
                      <p className="text-xs text-gray-600 line-clamp-2">{r.mscChange}</p>
                    )}
                    <div className="flex items-center justify-between pt-1 border-t border-gray-100">
                      <span className="text-xs text-gray-400">
                        {safeFormatISO(r.submittedAt || r.createdAt, "dd MMM yyyy")}
                      </span>
                      <div className="flex items-center gap-1">
                        <Link href={`/reports/fellow-impact/${r._id}`}>
                          <Button size="sm" variant="outline" className="min-h-[38px]">
                            <Eye className="h-4 w-4 mr-1" /> View
                          </Button>
                        </Link>
                        {canDelete && (
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label={`Delete report for ${r.fellowName}`}
                            onClick={() => handleDelete(r._id, r.fellowName)}
                            className="min-h-[38px] min-w-[38px]"
                          >
                            <Trash2 className="h-4 w-4 text-red-500" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        )}

        {/* Desktop Table (always shown for higher roles; sm+ for mentors) */}
        <div
          className={`bg-white rounded-lg border overflow-x-auto ${!groupByMentor ? "hidden sm:block" : ""}`}
        >
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left">
              <tr>
                <th className="px-4 py-3 font-medium text-gray-600">
                  {groupByMentor ? "Mentor / Fellow" : "Fellow"}
                </th>
                <th className="px-4 py-3 font-medium text-gray-600 hidden sm:table-cell">
                  LGA / State
                </th>
                <th className="px-4 py-3 font-medium text-gray-600 hidden md:table-cell">
                  Contact
                </th>
                <th className="px-4 py-3 font-medium text-gray-600 hidden lg:table-cell">
                  Key Change Summary
                </th>
                <th className="px-4 py-3 font-medium text-gray-600">Submitted</th>
                <th className="px-4 py-3 font-medium text-gray-600 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                    Loading reports…
                  </td>
                </tr>
              ) : !reports.length ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                    <div className="flex flex-col items-center space-y-2">
                      <Sparkles className="h-8 w-8 text-gray-300" />
                      <p>No fellow impact reports found.</p>
                      {canCreate && (
                        <Link href="/reports/fellow-impact/new">
                          <span className="text-orange-600 hover:underline">
                            Submit your first fellow impact report
                          </span>
                        </Link>
                      )}
                    </div>
                  </td>
                </tr>
              ) : groupByMentor ? (
                groups.flatMap((g) => {
                  const open = expanded.has(g.key);
                  const fellowTotal = fellowCounts[g.mentorId];
                  const meta =
                    fellowTotal !== undefined
                      ? `${g.reports.length}/${fellowTotal} fellow${fellowTotal === 1 ? "" : "s"} reported`
                      : `${g.reports.length} report${g.reports.length === 1 ? "" : "s"}`;
                  const Icon = open ? ChevronDown : ChevronRight;
                  return [
                    <tr key={g.key} className="bg-gray-100">
                      <td colSpan={6} className="p-0">
                        <button
                          type="button"
                          onClick={() => toggleGroup(g.key)}
                          aria-expanded={open}
                          className="w-full flex items-center gap-2 px-4 py-2.5 text-left hover:bg-gray-200/60"
                        >
                          <Icon className="h-4 w-4 text-gray-500 shrink-0" />
                          <span className="font-semibold text-gray-900">{g.label}</span>
                          <span className="text-xs text-gray-500">{meta}</span>
                        </button>
                      </td>
                    </tr>,
                    ...(open
                      ? g.reports.map((r) => (
                          <tr key={r._id} className="hover:bg-gray-50">
                            <td className="px-4 py-3 pl-9 font-medium text-gray-900">
                              {r.fellowName}
                            </td>
                            <td className="px-4 py-3 text-gray-600 hidden sm:table-cell">
                              {r.mentorLocation || r.fellowLGA || "—"}
                            </td>
                            <td className="px-4 py-3 hidden md:table-cell">
                              {r.contactFrequency ? (
                                <span className="inline-block rounded-full bg-orange-50 text-orange-800 px-2.5 py-0.5 text-xs font-medium">
                                  {r.contactFrequency}
                                </span>
                              ) : (
                                <span className="text-gray-400 text-xs">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-gray-600 hidden lg:table-cell max-w-xs truncate">
                              {r.mscChange || "—"}
                            </td>
                            <td className="px-4 py-3 text-gray-500 text-xs">
                              {safeFormatISO(r.submittedAt || r.createdAt, "dd MMM yyyy")}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <Link href={`/reports/fellow-impact/${r._id}`}>
                                <Button variant="ghost" size="icon" aria-label="View">
                                  <Eye className="h-4 w-4" />
                                </Button>
                              </Link>
                            </td>
                          </tr>
                        ))
                      : []),
                  ];
                })
              ) : (
                reports.map((r) => (
                  <tr key={r._id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-900">{r.fellowName}</td>
                    <td className="px-4 py-3 text-gray-600 hidden sm:table-cell">
                      {r.mentorLocation || r.fellowLGA || "—"}
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      {r.contactFrequency ? (
                        <span className="inline-block rounded-full bg-orange-50 text-orange-800 px-2.5 py-0.5 text-xs font-medium">
                          {r.contactFrequency}
                        </span>
                      ) : (
                        <span className="text-gray-400 text-xs">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-600 hidden lg:table-cell max-w-xs truncate">
                      {r.mscChange || "—"}
                    </td>
                    <td className="px-4 py-3 text-gray-500 text-xs">
                      {safeFormatISO(r.submittedAt || r.createdAt, "dd MMM yyyy")}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-1">
                        <Link href={`/reports/fellow-impact/${r._id}`}>
                          <Button variant="ghost" size="icon" aria-label="View">
                            <Eye className="h-4 w-4" />
                          </Button>
                        </Link>
                        {canDelete && (
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Delete"
                            onClick={() => handleDelete(r._id, r.fellowName)}
                          >
                            <Trash2 className="h-4 w-4 text-red-500" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pagination.total > 0 && (
          <div className="flex items-center justify-between text-sm text-gray-500 flex-wrap gap-3">
            <span>
              Page {pagination.page} of {pagination.totalPages} (
              {groupByMentor
                ? `${pagination.total} mentor${pagination.total === 1 ? "" : "s"} · ${reportTotal} report${reportTotal === 1 ? "" : "s"}`
                : `${pagination.total} report${pagination.total === 1 ? "" : "s"}`}
              )
            </span>
            <div className="flex items-center gap-3">
              {groupByMentor ? (
                <select
                  value={mentorsPerPage}
                  onChange={(e) => {
                    setMentorsPerPage(Number(e.target.value));
                    setPage(1);
                  }}
                  aria-label="Mentors per page"
                  className="border border-gray-300 rounded-md px-2 py-1 text-sm bg-white"
                >
                  {[5, 10, 20, 50].map((size) => (
                    <option key={size} value={size}>
                      {size} mentors / page
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  aria-label="Reports per page"
                  className="border border-gray-300 rounded-md px-2 py-1 text-sm bg-white"
                >
                  {[10, 25, 50, 100].map((size) => (
                    <option key={size} value={size}>
                      {size} / page
                    </option>
                  ))}
                </select>
              )}
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {canCreate && (
        <DraftsModal
          open={showDrafts}
          onClose={() => setShowDrafts(false)}
          onChanged={() => {
            fetchReports();
            fetchMentorHelpers();
          }}
        />
      )}
    </>
  );
}
