/* ──────────────────────────────────────────
   Fellow Impact Report (Most Significant Change)
   Shared question definitions, section metadata, and validation.
   Client-safe: no database imports.
   ────────────────────────────────────────── */

export const CONTACT_FREQUENCIES = [
  "Daily",
  "Weekly",
  "Bi-weekly",
  "Monthly",
  "Rarely",
] as const;

export type ContactFrequency = (typeof CONTACT_FREQUENCIES)[number] | "";

export type FellowImpactStep = 1 | 2 | 3 | 4 | 5;

export interface FellowImpactSectionMeta {
  step: FellowImpactStep;
  shortTitle: string;
  title: string;
  subtitle: string;
}

export const FELLOW_IMPACT_SECTIONS: readonly FellowImpactSectionMeta[] = [
  {
    step: 1,
    shortTitle: "Context",
    title: "Fellow & Mentorship Context",
    subtitle: "Select the fellow and confirm your frequency of contact.",
  },
  {
    step: 2,
    shortTitle: "MSC Story",
    title: "Part A: Most Significant Change Story",
    subtitle: "Capture the single most meaningful change you observed for this fellow.",
  },
  {
    step: 3,
    shortTitle: "Individual",
    title: "Part B.1: Individual Changes",
    subtitle: "Personal and professional growth of this fellow since the National Health Fellows Programme began.",
  },
  {
    step: 4,
    shortTitle: "Organizational",
    title: "Part B.2: Organizational Changes",
    subtitle: "Impact of this fellow on their host health facility and organization.",
  },
  {
    step: 5,
    shortTitle: "Societal & Closing",
    title: "Part B.3: Societal Changes & Closing",
    subtitle: "Broader impact on communities and public health systems, plus final reflections.",
  },
] as const;

export type FellowImpactQuestionKey =
  | "mscChange"
  | "mscStory"
  | "mscSignificance"
  | "mscBefore"
  | "mscAfter"
  | "mscInvolved"
  | "mscProjectEffect"
  | "mscImprovementsNeeded"
  | "mscChallenges"
  | "individualGrowth"
  | "individualSkillsStory"
  | "individualRoleTransformation"
  | "orgChange"
  | "orgInnovation"
  | "orgCollaboration"
  | "orgFieldProblemSolving"
  | "societalChange"
  | "societalAdvocacyResources"
  | "societalHealthPractices"
  | "societalBroaderSupport"
  | "closingAdditionalExperience"
  | "closingQuestionsForTeam";

export type FellowImpactQuestionGroup =
  | "Part A: Most Significant Change"
  | "Part B.1: Individual Changes"
  | "Part B.2: Organizational Changes"
  | "Part B.3: Societal Changes"
  | "Part C: Concluding Reflections";

export interface FellowImpactQuestionDef {
  key: FellowImpactQuestionKey;
  number: number;
  step: 2 | 3 | 4 | 5;
  group: FellowImpactQuestionGroup;
  label: string;
  shortLabel: string;
  placeholder: string;
  required: boolean;
}

export const FELLOW_IMPACT_QUESTIONS: readonly FellowImpactQuestionDef[] = [
  // ─── Part A: Most Significant Change Story ───
  {
    key: "mscChange",
    number: 1,
    step: 2,
    group: "Part A: Most Significant Change",
    label: "Thinking back over the mentorship period, what do you think was the most significant change that occurred in relation to this fellow?",
    shortLabel: "Most Significant Change",
    placeholder: "Briefly state the key change you observed for this fellow…",
    required: true,
  },
  {
    key: "mscStory",
    number: 2,
    step: 2,
    group: "Part A: Most Significant Change",
    label: "Can you tell us the story of that change?",
    shortLabel: "Story of the Change",
    placeholder: "Describe what happened, step by step, in your own words…",
    required: true,
  },
  {
    key: "mscSignificance",
    number: 3,
    step: 2,
    group: "Part A: Most Significant Change",
    label: "Why do you think this change is significant?",
    shortLabel: "Why It Is Significant",
    placeholder: "Explain why this change matters for the fellow, facility, or community…",
    required: true,
  },
  {
    key: "mscBefore",
    number: 4,
    step: 2,
    group: "Part A: Most Significant Change",
    label: "What was happening before this change occurred?",
    shortLabel: "Situation Before",
    placeholder: "Describe the baseline situation before the change took place…",
    required: false,
  },
  {
    key: "mscAfter",
    number: 5,
    step: 2,
    group: "Part A: Most Significant Change",
    label: "What is happening now, after the change?",
    shortLabel: "Situation After",
    placeholder: "Describe what is different now as a result of this change…",
    required: false,
  },
  {
    key: "mscInvolved",
    number: 6,
    step: 2,
    group: "Part A: Most Significant Change",
    label: "Who was involved in this change?",
    shortLabel: "People Involved",
    placeholder: "List or describe the key people, teams, or stakeholders involved…",
    required: false,
  },
  {
    key: "mscProjectEffect",
    number: 7,
    step: 2,
    group: "Part A: Most Significant Change",
    label: "How did this change affect the project?",
    shortLabel: "Effect on Project",
    placeholder: "Explain how this change influenced the fellow's work or project outcomes…",
    required: false,
  },
  {
    key: "mscImprovementsNeeded",
    number: 8,
    step: 2,
    group: "Part A: Most Significant Change",
    label: "What is needed to improve on this change?",
    shortLabel: "Improvements Needed",
    placeholder: "Note any support, resources, or follow-up needed to sustain or improve it…",
    required: false,
  },
  {
    key: "mscChallenges",
    number: 9,
    step: 2,
    group: "Part A: Most Significant Change",
    label: "What were the challenges and drawbacks?",
    shortLabel: "Challenges & Drawbacks",
    placeholder: "Share any obstacles, setbacks, or unintended drawbacks encountered…",
    required: false,
  },

  // ─── Part B.1: Individual Changes ───
  {
    key: "individualGrowth",
    number: 10,
    step: 3,
    group: "Part B.1: Individual Changes",
    label: "In your opinion, what is the most significant change you've seen in this fellow's personal or professional development since the programme started?",
    shortLabel: "Personal & Professional Growth",
    placeholder: "Describe how the fellow has grown personally or professionally…",
    required: false,
  },
  {
    key: "individualSkillsStory",
    number: 11,
    step: 3,
    group: "Part B.1: Individual Changes",
    label: "Can you share a story about how the mentorship helped this fellow gain new skills, such as empathy, data literacy, or a solutions-focused mindset?",
    shortLabel: "New Skills Gained",
    placeholder: "Share an example of new skills or mindset shifts developed through mentorship…",
    required: false,
  },
  {
    key: "individualRoleTransformation",
    number: 12,
    step: 3,
    group: "Part B.1: Individual Changes",
    label: "Can you describe how the programme has transformed this fellow's understanding of their role from a grassroots leader to a community health advocate?",
    shortLabel: "Role Transformation",
    placeholder: "Explain how their understanding of leadership and community health advocacy evolved…",
    required: false,
  },

  // ─── Part B.2: Organizational Changes ───
  {
    key: "orgChange",
    number: 13,
    step: 4,
    group: "Part B.2: Organizational Changes",
    label: "What is the most significant change that this fellow has initiated or contributed to at their health facility or organization?",
    shortLabel: "Facility / Organizational Change",
    placeholder: "Describe the key improvement or contribution at their host facility or organization…",
    required: false,
  },
  {
    key: "orgInnovation",
    number: 14,
    step: 4,
    group: "Part B.2: Organizational Changes",
    label: "Can you tell us about a specific project, process, or innovation that this fellow introduced, such as a new data management system or a digital health solution?",
    shortLabel: "Project / Innovation Introduced",
    placeholder: "Share details of any new process, tool, data workflow, or innovation introduced…",
    required: false,
  },
  {
    key: "orgCollaboration",
    number: 15,
    step: 4,
    group: "Part B.2: Organizational Changes",
    label: "How has this fellow's work led to improved collaboration among staff or a shift in how the organization tackles health challenges?",
    shortLabel: "Staff Collaboration & Culture",
    placeholder: "Explain how teamwork or problem-solving within the organization changed…",
    required: false,
  },
  {
    key: "orgFieldProblemSolving",
    number: 16,
    step: 4,
    group: "Part B.2: Organizational Changes",
    label: "Can you share a story about this fellow moving from a theoretical approach to active field research and problem-solving, like during a vaccination campaign or PHC assessment?",
    shortLabel: "Active Field Problem-Solving",
    placeholder: "Give a concrete field example (e.g. vaccination drive, PHC assessment, outreach)…",
    required: false,
  },

  // ─── Part B.3: Societal Changes ───
  {
    key: "societalChange",
    number: 17,
    step: 5,
    group: "Part B.3: Societal Changes",
    label: "What is the most significant change you've observed in a community as a direct result of this fellow's work?",
    shortLabel: "Community-Level Change",
    placeholder: "Describe the most visible community impact resulting from this fellow's efforts…",
    required: false,
  },
  {
    key: "societalAdvocacyResources",
    number: 18,
    step: 5,
    group: "Part B.3: Societal Changes",
    label: "Can you describe a specific instance where this fellow's advocacy led to securing community resources, such as land for a new health facility?",
    shortLabel: "Resource Advocacy",
    placeholder: "Share any example where advocacy mobilized land, funds, equipment, or support…",
    required: false,
  },
  {
    key: "societalHealthPractices",
    number: 19,
    step: 5,
    group: "Part B.3: Societal Changes",
    label: "How has this fellow's work helped to improve community health practices or change the way local leaders engage with public health initiatives?",
    shortLabel: "Community Practices & Leadership",
    placeholder: "Describe shifts in community health behaviours or local leader engagement…",
    required: false,
  },
  {
    key: "societalBroaderSupport",
    number: 20,
    step: 5,
    group: "Part B.3: Societal Changes",
    label: "Have you seen any evidence of this fellow's work leading to broader support from government or diaspora groups for community projects?",
    shortLabel: "Government / Diaspora Support",
    placeholder: "Note any government, partner, or diaspora backing sparked by their work…",
    required: false,
  },

  // ─── Part C: Concluding Reflections ───
  {
    key: "closingAdditionalExperience",
    number: 21,
    step: 5,
    group: "Part C: Concluding Reflections",
    label: "Is there anything else you would like to share about your experience mentoring this fellow in the National Health Fellows Programme that you feel is important for us to know?",
    shortLabel: "Additional Experience",
    placeholder: "Share any other reflections, highlights, or recommendations…",
    required: false,
  },
  {
    key: "closingQuestionsForTeam",
    number: 22,
    step: 5,
    group: "Part C: Concluding Reflections",
    label: "Do you have any questions, feedback, or follow-up requests for the programme team?",
    shortLabel: "Questions / Feedback for Programme Team",
    placeholder: "Optional questions or feedback for the programme team…",
    required: false,
  },
] as const;

export const FELLOW_IMPACT_QUESTION_KEYS: readonly FellowImpactQuestionKey[] =
  FELLOW_IMPACT_QUESTIONS.map((q) => q.key);

export type FellowImpactNarrativeFields = Record<FellowImpactQuestionKey, string>;

export function emptyFellowImpactNarrative(): FellowImpactNarrativeFields {
  return {
    mscChange: "",
    mscStory: "",
    mscSignificance: "",
    mscBefore: "",
    mscAfter: "",
    mscInvolved: "",
    mscProjectEffect: "",
    mscImprovementsNeeded: "",
    mscChallenges: "",
    individualGrowth: "",
    individualSkillsStory: "",
    individualRoleTransformation: "",
    orgChange: "",
    orgInnovation: "",
    orgCollaboration: "",
    orgFieldProblemSolving: "",
    societalChange: "",
    societalAdvocacyResources: "",
    societalHealthPractices: "",
    societalBroaderSupport: "",
    closingAdditionalExperience: "",
    closingQuestionsForTeam: "",
  };
}

export function countAnsweredQuestions(
  narrative: Partial<Record<FellowImpactQuestionKey, string | null | undefined>>,
): number {
  let count = 0;
  for (const key of FELLOW_IMPACT_QUESTION_KEYS) {
    if (String(narrative[key] ?? "").trim().length > 0) {
      count += 1;
    }
  }
  return count;
}

export function isContactFrequency(value: unknown): value is (typeof CONTACT_FREQUENCIES)[number] {
  return typeof value === "string" && (CONTACT_FREQUENCIES as readonly string[]).includes(value);
}

/**
 * Validates a Fellow Impact Report before final submission (not called for drafts).
 * Returns a human-readable error message, or null when valid.
 */
export function validateFellowImpactSubmission(fields: {
  contactFrequency?: string | null;
  mscChange?: string | null;
  mscStory?: string | null;
  mscSignificance?: string | null;
}): string | null {
  if (!isContactFrequency(fields.contactFrequency)) {
    return "Please select your frequency of contact with this fellow before submitting.";
  }

  const missing: string[] = [];
  if (!String(fields.mscChange ?? "").trim()) {
    missing.push("the most significant change (Part A, Q1)");
  }
  if (!String(fields.mscStory ?? "").trim()) {
    missing.push("the story of that change (Part A, Q2)");
  }
  if (!String(fields.mscSignificance ?? "").trim()) {
    missing.push("why the change is significant (Part A, Q3)");
  }

  if (missing.length > 0) {
    return `Please complete ${missing.join(", ")} before submitting.`;
  }

  return null;
}
