/* ──────────────────────────────────────────
   PDF Template: Fellow Impact Report (Most Significant Change)
   End-of-programme evaluation report per fellow
   ────────────────────────────────────────── */
"use client";

import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Font,
} from "@react-pdf/renderer";
import type { FellowImpactReport } from "@/lib/api-client";
import { APP_NAME } from "@/lib/constants";
import {
  FELLOW_IMPACT_QUESTIONS,
  type FellowImpactQuestionGroup,
} from "@/lib/fellow-impact-questions";

Font.register({
  family: "Helvetica",
  fonts: [
    { src: "Helvetica" },
    { src: "Helvetica-Bold", fontWeight: "bold" },
  ],
});

const s = StyleSheet.create({
  page: {
    fontFamily: "Helvetica",
    fontSize: 10.5,
    paddingTop: 40,
    paddingBottom: 50,
    paddingHorizontal: 46,
    color: "#1a1a1a",
  },
  title: {
    fontSize: 15,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 4,
    textTransform: "uppercase",
  },
  subtitle: {
    fontSize: 10.5,
    textAlign: "center",
    marginBottom: 4,
    color: "#555",
  },
  hr: {
    borderBottomWidth: 1,
    borderBottomColor: "#cccccc",
    marginVertical: 10,
  },
  sectionHeader: {
    fontSize: 11.5,
    fontWeight: "bold",
    marginBottom: 6,
    marginTop: 14,
    color: "#c2410c",
    textTransform: "uppercase",
  },
  fieldRow: {
    flexDirection: "row",
    marginBottom: 4,
    lineHeight: 1.4,
  },
  fieldLabel: {
    fontWeight: "bold",
    width: 175,
  },
  fieldValue: {
    flex: 1,
  },
  questionBlock: {
    marginBottom: 9,
  },
  questionPrompt: {
    fontWeight: "bold",
    marginBottom: 2,
    lineHeight: 1.4,
    color: "#222",
  },
  bodyText: {
    lineHeight: 1.55,
    color: "#333",
  },
  noData: {
    color: "#999",
    fontStyle: "italic",
  },
  footer: {
    position: "absolute",
    bottom: 28,
    left: 46,
    right: 46,
    textAlign: "center",
    fontSize: 8,
    color: "#999",
  },
});

const GROUPS: readonly FellowImpactQuestionGroup[] = [
  "Part A: Most Significant Change",
  "Part B.1: Individual Changes",
  "Part B.2: Organizational Changes",
  "Part B.3: Societal Changes",
  "Part C: Concluding Reflections",
];

function Field({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <View style={s.fieldRow}>
      <Text style={s.fieldLabel}>{label}:</Text>
      <Text style={s.fieldValue}>
        {value !== undefined && value !== null && value !== "" ? String(value) : "—"}
      </Text>
    </View>
  );
}

function PageFooter() {
  return (
    <Text
      style={s.footer}
      render={({ pageNumber, totalPages }) =>
        `Page ${pageNumber} of ${totalPages}  |  ${APP_NAME}`
      }
      fixed
    />
  );
}

interface FellowImpactReportPDFProps {
  report: FellowImpactReport;
}

export function FellowImpactReportPDF({ report }: FellowImpactReportPDFProps) {
  const mentorName = report.mentorName || report.mentor?.authId?.name || "—";

  return (
    <Document>
      <Page style={s.page}>
        <PageFooter />

        <Text style={s.title}>Fellow Impact Report (Most Significant Change)</Text>
        <Text style={s.subtitle}>{APP_NAME}</Text>
        <Text style={s.subtitle}>End-of-Programme Evaluation</Text>
        <View style={s.hr} />

        <Text style={s.sectionHeader}>Fellow &amp; Mentorship Context</Text>
        <Field label="Fellow Name" value={report.fellowName} />
        <Field label="LGA / State / Zone" value={report.mentorLocation || report.fellowLGA} />
        <Field label="Qualification" value={report.fellowQualification} />
        <Field label="Name of Mentor" value={mentorName} />
        <Field label="Number of Fellows Assigned" value={report.numberOfFellows} />
        <Field label="Recorded Sessions" value={report.recordedSessionsCount} />
        <Field label="Frequency of Contact" value={report.contactFrequency} />

        {GROUPS.map((group) => {
          const questions = FELLOW_IMPACT_QUESTIONS.filter((q) => q.group === group);
          return (
            <View key={group}>
              <Text style={s.sectionHeader}>{group}</Text>
              {questions.map((q) => {
                const answer = (report[q.key] ?? "").trim();
                return (
                  <View key={q.key} style={s.questionBlock} wrap={false}>
                    <Text style={s.questionPrompt}>
                      Q{q.number}. {q.label}
                    </Text>
                    {answer ? (
                      <Text style={s.bodyText}>{answer}</Text>
                    ) : (
                      <Text style={s.noData}>No response recorded.</Text>
                    )}
                  </View>
                );
              })}
            </View>
          );
        })}
      </Page>
    </Document>
  );
}
