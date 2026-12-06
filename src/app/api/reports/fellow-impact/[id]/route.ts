/* ──────────────────────────────────────────
   API: /api/reports/fellow-impact/[id]
   GET    – Mentor (own) or higher roles (read-only)
   PATCH  – Mentor-only edit / draft promotion
   DELETE – Mentor-only delete
   ────────────────────────────────────────── */
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { AppSettings } from "@/models";
import { FellowImpactReport } from "@/models/FellowImpactReport";
import { Mentor } from "@/models/Mentor";
import { Coordinator } from "@/models/Coordinator";
import { DeskOfficer } from "@/models/DeskOfficer";
import { ReportHistory } from "@/models/ReportHistory";
import {
  UserRole,
  ReportHistoryReportType,
  ReportHistoryAction,
  normalizeLocation,
  resolveMentorStates,
  resolveStateForLGA,
} from "@/lib/constants";
import { logActivity } from "@/lib/activity-logger";
import {
  FELLOW_IMPACT_QUESTION_KEYS,
  isContactFrequency,
  validateFellowImpactSubmission,
} from "@/lib/fellow-impact-questions";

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
    const report = await FellowImpactReport.findById(id)
      .populate({ path: "mentor", populate: { path: "authId", select: "name email" } })
      .populate({ path: "fellow", select: "name lga qualification" })
      .lean();

    if (!report) return NextResponse.json({ error: "Report not found." }, { status: 404 });

    if (role === UserRole.MENTOR) {
      const mentorDoc = await Mentor.findOne({ authId: session.user.id }).lean();
      if (!mentorDoc || String((report.mentor as { _id?: unknown } | null)?._id ?? report.mentor) !== String(mentorDoc._id)) {
        return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
      }
    } else if (report.status === "draft") {
      // Drafts remain strictly private to the mentor writing them.
      return NextResponse.json({ error: "Report not found." }, { status: 404 });
    }

    if (role === UserRole.COORDINATOR) {
      const coordDoc = await Coordinator.findOne({ authId: session.user.id }).lean();
      if (!coordDoc) return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
      const mentorOfReport = await Mentor.findById((report.mentor as { _id?: unknown } | null)?._id ?? report.mentor).lean();
      if (String(mentorOfReport?.coordinator) !== String(coordDoc._id)) {
        return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
      }
    }

    if (role === UserRole.ZONAL_DESK_OFFICER) {
      const deskOfficerDoc = await DeskOfficer.findOne({ authId: session.user.id }).lean();
      if (!deskOfficerDoc || !deskOfficerDoc.states?.length) {
        return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
      }
      const mentorOfReport = await Mentor.findById((report.mentor as { _id?: unknown } | null)?._id ?? report.mentor).lean();
      const officerStates = deskOfficerDoc.states.map((s) => normalizeLocation(s));
      const mentorStates = resolveMentorStates(mentorOfReport);
      const fellowState = report.state
        ? normalizeLocation(report.state)
        : resolveStateForLGA(report.fellowLGA, mentorStates);
      const reportStates = [...new Set([...mentorStates, ...(fellowState ? [fellowState] : [])])];
      if (!reportStates.some((s) => officerStates.includes(s))) {
        return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
      }
    }

    const settings = role === UserRole.MENTOR ? await AppSettings.findOne({}).lean() : null;
    // Higher roles are strictly read-only. Mentors can always edit drafts, and
    // can edit submitted reports unless locked by Admin in Report Settings.
    const canEdit =
      role === UserRole.MENTOR &&
      (report.status === "draft" || !settings?.blockImpactReportEdits);
    const canDelete = role === UserRole.MENTOR;

    return NextResponse.json({ ...report, canEdit, canDelete });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load report.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // Strictly mentor-only: higher roles are read-only on Fellow Impact Reports.
    if (session.user.role !== UserRole.MENTOR) {
      return NextResponse.json(
        { error: "Only mentors can edit fellow impact reports." },
        { status: 403 },
      );
    }

    await connectDB();
    const mentorDoc = await Mentor.findOne({ authId: session.user.id }).lean();
    if (!mentorDoc) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

    const report = await FellowImpactReport.findById(id);
    if (!report) return NextResponse.json({ error: "Report not found." }, { status: 404 });

    if (String(report.mentor) !== String(mentorDoc._id)) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    if (report.status !== "draft") {
      const settings = await AppSettings.findOne({}).lean();
      if (settings?.blockImpactReportEdits) {
        return NextResponse.json(
          { error: "Editing submitted fellow impact reports is currently disabled." },
          { status: 403 },
        );
      }
    }

    const snapshot = JSON.stringify(report.toObject());
    const body = (await request.json()) as Record<string, unknown>;

    if (body.contactFrequency !== undefined) {
      report.contactFrequency = isContactFrequency(body.contactFrequency)
        ? body.contactFrequency
        : "";
    }

    for (const key of FELLOW_IMPACT_QUESTION_KEYS) {
      if (body[key] !== undefined) {
        report[key] = typeof body[key] === "string" ? body[key].trim() : "";
      }
    }

    const wasDraft = report.status === "draft";
    if (body.status === "draft" || body.status === "submitted") {
      // Never allow reverting an already submitted report back to draft
      if (!wasDraft && body.status === "draft") {
        return NextResponse.json(
          { error: "A submitted report cannot be reverted to a draft." },
          { status: 400 },
        );
      }
      report.status = body.status;
    }

    if (report.status !== "draft") {
      const submitError = validateFellowImpactSubmission(report);
      if (submitError) {
        return NextResponse.json({ error: submitError }, { status: 400 });
      }
      if (wasDraft || !report.submittedAt) {
        report.submittedAt = new Date();
      }
    }

    await report.save();

    void ReportHistory.create({
      reportId: report._id,
      reportType: ReportHistoryReportType.FELLOW_IMPACT_REPORT,
      action: ReportHistoryAction.UPDATED,
      snapshot,
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
    });

    void logActivity({
      session,
      action:
        wasDraft && report.status === "submitted"
          ? "SUBMIT_FELLOW_IMPACT_REPORT"
          : "UPDATE_FELLOW_IMPACT_REPORT",
      targetType: "FellowImpactReport",
      targetId: id,
      targetName: report.fellowName,
    });

    return NextResponse.json(report);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to update report.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // Strictly mentor-only: higher roles are read-only.
    if (session.user.role !== UserRole.MENTOR) {
      return NextResponse.json(
        { error: "Only mentors can delete their fellow impact reports." },
        { status: 403 },
      );
    }

    await connectDB();
    const mentorDoc = await Mentor.findOne({ authId: session.user.id }).lean();
    if (!mentorDoc) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

    const report = await FellowImpactReport.findById(id).lean();
    if (!report) return NextResponse.json({ error: "Report not found." }, { status: 404 });

    if (String(report.mentor) !== String(mentorDoc._id)) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    await FellowImpactReport.findByIdAndDelete(id);

    void ReportHistory.create({
      reportId: id,
      reportType: ReportHistoryReportType.FELLOW_IMPACT_REPORT,
      action: ReportHistoryAction.DELETED,
      snapshot: JSON.stringify(report),
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
    });

    void logActivity({
      session,
      action: "DELETE_FELLOW_IMPACT_REPORT",
      targetType: "FellowImpactReport",
      targetId: id,
      targetName: report.fellowName,
    });

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to delete report.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
