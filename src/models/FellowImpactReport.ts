/* ──────────────────────────────────────────
   Model: FellowImpactReport
   End-of-programme Most Significant Change (MSC)
   impact report per fellow, submitted by a mentor.
   ────────────────────────────────────────── */
import mongoose, { Schema, Document, Model, Types, models } from "mongoose";
import {
  CONTACT_FREQUENCIES,
  type ContactFrequency,
} from "@/lib/fellow-impact-questions";
import { cohortScopePlugin } from "@/lib/cohort-plugin";

export interface IFellowImpactReport extends Document {
  mentor: Types.ObjectId;
  fellow: Types.ObjectId;

  // Denormalised context snapshot at time of report
  mentorName: string;
  mentorLocation: string;
  state: string;
  zone: string;
  numberOfFellows: number;
  recordedSessionsCount: number;
  fellowName: string;
  fellowLGA: string;
  fellowQualification: string;

  contactFrequency: ContactFrequency;

  // Part A: Most Significant Change Story (9 prompts)
  mscChange: string;
  mscStory: string;
  mscSignificance: string;
  mscBefore: string;
  mscAfter: string;
  mscInvolved: string;
  mscProjectEffect: string;
  mscImprovementsNeeded: string;
  mscChallenges: string;

  // Part B.1: Individual Changes (3 prompts)
  individualGrowth: string;
  individualSkillsStory: string;
  individualRoleTransformation: string;

  // Part B.2: Organizational Changes (4 prompts)
  orgChange: string;
  orgInnovation: string;
  orgCollaboration: string;
  orgFieldProblemSolving: string;

  // Part B.3: Societal Changes (4 prompts)
  societalChange: string;
  societalAdvocacyResources: string;
  societalHealthPractices: string;
  societalBroaderSupport: string;

  // Part C: Concluding Questions and Closing (2 prompts)
  closingAdditionalExperience: string;
  closingQuestionsForTeam: string;

  status: "draft" | "submitted";
  submittedAt?: Date;
  /** Cohort this record belongs to (stamped by the cohort plugin). */
  cohort?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const FellowImpactReportSchema = new Schema<IFellowImpactReport>(
  {
    mentor: { type: Schema.Types.ObjectId, ref: "Mentor", required: true, index: true },
    fellow: { type: Schema.Types.ObjectId, ref: "Fellow", required: true },

    mentorName: { type: String, trim: true, default: "" },
    mentorLocation: { type: String, trim: true, default: "" },
    state: { type: String, trim: true, uppercase: true, default: "", index: true },
    zone: { type: String, trim: true, default: "" },
    numberOfFellows: { type: Number, default: 0 },
    recordedSessionsCount: { type: Number, default: 0 },
    fellowName: { type: String, required: true, trim: true },
    fellowLGA: { type: String, trim: true, default: "" },
    fellowQualification: { type: String, trim: true, default: "" },

    contactFrequency: {
      type: String,
      enum: [...CONTACT_FREQUENCIES, ""],
      default: "",
    },

    // Part A
    mscChange: { type: String, trim: true, default: "" },
    mscStory: { type: String, trim: true, default: "" },
    mscSignificance: { type: String, trim: true, default: "" },
    mscBefore: { type: String, trim: true, default: "" },
    mscAfter: { type: String, trim: true, default: "" },
    mscInvolved: { type: String, trim: true, default: "" },
    mscProjectEffect: { type: String, trim: true, default: "" },
    mscImprovementsNeeded: { type: String, trim: true, default: "" },
    mscChallenges: { type: String, trim: true, default: "" },

    // Part B.1
    individualGrowth: { type: String, trim: true, default: "" },
    individualSkillsStory: { type: String, trim: true, default: "" },
    individualRoleTransformation: { type: String, trim: true, default: "" },

    // Part B.2
    orgChange: { type: String, trim: true, default: "" },
    orgInnovation: { type: String, trim: true, default: "" },
    orgCollaboration: { type: String, trim: true, default: "" },
    orgFieldProblemSolving: { type: String, trim: true, default: "" },

    // Part B.3
    societalChange: { type: String, trim: true, default: "" },
    societalAdvocacyResources: { type: String, trim: true, default: "" },
    societalHealthPractices: { type: String, trim: true, default: "" },
    societalBroaderSupport: { type: String, trim: true, default: "" },

    // Part C
    closingAdditionalExperience: { type: String, trim: true, default: "" },
    closingQuestionsForTeam: { type: String, trim: true, default: "" },

    status: { type: String, enum: ["draft", "submitted"], default: "submitted", index: true },
    submittedAt: { type: Date },
  },
  { timestamps: true },
);

// One end-of-programme impact report per fellow.
FellowImpactReportSchema.index({ fellow: 1 }, { unique: true });

FellowImpactReportSchema.plugin(cohortScopePlugin, { modelName: "FellowImpactReport" });

export const FellowImpactReport: Model<IFellowImpactReport> =
  models.FellowImpactReport ||
  mongoose.model<IFellowImpactReport>("FellowImpactReport", FellowImpactReportSchema);
