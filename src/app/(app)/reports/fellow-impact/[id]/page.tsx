/* ──────────────────────────────────────────
   Fellow Impact Report – Detail / View Page
   ────────────────────────────────────────── */
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { pdf } from "@react-pdf/renderer";
import {
  ArrowLeft,
  Download,
  History,
  Loader2,
  Pencil,
  Trash2,
} from "lucide-react";
import { Header } from "@/components/layout";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { api, type FellowImpactReport } from "@/lib/api-client";
import { safeFormatISO } from "@/lib/date-helpers";
import {
  FELLOW_IMPACT_QUESTIONS,
  type FellowImpactQuestionGroup,
} from "@/lib/fellow-impact-questions";

const GROUPS: readonly { group: FellowImpactQuestionGroup; subtitle?: string }[] = [
  {
    group: "Part A: Most Significant Change",
    subtitle: "The primary story of significant change observed over the mentorship period.",
  },
  {
    group: "Part B.1: Individual Changes",
    subtitle: "Personal and professional growth since the National Health Fellows Programme began.",
  },
  {
    group: "Part B.2: Organizational Changes",
    subtitle: "Impact on the host health facility and organization.",
  },
  {
    group: "Part B.3: Societal Changes",
    subtitle: "Broader impact on communities and public health systems.",
  },
  {
    group: "Part C: Concluding Reflections",
    subtitle: "Additional reflections and questions for the programme team.",
  },
];

function Field({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <div>
      <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-0.5">{label}</p>
      <p className="text-sm text-gray-900">
        {value !== undefined && value !== null && value !== "" ? (
          value
        ) : (
          <span className="text-gray-400 italic">—</span>
        )}
      </p>
    </div>
  );
}

export default function FellowImpactReportDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [report, setReport] = useState<FellowImpactReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const data = await api.reports.fellowImpact.get(id);
        setReport(data);
      } catch (err) {
        setError((err as Error).message ?? "Failed to load report.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  const handleDownloadPDF = async () => {
    if (!report) return;
    setDownloading(true);
    try {
      const { FellowImpactReportPDF } = await import("@/components/pdf/FellowImpactReportPDF");
      const blob = await pdf(<FellowImpactReportPDF report={report} />).toBlob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `FellowImpactReport_${report.fellowName.replace(/\s+/g, "_")}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("PDF generation failed:", err);
    } finally {
      setDownloading(false);
    }
  };

  const handleDelete = async () => {
    if (!report) return;
    if (!window.confirm(`Delete impact report for ${report.fellowName}? This cannot be undone.`)) {
      return;
    }
    setDeleting(true);
    try {
      await api.reports.fellowImpact.delete(id);
      router.push("/reports/fellow-impact");
    } catch (err) {
      alert(`Failed to delete: ${(err as Error).message}`);
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <>
        <Header title="Fellow Impact Report" />
        <div className="p-6 flex items-center justify-center text-gray-400">
          <Loader2 className="h-6 w-6 animate-spin mr-2" /> Loading…
        </div>
      </>
    );
  }

  if (error || !report) {
    return (
      <>
        <Header title="Fellow Impact Report" />
        <div className="p-6 text-red-600">{error || "Report not found."}</div>
      </>
    );
  }

  const mentorName = report.mentorName || report.mentor?.authId?.name;
  const canEdit = Boolean(report.canEdit);
  const canDelete = Boolean(report.canDelete);

  return (
    <>
      <Header
        title={`Fellow Impact Report – ${report.fellowName}`}
        subtitle={report.mentorLocation || report.fellowLGA}
      />

      <div className="p-4 sm:p-6 max-w-4xl mx-auto space-y-5">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push("/reports/fellow-impact")}
            tooltip="Return to fellow impact reports list"
          >
            <ArrowLeft className="h-4 w-4 mr-1" /> Back to list
          </Button>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleDownloadPDF}
              disabled={downloading}
              tooltip="Download this report as a PDF"
            >
              {downloading ? (
                <Loader2 className="h-4 w-4 animate-spin mr-1" />
              ) : (
                <Download className="h-4 w-4 mr-1" />
              )}
              {downloading ? "Generating…" : "Download PDF"}
            </Button>

            {canEdit && (
              <Link href={`/reports/fellow-impact/${report._id}/edit`}>
                <Button variant="outline" size="sm" tooltip="Edit this fellow impact report">
                  <Pencil className="h-4 w-4 mr-1" /> Edit
                </Button>
              </Link>
            )}

            <Link href={`/reports/fellow-impact/${report._id}/history`}>
              <Button variant="outline" size="sm" tooltip="View revision history for this report">
                <History className="h-4 w-4 mr-1" /> Report History
              </Button>
            </Link>

            {canDelete && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleDelete}
                disabled={deleting}
                className="text-red-600 border-red-300 hover:bg-red-50"
                tooltip="Permanently delete this report"
              >
                {deleting ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-1" />
                ) : (
                  <Trash2 className="h-4 w-4 mr-1" />
                )}
                Delete
              </Button>
            )}
          </div>
        </div>

        {/* Context Card */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <CardTitle className="text-base">Fellow &amp; Mentorship Context</CardTitle>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                  report.status === "draft"
                    ? "bg-amber-100 text-amber-800"
                    : "bg-green-100 text-green-800"
                }`}
              >
                {report.status}
              </span>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <Field label="Fellow Name" value={report.fellowName} />
              <Field label="LGA / State / Zone" value={report.mentorLocation || report.fellowLGA} />
              <Field label="Qualification" value={report.fellowQualification} />
              <Field label="Name of Mentor" value={mentorName} />
              <Field label="Number of Fellows Assigned" value={report.numberOfFellows} />
              <Field label="Recorded Sessions" value={report.recordedSessionsCount} />
              <Field label="Frequency of Contact" value={report.contactFrequency} />
            </div>
          </CardContent>
        </Card>

        {/* Narrative Sections */}
        {GROUPS.map(({ group, subtitle }) => {
          const questions = FELLOW_IMPACT_QUESTIONS.filter((q) => q.group === group);
          return (
            <Card key={group}>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">{group}</CardTitle>
                {subtitle && <p className="text-xs text-gray-500">{subtitle}</p>}
              </CardHeader>
              <CardContent className="space-y-5">
                {questions.map((q) => {
                  const answer = (report[q.key] ?? "").trim();
                  return (
                    <div key={q.key} className="space-y-1.5 border-b border-gray-100 pb-4 last:border-b-0 last:pb-0">
                      <p className="text-xs sm:text-sm font-semibold text-gray-800 leading-snug">
                        <span className="text-orange-700 mr-1.5">Q{q.number}.</span>
                        {q.label}
                      </p>
                      {answer ? (
                        <p className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed">
                          {answer}
                        </p>
                      ) : (
                        <p className="text-sm text-gray-400 italic">No response recorded.</p>
                      )}
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          );
        })}

        <p className="text-xs text-gray-400 text-right">
          {report.status === "draft" ? "Last saved" : "Submitted"}{" "}
          {safeFormatISO(report.submittedAt || report.updatedAt || report.createdAt, "dd MMM yyyy, HH:mm")}
        </p>
      </div>
    </>
  );
}
