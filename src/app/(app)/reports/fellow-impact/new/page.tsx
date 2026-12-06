/* ──────────────────────────────────────────
   Fellow Impact Report – Create Page
   Mentor-only end-of-programme MSC evaluation form
   ────────────────────────────────────────── */
"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { ArrowLeft, Loader2, Lock } from "lucide-react";
import { Header } from "@/components/layout";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { FellowImpactForm } from "@/components/reports/FellowImpactForm";
import { UserRole } from "@/lib/constants";

function NewFellowImpactContent() {
  const { data: session, status } = useSession();
  const searchParams = useSearchParams();
  const fellowId = searchParams.get("fellowId") ?? "";

  if (status === "loading") {
    return (
      <div className="p-6 flex items-center justify-center text-gray-400">
        <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading…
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
              <h2 className="text-base font-semibold text-gray-900">Mentors Only</h2>
              <p className="text-sm text-gray-500 mt-1">
                Fellow Impact Reports are filled by mentors for their assigned fellows.
              </p>
            </div>
            <Link href="/reports/fellow-impact">
              <Button variant="outline">
                <ArrowLeft className="h-4 w-4 mr-1.5" /> Back to Fellow Impact Reports
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-4">
      <Link
        href="/reports/fellow-impact"
        className="inline-flex items-center text-sm text-gray-600 hover:text-gray-900"
      >
        <ArrowLeft className="h-4 w-4 mr-1" /> Back to Fellow Impact Reports
      </Link>

      <FellowImpactForm mode="create" initialFellowId={fellowId} />
    </div>
  );
}

export default function NewFellowImpactReportPage() {
  return (
    <>
      <Header
        title="New Fellow Impact Report"
        subtitle="Most Significant Change (MSC) – End of Programme"
      />
      <Suspense
        fallback={
          <div className="p-6 flex items-center justify-center text-gray-400">
            <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading form…
          </div>
        }
      >
        <NewFellowImpactContent />
      </Suspense>
    </>
  );
}
