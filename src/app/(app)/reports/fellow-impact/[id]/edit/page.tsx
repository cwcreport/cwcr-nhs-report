/* ──────────────────────────────────────────
   Fellow Impact Report – Edit Page
   Mentor-only editing (drafts & unlocked submitted reports)
   ────────────────────────────────────────── */
"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { ArrowLeft, Loader2, Lock } from "lucide-react";
import { Header } from "@/components/layout";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { FellowImpactForm } from "@/components/reports/FellowImpactForm";
import { api, type FellowImpactReport } from "@/lib/api-client";
import { UserRole } from "@/lib/constants";
import type { FellowImpactStep } from "@/lib/fellow-impact-questions";

function parseStep(raw: string | null): FellowImpactStep {
  const num = Number(raw);
  if (num === 2 || num === 3 || num === 4 || num === 5) return num;
  return 1;
}

function EditFellowImpactContent() {
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const { data: session, status } = useSession();

  const initialStep = parseStep(searchParams.get("step"));
  const initialSavedBanner = searchParams.get("saved") === "1";

  const [report, setReport] = useState<FellowImpactReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (status === "loading" || session?.user?.role !== UserRole.MENTOR) {
      return;
    }

    let cancelled = false;
    api.reports.fellowImpact
      .get(id)
      .then((data) => {
        if (!cancelled) setReport(data);
      })
      .catch((err) => {
        if (!cancelled) setError((err as Error).message ?? "Failed to load report.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, session?.user?.role, status]);

  if (status === "loading") {
    return (
      <div className="p-6 flex items-center justify-center text-gray-400">
        <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading report…
      </div>
    );
  }

  if (session?.user?.role !== UserRole.MENTOR) {
    return (
      <div className="p-4 sm:p-6 max-w-2xl mx-auto">
        <Card>
          <CardContent className="py-10 text-center space-y-4">
            <Lock className="h-8 w-8 text-gray-400 mx-auto" />
            <div>
              <h2 className="text-base font-semibold text-gray-900">Read-Only Access</h2>
              <p className="text-sm text-gray-500 mt-1">
                Only the authoring mentor can edit a Fellow Impact Report.
              </p>
            </div>
            <Link href={`/reports/fellow-impact/${id}`}>
              <Button variant="outline">
                <ArrowLeft className="h-4 w-4 mr-1.5" /> View Report
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center text-gray-400">
        <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading report…
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="p-4 sm:p-6 max-w-2xl mx-auto space-y-4">
        <p className="text-sm text-red-600">{error || "Report not found."}</p>
        <Link href="/reports/fellow-impact">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4 mr-1" /> Back to Fellow Impact Reports
          </Button>
        </Link>
      </div>
    );
  }

  if (!report.canEdit) {
    return (
      <div className="p-4 sm:p-6 max-w-2xl mx-auto">
        <Card>
          <CardContent className="py-10 text-center space-y-4">
            <Lock className="h-8 w-8 text-gray-400 mx-auto" />
            <div>
              <h2 className="text-base font-semibold text-gray-900">Editing Locked</h2>
              <p className="text-sm text-gray-500 mt-1">
                Editing submitted Fellow Impact Reports has been disabled by an administrator.
              </p>
            </div>
            <Link href={`/reports/fellow-impact/${report._id}`}>
              <Button variant="outline">
                <ArrowLeft className="h-4 w-4 mr-1.5" /> Return to Report
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <Link
          href={`/reports/fellow-impact/${report._id}`}
          className="inline-flex items-center text-sm text-gray-600 hover:text-gray-900"
        >
          <ArrowLeft className="h-4 w-4 mr-1" /> Back to Report
        </Link>
        <span className="text-xs font-medium text-gray-500">
          {report.fellowName} · {report.status === "draft" ? "Draft" : "Submitted"}
        </span>
      </div>

      <FellowImpactForm
        mode="edit"
        initialReport={report}
        initialStep={initialStep}
        initialSavedBanner={initialSavedBanner}
      />
    </div>
  );
}

export default function EditFellowImpactReportPage() {
  return (
    <>
      <Header
        title="Edit Fellow Impact Report"
        subtitle="Most Significant Change (MSC) – End of Programme"
      />
      <Suspense
        fallback={
          <div className="p-6 flex items-center justify-center text-gray-400">
            <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading…
          </div>
        }
      >
        <EditFellowImpactContent />
      </Suspense>
    </>
  );
}
