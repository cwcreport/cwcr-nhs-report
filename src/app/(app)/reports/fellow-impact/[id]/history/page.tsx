/* ──────────────────────────────────────────
   Fellow Impact Report – History Page
   ────────────────────────────────────────── */
"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Clock,
  FileEdit,
  FilePlus,
  Trash2,
} from "lucide-react";
import { Header } from "@/components/layout";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { api, type ReportHistoryEntry } from "@/lib/api-client";
import { safeFormatISO } from "@/lib/date-helpers";

const ACTION_META: Record<string, { label: string; icon: typeof FilePlus; color: string }> = {
  created: { label: "Created", icon: FilePlus, color: "bg-green-100 text-green-800" },
  updated: { label: "Updated", icon: FileEdit, color: "bg-blue-100 text-blue-800" },
  deleted: { label: "Deleted", icon: Trash2, color: "bg-red-100 text-red-800" },
};

export default function FellowImpactReportHistoryPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [entries, setEntries] = useState<ReportHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    api.reports.fellowImpact
      .history(id)
      .then(setEntries)
      .catch((e) => setError((e as Error).message))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <>
        <Header title="Report History" subtitle="Fellow Impact Report" />
        <div className="p-6 text-gray-500">Loading history…</div>
      </>
    );
  }

  if (error) {
    return (
      <>
        <Header title="Report History" subtitle="Fellow Impact Report" />
        <div className="p-6 text-red-600">{error}</div>
      </>
    );
  }

  return (
    <>
      <Header title="Report History" subtitle="Fellow Impact Report" />

      <div className="p-4 sm:p-6 max-w-4xl mx-auto space-y-6">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push(`/reports/fellow-impact/${id}`)}
          tooltip="Return to report details view"
        >
          <ArrowLeft className="h-4 w-4 mr-1" /> Back to report
        </Button>

        {entries.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-gray-500">
              No history entries found for this report.
            </CardContent>
          </Card>
        ) : (
          <div className="relative border-l-2 border-gray-200 ml-4 space-y-6">
            {entries.map((entry) => {
              const meta = ACTION_META[entry.action] ?? ACTION_META.updated;
              const Icon = meta.icon;
              const isExpanded = expandedId === entry._id;

              return (
                <div key={entry._id} className="relative pl-6">
                  <span className="absolute -left-3.5 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-white border-2 border-gray-200">
                    <Icon className="h-3.5 w-3.5 text-gray-600" />
                  </span>

                  <Card>
                    <CardContent className="pt-4 pb-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${meta.color}`}
                          >
                            {meta.label}
                          </span>
                          <span className="text-sm font-medium text-gray-900">
                            {entry.actorName}
                          </span>
                          <Badge variant="default" className="capitalize text-xs">
                            {entry.actorRole}
                          </Badge>
                        </div>

                        <span className="flex items-center gap-1 text-xs text-gray-500">
                          <Clock className="h-3.5 w-3.5" />
                          {safeFormatISO(entry.createdAt, "dd MMM yyyy, HH:mm")}
                        </span>
                      </div>

                      {entry.snapshot && (
                        <div>
                          <button
                            type="button"
                            onClick={() => setExpandedId(isExpanded ? null : entry._id)}
                            className="flex items-center gap-1 text-xs text-orange-700 hover:underline mt-1"
                          >
                            {isExpanded ? (
                              <>
                                <ChevronUp className="h-3.5 w-3.5" /> Hide previous snapshot
                              </>
                            ) : (
                              <>
                                <ChevronDown className="h-3.5 w-3.5" /> View previous snapshot
                              </>
                            )}
                          </button>
                          {isExpanded && (
                            <pre className="mt-2 max-h-80 overflow-auto rounded bg-gray-50 p-3 text-xs text-gray-700 border">
                              {JSON.stringify(JSON.parse(entry.snapshot), null, 2)}
                            </pre>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
