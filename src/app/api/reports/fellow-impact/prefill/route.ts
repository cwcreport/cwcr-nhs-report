/* ──────────────────────────────────────────
   API: /api/reports/fellow-impact/prefill
   Mentor-only prefill + duplicate check for
   an end-of-programme Fellow Impact Report.
   ────────────────────────────────────────── */
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Fellow } from "@/models/Fellow";
import { Mentor } from "@/models/Mentor";
import { WeeklyReport } from "@/models/WeeklyReport";
import { FellowImpactReport } from "@/models/FellowImpactReport";
import {
  UserRole,
  displayState,
  getZoneForState,
  resolveFellowState,
  resolveMentorStates,
} from "@/lib/constants";

export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== UserRole.MENTOR) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const fellowId = (searchParams.get("fellowId") || "").trim();
    if (!fellowId) {
      return NextResponse.json({ error: "fellowId is required." }, { status: 400 });
    }

    await connectDB();

    const mentorDoc = await Mentor.findOne({ authId: session.user.id })
      .populate({ path: "authId", select: "name email" })
      .lean();
    if (!mentorDoc) {
      return NextResponse.json({ error: "Mentor profile not found." }, { status: 403 });
    }

    const fellowDoc = await Fellow.findOne({ _id: fellowId, mentor: mentorDoc._id }).lean();
    if (!fellowDoc) {
      return NextResponse.json({ error: "Fellow not found." }, { status: 404 });
    }

    const [numberOfFellows, weeklyReports, existing] = await Promise.all([
      Fellow.countDocuments({ mentor: mentorDoc._id }),
      WeeklyReport.find({ mentor: mentorDoc._id }).select("sessions.menteeName").lean(),
      FellowImpactReport.findOne({ fellow: fellowDoc._id })
        .select("_id mentor status")
        .lean(),
    ]);

    const fellowNameLower = fellowDoc.name.toLowerCase().trim();
    let recordedSessionsCount = 0;
    for (const wr of weeklyReports) {
      for (const s of wr.sessions || []) {
        if ((s.menteeName || "").toLowerCase().trim() === fellowNameLower) {
          recordedSessionsCount += 1;
        }
      }
    }

    const mentorStates = resolveMentorStates(mentorDoc);
    const state = resolveFellowState(fellowDoc.lga, mentorStates) ?? "";
    const zone = state ? (getZoneForState(state) ?? "") : "";
    const mentorLocation = [
      fellowDoc.lga,
      state ? displayState(state) : "",
      zone,
    ]
      .filter(Boolean)
      .join(" / ");

    const mentorName =
      ((mentorDoc.authId as unknown as { name?: string } | null)?.name || session.user.name || "").trim();

    let availability = {
      exists: false,
      existingReportId: null as string | null,
      existingIsMine: false,
      existingIsDraft: false,
      duplicateReason: null as string | null,
    };

    if (existing) {
      const mine = String(existing.mentor) === String(mentorDoc._id);
      const isDraft = existing.status === "draft";
      availability = {
        exists: true,
        existingReportId: mine ? String(existing._id) : null,
        existingIsMine: mine,
        existingIsDraft: mine && isDraft,
        duplicateReason: mine
          ? isDraft
            ? `You already have a saved draft impact report for ${fellowDoc.name}. Continue editing it instead.`
            : `You have already submitted an end-of-programme impact report for ${fellowDoc.name}.`
          : `An impact report for ${fellowDoc.name} has already been submitted by another mentor.`,
      };
    }

    return NextResponse.json({
      mentorName,
      mentorLocation,
      state,
      zone,
      numberOfFellows,
      recordedSessionsCount,
      fellow: {
        _id: String(fellowDoc._id),
        name: fellowDoc.name,
        lga: fellowDoc.lga,
        qualification: fellowDoc.qualification || "",
      },
      availability,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load prefill data.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
