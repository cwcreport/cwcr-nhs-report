/* ──────────────────────────────────────────
   API: /api/reports/fellow-impact/[id]/history
   Revision audit log for a Fellow Impact Report.
   ────────────────────────────────────────── */
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { FellowImpactReport } from "@/models/FellowImpactReport";
import { Mentor } from "@/models/Mentor";
import { Coordinator } from "@/models/Coordinator";
import { DeskOfficer } from "@/models/DeskOfficer";
import { ReportHistory } from "@/models/ReportHistory";
import {
  UserRole,
  ReportHistoryReportType,
  normalizeLocation,
  resolveMentorStates,
  resolveStateForLGA,
} from "@/lib/constants";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const role = session.user.role;
    if (role === UserRole.FELLOW) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await connectDB();

    const report = await FellowImpactReport.findById(id).lean();
    if (report) {
      if (role === UserRole.MENTOR) {
        const mentorDoc = await Mentor.findOne({ authId: session.user.id }).lean();
        if (!mentorDoc || String(report.mentor) !== String(mentorDoc._id)) {
          return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }
      } else if (report.status === "draft") {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      } else if (role === UserRole.COORDINATOR) {
        const coordDoc = await Coordinator.findOne({ authId: session.user.id }).lean();
        const mentorOfReport = await Mentor.findById(report.mentor).lean();
        if (!coordDoc || String(mentorOfReport?.coordinator) !== String(coordDoc._id)) {
          return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }
      } else if (role === UserRole.ZONAL_DESK_OFFICER) {
        const deskOfficerDoc = await DeskOfficer.findOne({ authId: session.user.id }).lean();
        if (!deskOfficerDoc || !deskOfficerDoc.states?.length) {
          return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }
        const mentorOfReport = await Mentor.findById(report.mentor).lean();
        const officerStates = deskOfficerDoc.states.map((s) => normalizeLocation(s));
        const mentorStates = resolveMentorStates(mentorOfReport);
        const fellowState = report.state
          ? normalizeLocation(report.state)
          : resolveStateForLGA(report.fellowLGA, mentorStates);
        const reportStates = [...new Set([...mentorStates, ...(fellowState ? [fellowState] : [])])];
        if (!reportStates.some((s) => officerStates.includes(s))) {
          return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }
      }
    }

    const history = await ReportHistory.find({
      reportId: id,
      reportType: ReportHistoryReportType.FELLOW_IMPACT_REPORT,
    })
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json(history);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load report history.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
