/* ──────────────────────────────────────────
   API: /api/reports/fellow-impact
   GET  – Role-scoped list (Mentor sees own; higher roles read-only; Fellow forbidden)
   POST – Mentor-only create (draft or submitted)
   ────────────────────────────────────────── */
import { NextResponse } from "next/server";
import mongoose, { type QueryFilter } from "mongoose";
import { auth } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { FellowImpactReport, type IFellowImpactReport } from "@/models/FellowImpactReport";
import { Fellow } from "@/models/Fellow";
import { Mentor } from "@/models/Mentor";
import { User } from "@/models/User";
import { Coordinator } from "@/models/Coordinator";
import { DeskOfficer } from "@/models/DeskOfficer";
import { WeeklyReport } from "@/models/WeeklyReport";
import { ReportHistory } from "@/models/ReportHistory";
import {
  UserRole,
  ReportHistoryReportType,
  ReportHistoryAction,
  displayState,
  getStatesInZone,
  getZoneForState,
  normalizeLocation,
  resolveFellowState,
  resolveMentorStates,
} from "@/lib/constants";
import { logActivity } from "@/lib/activity-logger";
import {
  FELLOW_IMPACT_QUESTION_KEYS,
  isContactFrequency,
  validateFellowImpactSubmission,
  type FellowImpactQuestionKey,
} from "@/lib/fellow-impact-questions";

async function fellowCountsFor(mentorIds: mongoose.Types.ObjectId[]): Promise<Record<string, number>> {
  if (!mentorIds.length) return {};
  const counts = await Fellow.aggregate<{ _id: unknown; count: number }>([
    { $match: { mentor: { $in: mentorIds } } },
    { $group: { _id: "$mentor", count: { $sum: 1 } } },
  ]);
  return Object.fromEntries(counts.map((c) => [String(c._id), c.count]));
}

export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (session.user.role === UserRole.FELLOW) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await connectDB();
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.min(200, Math.max(1, parseInt(searchParams.get("limit") || "50", 10)));
    const skip = (page - 1) * limit;

    const stateParam = normalizeLocation(searchParams.get("state"));
    const zoneParam = (searchParams.get("zone") || "").trim();
    const qParam = (searchParams.get("q") || "").trim();
    const mentorQParam = (searchParams.get("mentorQ") || "").trim();
    const mentorIdParam = (searchParams.get("mentorId") || "").trim();
    const mentorsPerPage = parseInt(searchParams.get("mentorsPerPage") || "0", 10);
    const statusParam = searchParams.get("status");

    const sort: Record<string, 1 | -1> =
      searchParams.get("sort") === "mentor"
        ? { mentor: 1, updatedAt: -1 }
        : { updatedAt: -1 };

    const wantsDrafts = statusParam === "draft";
    if (wantsDrafts && session.user.role !== UserRole.MENTOR) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const andClauses: Record<string, unknown>[] = [];
    const filter: Record<string, unknown> = {
      status: wantsDrafts ? "draft" : { $ne: "draft" },
    };

    const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    if (qParam) {
      filter.fellowName = { $regex: escapeRegex(qParam), $options: "i" };
    }

    if (zoneParam) {
      const zoneStates = getStatesInZone(zoneParam);
      if (zoneStates.length === 0) {
        return NextResponse.json({
          data: [],
          pagination: { page, limit, total: 0, totalPages: 0 },
          totalReports: 0,
        });
      }
      andClauses.push({ $or: [{ zone: zoneParam }, { state: { $in: zoneStates } }] });
    }

    if (mentorIdParam) {
      const targetMentor = await Mentor.findOne({
        $or: [{ _id: mentorIdParam }, { authId: mentorIdParam }],
      }).lean();
      if (!targetMentor) {
        return NextResponse.json({
          data: [],
          pagination: { page, limit, total: 0, totalPages: 0 },
          totalReports: 0,
        });
      }
      if (session.user.role === UserRole.ADMIN || session.user.role === UserRole.ME_OFFICER || session.user.role === UserRole.TEAM_RESEARCH_LEAD) {
        filter.mentor = targetMentor._id;
      } else if (session.user.role === UserRole.COORDINATOR) {
        const coordDoc = await Coordinator.findOne({ authId: session.user.id }).lean();
        if (!coordDoc || String(targetMentor.coordinator) !== String(coordDoc._id)) {
          return NextResponse.json({
            data: [],
            pagination: { page, limit, total: 0, totalPages: 0 },
            totalReports: 0,
          });
        }
        filter.mentor = targetMentor._id;
      } else {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    } else if (session.user.role === UserRole.MENTOR) {
      const mentorDoc = await Mentor.findOne({ authId: session.user.id }).lean();
      if (!mentorDoc) {
        return NextResponse.json({
          data: [],
          pagination: { page, limit, total: 0, totalPages: 0 },
          totalReports: 0,
        });
      }
      filter.mentor = mentorDoc._id;
    } else if (session.user.role === UserRole.COORDINATOR) {
      const coordDoc = await Coordinator.findOne({ authId: session.user.id }).lean();
      if (!coordDoc) {
        return NextResponse.json({
          data: [],
          pagination: { page, limit, total: 0, totalPages: 0 },
          totalReports: 0,
        });
      }
      const mentorIds = await Mentor.find({ coordinator: coordDoc._id }).distinct("_id");
      filter.mentor = { $in: mentorIds };
      if (stateParam) {
        const stateMentorIds = await Mentor.find({
          coordinator: coordDoc._id,
          states: stateParam,
        }).distinct("_id");
        andClauses.push({
          $or: [{ state: stateParam }, { state: "", mentor: { $in: stateMentorIds } }],
        });
      }
    } else if (session.user.role === UserRole.ZONAL_DESK_OFFICER) {
      const deskOfficerDoc = await DeskOfficer.findOne({ authId: session.user.id }).lean();
      if (!deskOfficerDoc || !deskOfficerDoc.states?.length) {
        return NextResponse.json({
          data: [],
          pagination: { page, limit, total: 0, totalPages: 0 },
          totalReports: 0,
        });
      }
      const officerStates = deskOfficerDoc.states.map((s: string) => normalizeLocation(s));
      const allowedStates = stateParam
        ? officerStates.filter((s: string) => s === stateParam)
        : officerStates;
      if (allowedStates.length === 0) {
        return NextResponse.json({
          data: [],
          pagination: { page, limit, total: 0, totalPages: 0 },
          totalReports: 0,
        });
      }
      const mentorIds = await Mentor.find({ states: { $in: allowedStates } }).distinct("_id");
      andClauses.push({
        $or: [{ state: { $in: allowedStates } }, { state: "", mentor: { $in: mentorIds } }],
      });
    } else if (stateParam) {
      const mentorIds = await Mentor.find({ states: stateParam }).distinct("_id");
      andClauses.push({
        $or: [{ state: stateParam }, { state: "", mentor: { $in: mentorIds } }],
      });
    }

    if (mentorQParam && session.user.role !== UserRole.MENTOR) {
      const userIds = await User.find({
        name: { $regex: escapeRegex(mentorQParam), $options: "i" },
      }).distinct("_id");
      const matched = (await Mentor.find({ authId: { $in: userIds } }).distinct("_id")).map(String);
      const matchedSet = new Set(matched);
      if (filter.mentor === undefined) {
        filter.mentor = { $in: matched.map((id) => new mongoose.Types.ObjectId(id)) };
      } else if (typeof filter.mentor === "object" && filter.mentor !== null && "$in" in filter.mentor) {
        const existingIn = (filter.mentor as { $in: unknown[] }).$in;
        filter.mentor = {
          $in: existingIn.filter((id) => matchedSet.has(String(id))),
        };
      } else if (!matchedSet.has(String(filter.mentor))) {
        filter.mentor = { $in: [] };
      }
    }

    if (andClauses.length > 0) {
      filter.$and = andClauses;
    }

    const populatedQuery = (queryFilter: QueryFilter<IFellowImpactReport>) =>
      FellowImpactReport.find(queryFilter)
        .populate({ path: "mentor", populate: { path: "authId", select: "name email" } })
        .populate({ path: "fellow", select: "name lga qualification" })
        .sort(sort);

    if (sort.mentor && mentorsPerPage > 0) {
      const mentorIdsWithReports = (await FellowImpactReport.distinct("mentor", filter))
        .map(String)
        .sort();
      const totalMentors = mentorIdsWithReports.length;
      const pageMentorIds = mentorIdsWithReports
        .slice((page - 1) * mentorsPerPage, page * mentorsPerPage)
        .map((id) => new mongoose.Types.ObjectId(id));

      const [data, totalReports] = await Promise.all([
        populatedQuery({ ...filter, mentor: { $in: pageMentorIds } }).lean(),
        FellowImpactReport.countDocuments(filter),
      ]);

      return NextResponse.json({
        data,
        pagination: {
          page,
          limit: mentorsPerPage,
          total: totalMentors,
          totalPages: Math.ceil(totalMentors / mentorsPerPage),
          unit: "mentors",
        },
        totalReports,
        mentorFellowCounts: await fellowCountsFor(pageMentorIds),
      });
    }

    const [data, total] = await Promise.all([
      populatedQuery(filter).skip(skip).limit(limit).lean(),
      FellowImpactReport.countDocuments(filter),
    ]);

    let mentorFellowCounts: Record<string, number> | undefined;
    if (sort.mentor) {
      const mentorIds = Array.from(
        new Set(data.map((r) => String((r.mentor as { _id?: unknown } | null)?._id ?? r.mentor)).filter(Boolean)),
      );
      mentorFellowCounts = await fellowCountsFor(
        mentorIds.map((id) => new mongoose.Types.ObjectId(id)),
      );
    }

    return NextResponse.json({
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit), unit: "reports" },
      totalReports: total,
      ...(mentorFellowCounts ? { mentorFellowCounts } : {}),
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load reports.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== UserRole.MENTOR) {
      return NextResponse.json(
        { error: "Only mentors can submit fellow impact reports." },
        { status: 403 },
      );
    }

    await connectDB();
    const mentorDoc = await Mentor.findOne({ authId: session.user.id })
      .populate({ path: "authId", select: "name" })
      .lean();
    if (!mentorDoc) {
      return NextResponse.json({ error: "Mentor profile not found." }, { status: 403 });
    }

    const body = (await request.json()) as Record<string, unknown>;
    const fellowId = String(body.fellow ?? "").trim();
    if (!fellowId) {
      return NextResponse.json({ error: "Please select a fellow." }, { status: 400 });
    }

    const fellowDoc = await Fellow.findOne({ _id: fellowId, mentor: mentorDoc._id }).lean();
    if (!fellowDoc) {
      return NextResponse.json(
        { error: "Fellow not found or not assigned to you." },
        { status: 400 },
      );
    }

    const duplicate = await FellowImpactReport.findOne({ fellow: fellowDoc._id })
      .select("_id mentor status")
      .lean();
    if (duplicate) {
      const mine = String(duplicate.mentor) === String(mentorDoc._id);
      return NextResponse.json(
        {
          error: mine
            ? duplicate.status === "draft"
              ? `You already have a saved draft impact report for ${fellowDoc.name}. Open it from Drafts to continue.`
              : `You have already submitted an impact report for ${fellowDoc.name}.`
            : `An impact report for ${fellowDoc.name} has already been submitted by another mentor.`,
          existingReportId: mine ? String(duplicate._id) : null,
        },
        { status: 409 },
      );
    }

    const isDraft = body.status === "draft";
    const contactFrequency = isContactFrequency(body.contactFrequency)
      ? body.contactFrequency
      : "";

    const narrativeFields: Partial<Record<FellowImpactQuestionKey, string>> = {};
    for (const key of FELLOW_IMPACT_QUESTION_KEYS) {
      narrativeFields[key] = typeof body[key] === "string" ? body[key].trim() : "";
    }

    if (!isDraft) {
      const submitError = validateFellowImpactSubmission({
        contactFrequency,
        mscChange: narrativeFields.mscChange,
        mscStory: narrativeFields.mscStory,
        mscSignificance: narrativeFields.mscSignificance,
      });
      if (submitError) {
        return NextResponse.json({ error: submitError }, { status: 400 });
      }
    }

    const [numberOfFellows, weeklyReports] = await Promise.all([
      Fellow.countDocuments({ mentor: mentorDoc._id }),
      WeeklyReport.find({ mentor: mentorDoc._id }).select("sessions.menteeName").lean(),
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

    const report = await FellowImpactReport.create({
      mentor: mentorDoc._id,
      fellow: fellowDoc._id,
      mentorName,
      mentorLocation,
      state,
      zone,
      numberOfFellows,
      recordedSessionsCount,
      fellowName: fellowDoc.name,
      fellowLGA: fellowDoc.lga ?? "",
      fellowQualification: fellowDoc.qualification ?? "",
      contactFrequency,
      ...narrativeFields,
      status: isDraft ? "draft" : "submitted",
      ...(isDraft ? {} : { submittedAt: new Date() }),
    });

    void logActivity({
      session,
      action: isDraft ? "SAVE_FELLOW_IMPACT_DRAFT" : "CREATE_FELLOW_IMPACT_REPORT",
      targetType: "FellowImpactReport",
      targetId: String(report._id),
      targetName: fellowDoc.name,
    });

    void ReportHistory.create({
      reportId: report._id,
      reportType: ReportHistoryReportType.FELLOW_IMPACT_REPORT,
      action: ReportHistoryAction.CREATED,
      snapshot: null,
      actorId: session.user.id,
      actorName: session.user.name,
      actorRole: session.user.role,
    });

    return NextResponse.json(report, { status: 201 });
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: number }).code === 11000
    ) {
      return NextResponse.json(
        { error: "An impact report for this fellow already exists." },
        { status: 409 },
      );
    }
    const message = error instanceof Error ? error.message : "Failed to save impact report.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
