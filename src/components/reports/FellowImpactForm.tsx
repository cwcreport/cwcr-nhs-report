/* ──────────────────────────────────────────
   Mobile-First Fellow Impact Report Form
   (Most Significant Change – End of Programme)
   Shared by /reports/fellow-impact/new and /[id]/edit
   ────────────────────────────────────────── */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  LayoutList,
  Layers,
  Loader2,
  Save,
  Send,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Select } from "@/components/ui/Select";
import {
  api,
  type Fellow,
  type FellowImpactPrefill,
  type FellowImpactReport,
} from "@/lib/api-client";
import {
  CONTACT_FREQUENCIES,
  FELLOW_IMPACT_QUESTIONS,
  FELLOW_IMPACT_QUESTION_KEYS,
  FELLOW_IMPACT_SECTIONS,
  countAnsweredQuestions,
  emptyFellowImpactNarrative,
  isContactFrequency,
  validateFellowImpactSubmission,
  type FellowImpactNarrativeFields,
  type FellowImpactQuestionDef,
  type FellowImpactQuestionKey,
  type FellowImpactStep,
} from "@/lib/fellow-impact-questions";
import { cn } from "@/lib/utils";

interface AutoGrowTextareaProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  disabled?: boolean;
  required?: boolean;
}

function AutoGrowTextarea({
  id,
  value,
  onChange,
  placeholder,
  disabled,
  required,
}: AutoGrowTextareaProps) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(96, el.scrollHeight)}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      id={id}
      rows={3}
      value={value}
      disabled={disabled}
      required={required}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-gray-900 placeholder:text-gray-400 leading-relaxed focus:outline-none focus:ring-2 focus:ring-orange-600 focus:border-transparent disabled:cursor-not-allowed disabled:opacity-50 resize-y min-h-[96px]"
    />
  );
}

interface FellowImpactFormProps {
  mode: "create" | "edit";
  initialFellowId?: string;
  initialReport?: FellowImpactReport;
  initialStep?: FellowImpactStep;
  initialSavedBanner?: boolean;
}

export function FellowImpactForm({
  mode,
  initialFellowId = "",
  initialReport,
  initialStep = 1,
  initialSavedBanner = false,
}: FellowImpactFormProps) {
  const router = useRouter();
  const topRef = useRef<HTMLDivElement | null>(null);

  // ─── Navigation & view mode ───────────────
  const [step, setStep] = useState<FellowImpactStep>(initialStep);
  const [viewMode, setViewMode] = useState<"stepped" | "all">("stepped");

  // ─── Fellows list & status map (create mode) ───
  const [fellows, setFellows] = useState<Fellow[]>([]);
  const [loadingFellows, setLoadingFellows] = useState(mode === "create");
  const [fellowStatusMap, setFellowStatusMap] = useState<
    Record<string, { status: "draft" | "submitted"; reportId: string }>
  >({});

  // ─── Selected fellow + prefill ────────────
  const [selectedFellowId, setSelectedFellowId] = useState<string>(
    mode === "edit"
      ? String((initialReport?.fellow as { _id?: string } | undefined)?._id ?? initialReport?.fellow ?? "")
      : initialFellowId,
  );
  const [prefill, setPrefill] = useState<FellowImpactPrefill | null>(null);
  const [loadingPrefill, setLoadingPrefill] = useState(false);

  // ─── Form fields ──────────────────────────
  const [contactFrequency, setContactFrequency] = useState<string>(
    initialReport?.contactFrequency ?? "",
  );
  const [narrative, setNarrative] = useState<FellowImpactNarrativeFields>(() => {
    const base = emptyFellowImpactNarrative();
    if (initialReport) {
      for (const key of FELLOW_IMPACT_QUESTION_KEYS) {
        base[key] = initialReport[key] ?? "";
      }
    }
    return base;
  });

  // ─── Submission / draft state ─────────────
  const [savingDraft, setSavingDraft] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [savedMessage, setSavedMessage] = useState(
    initialSavedBanner ? "Draft saved. You can continue anytime." : "",
  );

  const isEditingSubmitted = mode === "edit" && initialReport?.status === "submitted";

  // ─── Load mentor's fellows + existing impact statuses in create mode ───
  useEffect(() => {
    if (mode !== "create") return;
    let cancelled = false;

    async function load() {
      setLoadingFellows(true);
      try {
        const [fellowRes, submittedRes, draftRes] = await Promise.all([
          api.fellows.list({ limit: "500" }),
          api.reports.fellowImpact.list({ limit: "500" }),
          api.reports.fellowImpact.list({ status: "draft", limit: "500" }),
        ]);
        if (cancelled) return;
        setFellows(fellowRes.data);

        const map: Record<string, { status: "draft" | "submitted"; reportId: string }> = {};
        for (const r of draftRes.data) {
          const fid = String((r.fellow as { _id?: string } | undefined)?._id ?? r.fellow ?? "");
          if (fid) map[fid] = { status: "draft", reportId: r._id };
        }
        for (const r of submittedRes.data) {
          const fid = String((r.fellow as { _id?: string } | undefined)?._id ?? r.fellow ?? "");
          if (fid) map[fid] = { status: "submitted", reportId: r._id };
        }
        setFellowStatusMap(map);
      } catch {
        // non-fatal; user still sees empty/retry state
      } finally {
        if (!cancelled) setLoadingFellows(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [mode]);

  // ─── Load prefill + availability when fellow changes in create mode ───
  useEffect(() => {
    if (mode !== "create") return;
    if (!selectedFellowId) {
      setPrefill(null);
      return;
    }

    let cancelled = false;
    setLoadingPrefill(true);
    setError("");
    api.reports.fellowImpact
      .prefill(selectedFellowId)
      .then((data) => {
        if (!cancelled) setPrefill(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setPrefill(null);
          setError((err as Error).message || "Failed to load fellow details.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingPrefill(false);
      });

    return () => {
      cancelled = true;
    };
  }, [mode, selectedFellowId]);

  const scrollToFormTop = () => {
    if (topRef.current) {
      topRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const setQuestionValue = (key: FellowImpactQuestionKey, val: string) => {
    setNarrative((prev) => ({ ...prev, [key]: val }));
    if (savedMessage) setSavedMessage("");
  };

  // ─── Progress calculations ────────────────
  const totalAnswered = useMemo(() => countAnsweredQuestions(narrative), [narrative]);
  const totalQuestions = FELLOW_IMPACT_QUESTION_KEYS.length;
  const progressPct = Math.round((totalAnswered / totalQuestions) * 100);

  const stepStats = useMemo(() => {
    const map: Record<FellowImpactStep, { answered: number; total: number; complete: boolean }> = {
      1: {
        answered: (selectedFellowId ? 1 : 0) + (isContactFrequency(contactFrequency) ? 1 : 0),
        total: 2,
        complete: Boolean(selectedFellowId) && isContactFrequency(contactFrequency),
      },
      2: { answered: 0, total: 0, complete: false },
      3: { answered: 0, total: 0, complete: false },
      4: { answered: 0, total: 0, complete: false },
      5: { answered: 0, total: 0, complete: false },
    };

    for (const q of FELLOW_IMPACT_QUESTIONS) {
      const s = map[q.step];
      s.total += 1;
      if (narrative[q.key].trim().length > 0) {
        s.answered += 1;
      }
    }

    map[2].complete =
      narrative.mscChange.trim().length > 0 &&
      narrative.mscStory.trim().length > 0 &&
      narrative.mscSignificance.trim().length > 0;
    map[3].complete = map[3].answered > 0;
    map[4].complete = map[4].answered > 0;
    map[5].complete = map[5].answered > 0;

    return map;
  }, [selectedFellowId, contactFrequency, narrative]);

  const duplicateBlocked = mode === "create" && Boolean(prefill?.availability?.exists);

  const contextInfo = useMemo(() => {
    if (mode === "edit" && initialReport) {
      return {
        mentorName: initialReport.mentorName || initialReport.mentor?.authId?.name || "—",
        mentorLocation: initialReport.mentorLocation || initialReport.fellowLGA || "—",
        numberOfFellows: initialReport.numberOfFellows ?? 0,
        recordedSessionsCount: initialReport.recordedSessionsCount ?? 0,
        fellowName: initialReport.fellowName,
        fellowLGA: initialReport.fellowLGA,
        fellowQualification: initialReport.fellowQualification || "—",
      };
    }
    if (prefill) {
      return {
        mentorName: prefill.mentorName || "—",
        mentorLocation: prefill.mentorLocation || prefill.fellow.lga || "—",
        numberOfFellows: prefill.numberOfFellows,
        recordedSessionsCount: prefill.recordedSessionsCount,
        fellowName: prefill.fellow.name,
        fellowLGA: prefill.fellow.lga,
        fellowQualification: prefill.fellow.qualification || "—",
      };
    }
    return null;
  }, [mode, initialReport, prefill]);

  // ─── Save Draft / Submit ──────────────────
  const buildPayload = (status: "draft" | "submitted") => ({
    fellow: selectedFellowId,
    contactFrequency,
    ...narrative,
    status,
  });

  const handleSaveDraft = async () => {
    setError("");
    setSavedMessage("");
    if (!selectedFellowId) {
      setError("Please select a fellow before saving a draft.");
      setStep(1);
      scrollToFormTop();
      return;
    }
    if (duplicateBlocked) {
      setError(prefill?.availability?.duplicateReason || "A report already exists for this fellow.");
      return;
    }

    setSavingDraft(true);
    try {
      if (mode === "create") {
        const created = await api.reports.fellowImpact.create(buildPayload("draft"));
        router.replace(`/reports/fellow-impact/${created._id}/edit?step=${step}&saved=1`);
      } else if (initialReport) {
        await api.reports.fellowImpact.update(initialReport._id, buildPayload("draft"));
        setSavedMessage("Draft saved. You can finish and submit anytime.");
      }
    } catch (err) {
      setError((err as Error).message || "Failed to save draft.");
      scrollToFormTop();
    } finally {
      setSavingDraft(false);
    }
  };

  const handleSubmit = async () => {
    setError("");
    setSavedMessage("");

    if (!selectedFellowId) {
      setError("Please select a fellow first.");
      setStep(1);
      scrollToFormTop();
      return;
    }
    if (duplicateBlocked) {
      setError(prefill?.availability?.duplicateReason || "A report already exists for this fellow.");
      setStep(1);
      scrollToFormTop();
      return;
    }

    const validationError = validateFellowImpactSubmission({
      contactFrequency,
      ...narrative,
    });
    if (validationError) {
      setError(validationError);
      if (!isContactFrequency(contactFrequency)) {
        setStep(1);
      } else {
        setStep(2);
      }
      scrollToFormTop();
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "create") {
        const created = await api.reports.fellowImpact.create(buildPayload("submitted"));
        router.push(`/reports/fellow-impact/${created._id}`);
      } else if (initialReport) {
        await api.reports.fellowImpact.update(initialReport._id, buildPayload("submitted"));
        router.push(`/reports/fellow-impact/${initialReport._id}`);
      }
    } catch (err) {
      setError((err as Error).message || "Failed to submit report.");
      scrollToFormTop();
    } finally {
      setSubmitting(false);
    }
  };

  const renderQuestionCard = (q: FellowImpactQuestionDef) => (
    <div
      key={q.key}
      className="rounded-xl border border-gray-200 bg-white p-4 sm:p-5 shadow-xs space-y-2.5"
    >
      <div className="flex items-start justify-between gap-3">
        <label
          htmlFor={`q-${q.key}`}
          className="block text-sm sm:text-[15px] font-medium text-gray-900 leading-snug"
        >
          <span className="inline-flex items-center justify-center rounded-md bg-orange-50 text-orange-700 font-semibold text-xs px-1.5 py-0.5 mr-2">
            Q{q.number}
          </span>
          {q.label}
        </label>
        <span
          className={cn(
            "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium",
            q.required
              ? "bg-orange-100 text-orange-800"
              : "bg-gray-100 text-gray-500",
          )}
        >
          {q.required ? "Required" : "Optional"}
        </span>
      </div>
      <AutoGrowTextarea
        id={`q-${q.key}`}
        value={narrative[q.key]}
        onChange={(val) => setQuestionValue(q.key, val)}
        placeholder={q.placeholder}
        disabled={duplicateBlocked || submitting || savingDraft}
      />
    </div>
  );

  const renderStep1 = () => (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base sm:text-lg flex items-center gap-2">
          <UserCheck className="h-5 w-5 text-orange-700" />
          Fellow &amp; Mentorship Context
        </CardTitle>
        <p className="text-xs sm:text-sm text-gray-500">
          Select the fellow and confirm how frequently you stayed in contact during the programme.
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        {mode === "create" ? (
          <div>
            <Select
              label="Select Fellow *"
              value={selectedFellowId}
              disabled={loadingFellows}
              onChange={(e) => {
                setSelectedFellowId(e.target.value);
                setError("");
                setSavedMessage("");
              }}
              placeholder={loadingFellows ? "Loading fellows…" : "Choose a fellow…"}
              options={fellows.map((f) => {
                const st = fellowStatusMap[f._id];
                const tag =
                  st?.status === "submitted"
                    ? " (Submitted)"
                    : st?.status === "draft"
                      ? " (Draft saved)"
                      : "";
                return {
                  value: f._id,
                  label: `${f.name} — ${f.lga}${tag}`,
                };
              })}
              className="h-11 text-base sm:text-sm"
            />
          </div>
        ) : null}

        {loadingPrefill && (
          <div className="flex items-center gap-2 text-sm text-gray-500 py-2">
            <Loader2 className="h-4 w-4 animate-spin text-orange-600" />
            Loading fellow context…
          </div>
        )}

        {duplicateBlocked && prefill?.availability && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-3">
            <div className="flex items-start gap-2.5 text-sm text-amber-900">
              <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">
                  {prefill.availability.existingIsDraft
                    ? "Draft already exists for this fellow"
                    : "Impact report already submitted"}
                </p>
                <p className="text-amber-800 mt-0.5">
                  {prefill.availability.duplicateReason}
                </p>
              </div>
            </div>
            {prefill.availability.existingReportId && (
              <div>
                <Link
                  href={
                    prefill.availability.existingIsDraft
                      ? `/reports/fellow-impact/${prefill.availability.existingReportId}/edit`
                      : `/reports/fellow-impact/${prefill.availability.existingReportId}`
                  }
                >
                  <Button size="sm" variant="outline" className="bg-white min-h-[40px]">
                    {prefill.availability.existingIsDraft ? "Resume Draft" : "View Report"}
                  </Button>
                </Link>
              </div>
            )}
          </div>
        )}

        {contextInfo && (
          <div className="rounded-xl border border-gray-200 bg-gray-50/80 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-3">
              Auto-filled Programme Details
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-sm">
              <div>
                <p className="text-xs text-gray-500">Fellow Name</p>
                <p className="font-medium text-gray-900">{contextInfo.fellowName}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">LGA / State / Zone</p>
                <p className="font-medium text-gray-900">{contextInfo.mentorLocation}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Qualification</p>
                <p className="font-medium text-gray-900">{contextInfo.fellowQualification}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Name of Mentor</p>
                <p className="font-medium text-gray-900">{contextInfo.mentorName}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Number of Fellows Assigned</p>
                <p className="font-medium text-gray-900">{contextInfo.numberOfFellows}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Recorded Mentorship Sessions</p>
                <p className="font-medium text-gray-900">{contextInfo.recordedSessionsCount}</p>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-2.5">
          <label className="block text-sm font-medium text-gray-800">
            Frequency of Contact with this Fellow <span className="text-orange-700">*</span>
          </label>
          <p className="text-xs text-gray-500">
            Tap the option that best reflects how often you communicated or met with this fellow.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-1">
            {CONTACT_FREQUENCIES.map((freq) => {
              const selected = contactFrequency === freq;
              return (
                <button
                  key={freq}
                  type="button"
                  disabled={duplicateBlocked || submitting || savingDraft}
                  onClick={() => {
                    setContactFrequency(freq);
                    if (savedMessage) setSavedMessage("");
                  }}
                  className={cn(
                    "min-h-[44px] rounded-lg border px-3 py-2 text-sm font-medium transition-all flex items-center justify-center gap-1.5",
                    selected
                      ? "border-orange-600 bg-orange-50 text-orange-800 ring-2 ring-orange-600/20"
                      : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50",
                    (duplicateBlocked || submitting || savingDraft) && "opacity-50 cursor-not-allowed",
                  )}
                >
                  {selected && <Check className="h-4 w-4 text-orange-700 shrink-0" />}
                  <span>{freq}</span>
                </button>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );

  const renderQuestionsForStep = (targetStep: 2 | 3 | 4 | 5) => {
    const meta = FELLOW_IMPACT_SECTIONS.find((s) => s.step === targetStep)!;
    const questions = FELLOW_IMPACT_QUESTIONS.filter((q) => q.step === targetStep);

    if (targetStep === 5) {
      const societal = questions.filter((q) => q.group === "Part B.3: Societal Changes");
      const closing = questions.filter((q) => q.group === "Part C: Concluding Reflections");
      return (
        <div className="space-y-6">
          <div className="space-y-3">
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-gray-900">
                Part B.3: Societal Changes
              </h2>
              <p className="text-xs sm:text-sm text-gray-500">
                Broader impact of this fellow&apos;s work on communities and public health systems.
              </p>
            </div>
            <div className="space-y-3.5">{societal.map(renderQuestionCard)}</div>
          </div>

          <div className="space-y-3 pt-2 border-t border-gray-200">
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-gray-900">
                Part C: Concluding Questions &amp; Closing
              </h2>
              <p className="text-xs sm:text-sm text-gray-500">
                Any final reflections about mentoring this fellow or questions for the programme team.
              </p>
            </div>
            <div className="space-y-3.5">{closing.map(renderQuestionCard)}</div>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-3.5">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-gray-900">{meta.title}</h2>
          <p className="text-xs sm:text-sm text-gray-500">{meta.subtitle}</p>
        </div>
        {targetStep === 2 && (
          <p className="text-xs text-gray-600 bg-orange-50/70 border border-orange-200/80 rounded-lg px-3 py-2">
            Only <strong>Q1–Q3</strong> are required to submit. Answer any remaining questions that apply to this fellow&apos;s story — you can save a draft at any time.
          </p>
        )}
        <div className="space-y-3.5">{questions.map(renderQuestionCard)}</div>
      </div>
    );
  };

  return (
    <div ref={topRef} className="space-y-5 pb-8">
      {/* Progress + View Mode Header */}
      <Card>
        <CardContent className="pt-4 pb-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs sm:text-sm text-gray-600">
              <span className="font-semibold text-gray-900">{totalAnswered}</span> of{" "}
              <span className="font-semibold text-gray-900">{totalQuestions}</span> prompts answered
              <span className="text-gray-400"> ({progressPct}%)</span>
            </div>
            <button
              type="button"
              onClick={() => setViewMode((m) => (m === "stepped" ? "all" : "stepped"))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 min-h-[36px]"
            >
              {viewMode === "stepped" ? (
                <>
                  <LayoutList className="h-3.5 w-3.5" />
                  Show all sections
                </>
              ) : (
                <>
                  <Layers className="h-3.5 w-3.5" />
                  Step-by-step view
                </>
              )}
            </button>
          </div>

          <div className="h-2 w-full rounded-full bg-gray-100 overflow-hidden">
            <div
              className="h-full bg-orange-600 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {viewMode === "stepped" && (
            <div className="flex items-center gap-2 overflow-x-auto pt-1 pb-1">
              {FELLOW_IMPACT_SECTIONS.map((s) => {
                const active = step === s.step;
                const stat = stepStats[s.step];
                return (
                  <button
                    key={s.step}
                    type="button"
                    onClick={() => {
                      setStep(s.step);
                      scrollToFormTop();
                    }}
                    className={cn(
                      "shrink-0 min-h-[40px] rounded-lg border px-3 py-1.5 text-xs font-medium flex items-center gap-2 transition-colors",
                      active
                        ? "border-orange-600 bg-orange-50 text-orange-800"
                        : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50",
                    )}
                  >
                    <span
                      className={cn(
                        "inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold",
                        stat.complete
                          ? "bg-green-100 text-green-700"
                          : active
                            ? "bg-orange-600 text-white"
                            : "bg-gray-100 text-gray-600",
                      )}
                    >
                      {stat.complete ? <Check className="h-3 w-3" /> : s.step}
                    </span>
                    <span>{s.shortTitle}</span>
                    {s.step > 1 && (
                      <span className="text-[11px] text-gray-400">
                        {stat.answered}/{stat.total}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Banners */}
      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {savedMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" />
          <span>{savedMessage}</span>
        </div>
      )}

      {/* Main Content */}
      {viewMode === "all" ? (
        <div className="space-y-8">
          {renderStep1()}
          {renderQuestionsForStep(2)}
          {renderQuestionsForStep(3)}
          {renderQuestionsForStep(4)}
          {renderQuestionsForStep(5)}
        </div>
      ) : (
        <div>
          {step === 1 && renderStep1()}
          {step === 2 && renderQuestionsForStep(2)}
          {step === 3 && renderQuestionsForStep(3)}
          {step === 4 && renderQuestionsForStep(4)}
          {step === 5 && renderQuestionsForStep(5)}
        </div>
      )}

      {/* Sticky Bottom Action Bar */}
      <div className="sticky bottom-0 z-30 border-t border-gray-200 bg-white/95 backdrop-blur px-4 py-3 -mx-4 sm:mx-0 sm:rounded-xl sm:border shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {viewMode === "stepped" && step > 1 && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setStep((prev) => Math.max(1, prev - 1) as FellowImpactStep);
                  scrollToFormTop();
                }}
                disabled={submitting || savingDraft}
                className="min-h-[44px]"
              >
                <ArrowLeft className="h-4 w-4 mr-1.5" />
                Back
              </Button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 ml-auto">
            {!isEditingSubmitted && (
              <Button
                type="button"
                variant="outline"
                onClick={handleSaveDraft}
                disabled={
                  !selectedFellowId || duplicateBlocked || savingDraft || submitting
                }
                className="min-h-[44px]"
              >
                {savingDraft ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                ) : (
                  <Save className="h-4 w-4 mr-1.5" />
                )}
                {savingDraft ? "Saving…" : "Save Draft"}
              </Button>
            )}

            {viewMode === "stepped" && step < 5 ? (
              <Button
                type="button"
                onClick={() => {
                  setStep((prev) => Math.min(5, prev + 1) as FellowImpactStep);
                  scrollToFormTop();
                }}
                disabled={duplicateBlocked || submitting || savingDraft}
                className="min-h-[44px]"
              >
                Next
                <ArrowRight className="h-4 w-4 ml-1.5" />
              </Button>
            ) : (
              <Button
                type="button"
                onClick={handleSubmit}
                disabled={
                  !selectedFellowId || duplicateBlocked || submitting || savingDraft
                }
                className="min-h-[44px]"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                ) : (
                  <Send className="h-4 w-4 mr-1.5" />
                )}
                {submitting
                  ? "Submitting…"
                  : isEditingSubmitted
                    ? "Save Changes"
                    : "Submit Report"}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
