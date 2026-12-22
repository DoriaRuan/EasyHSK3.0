import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Headphones,
  RefreshCw,
  RotateCcw,
  Volume2,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { countChineseChars, gradeEssayZeroCost, type EssayGradeResult } from '../lib/essayGrader';
import { getLevelRule, type ExamSectionKey } from '../lib/hskConfig';
import { speakChinese } from '../lib/speech';
import type {
  EssayPromptTask,
  FillHanziWriteQuestion,
  LessonData,
  PinyinWriteQuestion,
  QuizQuestion,
  ReorderSentenceQuestion,
} from '../types/hsk';

interface QuizTabProps {
  lesson: LessonData;
  bestScore?: number;
  bestTotal?: number;
  seenQuizIds?: string[];
  onFinishQuiz: (score: number, total: number) => void;
  onMarkSeenQuizIds?: (ids: string[]) => void;
}

interface DrawnQuizQuestion extends QuizQuestion {
  shuffledOptions: Array<{ text: string; pinyin?: string; origIndex: number }>;
  mappedAnswerIndex: number;
}

interface DrawnExam {
  drawNumber: number;
  listening: DrawnQuizQuestion[];
  reading: DrawnQuizQuestion[];
  pinyinInputs: PinyinWriteQuestion[];
  fillHanzi: FillHanziWriteQuestion[];
  reorder: Array<ReorderSentenceQuestion & { shuffledWords: string[] }>;
  essays: EssayPromptTask[];
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Ưu tiên bốc câu chưa làm trước; nếu hết câu mới thì xáo trộn toàn bộ ngân hàng để phủ kín từ vựng.
 */
function pickFromBank<T extends { id: string }>(bank: T[], count: number, seenSet: Set<string>): T[] {
  if (bank.length === 0) return [];
  const limit = Math.min(count, bank.length);
  const unseen = shuffleArray(bank.filter((item) => !seenSet.has(item.id)));
  if (unseen.length >= limit) {
    return unseen.slice(0, limit);
  }
  const seen = shuffleArray(bank.filter((item) => seenSet.has(item.id)));
  return [...unseen, ...seen.slice(0, limit - unseen.length)];
}

function shuffleMcqOptions(q: QuizQuestion): DrawnQuizQuestion {
  const tagged = q.options.map((text, idx) => ({
    text,
    pinyin: q.optionsPinyin?.[idx],
    origIndex: idx,
  }));
  const shuffled = shuffleArray(tagged);
  const mappedAnswerIndex = shuffled.findIndex((item) => item.origIndex === q.answerIndex);
  return {
    ...q,
    shuffledOptions: shuffled,
    mappedAnswerIndex: mappedAnswerIndex >= 0 ? mappedAnswerIndex : 0,
  };
}

function normalizeAnswer(str: string): string {
  return str.replace(/[\s\p{P}\p{S}]+/gu, '').trim();
}

function buildExamDraw(lesson: LessonData, seenQuizIds: string[], drawNumber: number): DrawnExam {
  const seenSet = new Set(seenQuizIds);
  const bank = lesson.examBank;

  const rawListening = bank?.listening ?? [];
  const rawReading = bank?.reading ?? lesson.quiz;
  const rawPinyin = bank?.writing?.pinyinInputs ?? [];
  const rawFill = bank?.writing?.fillHanzi ?? [];
  const rawReorder = bank?.writing?.reorder ?? [];
  const essays = bank?.writing?.essays ?? [];

  const listeningLimit = bank?.drawLimits?.listening ?? Math.min(6, rawListening.length);
  const readingLimit = bank?.drawLimits?.reading ?? Math.min(10, rawReading.length);
  const reorderLimit = bank?.drawLimits?.reorder ?? Math.min(4, rawReorder.length);
  const pinyinLimit = bank?.drawLimits?.pinyinInputs ?? Math.min(6, rawPinyin.length);
  const fillLimit = bank?.drawLimits?.fillHanzi ?? Math.min(6, rawFill.length);

  return {
    drawNumber,
    listening: pickFromBank(rawListening, listeningLimit, seenSet).map(shuffleMcqOptions),
    reading: pickFromBank(rawReading, readingLimit, seenSet).map(shuffleMcqOptions),
    pinyinInputs: pickFromBank(rawPinyin, pinyinLimit, seenSet),
    fillHanzi: pickFromBank(rawFill, fillLimit, seenSet),
    reorder: pickFromBank(rawReorder, reorderLimit, seenSet).map((item) => ({
      ...item,
      shuffledWords: shuffleArray(item.words),
    })),
    essays,
  };
}

const SECTION_LABELS: Record<ExamSectionKey, string> = {
  listening: 'Phần 1 · Nghe',
  reading: 'Phần 2 · Đọc',
  writing: 'Phần 3 · Viết',
};

export function QuizTab({
  lesson,
  bestScore,
  bestTotal,
  seenQuizIds = [],
  onFinishQuiz,
  onMarkSeenQuizIds,
}: QuizTabProps) {
  const rule = getLevelRule(lesson.level);
  const showPinyin = rule.showPinyinInExam;
  const availableSections = rule.sections;

  const [exam, setExam] = useState<DrawnExam>(() => buildExamDraw(lesson, seenQuizIds, 1));
  const [activeSection, setActiveSection] = useState<ExamSectionKey>(availableSections[0] ?? 'reading');

  // Section answers
  const [mcqAnswers, setMcqAnswers] = useState<Record<string, number>>({});
  const [textAnswers, setTextAnswers] = useState<Record<string, string>>({});
  const [reorderSelection, setReorderSelection] = useState<Record<string, number[]>>({});
  const [essayTexts, setEssayTexts] = useState<Record<string, string>>({});
  const [playCounts, setPlayCounts] = useState<Record<string, number>>({});

  // Independent section submissions
  const [submittedSections, setSubmittedSections] = useState<Record<ExamSectionKey, boolean>>({
    listening: false,
    reading: false,
    writing: false,
  });

  // Auto-graded essay results
  const [essayGrades, setEssayGrades] = useState<Record<string, EssayGradeResult>>({});

  // Collapsible explanations & essay samples (hidden by default!)
  const [openExplanations, setOpenExplanations] = useState<Record<string, boolean>>({});
  const [openSamples, setOpenSamples] = useState<Record<string, boolean>>({});

  const vocabWords = useMemo(() => lesson.vocab.map((v) => v.word), [lesson.vocab]);

  const totalBankCount =
    (lesson.examBank?.listening.length ?? 0) +
    (lesson.examBank?.reading.length ?? lesson.quiz.length) +
    (lesson.examBank?.writing?.reorder?.length ?? 0) +
    (lesson.examBank?.writing?.pinyinInputs?.length ?? 0) +
    (lesson.examBank?.writing?.fillHanzi?.length ?? 0);

  const sectionScores = useMemo(() => {
    const listeningCorrect = exam.listening.filter((q) => mcqAnswers[q.id] === q.mappedAnswerIndex).length;
    const readingCorrect = exam.reading.filter((q) => mcqAnswers[q.id] === q.mappedAnswerIndex).length;

    const pinyinCorrect = exam.pinyinInputs.filter((q) => {
      const userVal = normalizeAnswer(textAnswers[q.id] ?? '');
      const valid = [q.answer, ...(q.acceptedAnswers ?? [])].map(normalizeAnswer);
      return userVal.length > 0 && valid.includes(userVal);
    }).length;

    const fillCorrect = exam.fillHanzi.filter((q) => {
      const userVal = normalizeAnswer(textAnswers[q.id] ?? '');
      const valid = [q.answer, ...(q.acceptedAnswers ?? [])].map(normalizeAnswer);
      return userVal.length > 0 && valid.includes(userVal);
    }).length;

    const reorderCorrect = exam.reorder.filter((q) => {
      const pickedIdxs = reorderSelection[q.id] ?? [];
      const built = normalizeAnswer(pickedIdxs.map((i) => q.shuffledWords[i]).join(''));
      return built.length > 0 && built === normalizeAnswer(q.correctOrder);
    }).length;

    const writingObjectiveTotal = exam.pinyinInputs.length + exam.fillHanzi.length + exam.reorder.length;
    const writingObjectiveCorrect = pinyinCorrect + fillCorrect + reorderCorrect;

    return {
      listening: { correct: listeningCorrect, total: exam.listening.length },
      reading: { correct: readingCorrect, total: exam.reading.length },
      writingObjective: { correct: writingObjectiveCorrect, total: writingObjectiveTotal },
    };
  }, [exam, mcqAnswers, textAnswers, reorderSelection]);

  const toggleExplanation = (id: string) => {
    setOpenExplanations((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleSample = (id: string) => {
    setOpenSamples((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handlePlayAudio = (qId: string, text: string, rate: number) => {
    speakChinese(text, { rate });
    setPlayCounts((prev) => ({ ...prev, [qId]: (prev[qId] ?? 0) + 1 }));
  };

  const handleSubmitSection = (section: ExamSectionKey) => {
    setSubmittedSections((prev) => {
      const next = { ...prev, [section]: true };

      // Record seen question IDs for this submitted section
      const idsToMark: string[] = [];
      if (section === 'listening') idsToMark.push(...exam.listening.map((q) => q.id));
      if (section === 'reading') idsToMark.push(...exam.reading.map((q) => q.id));
      if (section === 'writing') {
        idsToMark.push(
          ...exam.pinyinInputs.map((q) => q.id),
          ...exam.fillHanzi.map((q) => q.id),
          ...exam.reorder.map((q) => q.id),
        );
        // Zero-cost auto-grading for every essay task
        const nextGrades: Record<string, EssayGradeResult> = {};
        exam.essays.forEach((task) => {
          nextGrades[task.id] = gradeEssayZeroCost(essayTexts[task.id] ?? '', task, vocabWords);
        });
        setEssayGrades(nextGrades);
      }

      if (idsToMark.length > 0 && onMarkSeenQuizIds) {
        onMarkSeenQuizIds(idsToMark);
      }

      // If all sections of this level are now submitted, update best objective quiz score
      const allDone = availableSections.every((sec) => next[sec]);
      if (allDone) {
        const totalObj =
          sectionScores.listening.total + sectionScores.reading.total + sectionScores.writingObjective.total;
        const correctObj =
          sectionScores.listening.correct + sectionScores.reading.correct + sectionScores.writingObjective.correct;
        if (totalObj > 0) {
          onFinishQuiz(correctObj, totalObj);
        }
      }

      return next;
    });
  };

  const handleReloadExam = () => {
    const currentDrawnIds = [
      ...exam.listening.map((q) => q.id),
      ...exam.reading.map((q) => q.id),
      ...exam.pinyinInputs.map((q) => q.id),
      ...exam.fillHanzi.map((q) => q.id),
      ...exam.reorder.map((q) => q.id),
    ];
    const combinedSeen = Array.from(new Set([...seenQuizIds, ...currentDrawnIds]));
    onMarkSeenQuizIds?.(currentDrawnIds);

    const nextExam = buildExamDraw(lesson, combinedSeen, exam.drawNumber + 1);
    setExam(nextExam);
    setMcqAnswers({});
    setTextAnswers({});
    setReorderSelection({});
    setEssayTexts({});
    setPlayCounts({});
    setEssayGrades({});
    setOpenExplanations({});
    setOpenSamples({});
    setSubmittedSections({ listening: false, reading: false, writing: false });
  };

  const handleResetSection = (section: ExamSectionKey) => {
    setSubmittedSections((prev) => ({ ...prev, [section]: false }));
    if (section === 'listening') {
      const nextAns = { ...mcqAnswers };
      exam.listening.forEach((q) => delete nextAns[q.id]);
      setMcqAnswers(nextAns);
    } else if (section === 'reading') {
      const nextAns = { ...mcqAnswers };
      exam.reading.forEach((q) => delete nextAns[q.id]);
      setMcqAnswers(nextAns);
    } else {
      setReorderSelection({});
      setTextAnswers({});
      setEssayGrades({});
    }
  };

  const handleToggleReorderToken = (qId: string, tokenIndex: number) => {
    if (submittedSections.writing) return;
    setReorderSelection((prev) => {
      const current = prev[qId] ?? [];
      if (current.includes(tokenIndex)) {
        return { ...prev, [qId]: current.filter((i) => i !== tokenIndex) };
      }
      return { ...prev, [qId]: [...current, tokenIndex] };
    });
  };

  const renderExplanationToggle = (id: string, explanationVi: string, extraText?: string) => {
    const isOpen = Boolean(openExplanations[id]);
    return (
      <div className="mt-3 border-t border-slate-100 pt-2.5">
        <button
          type="button"
          onClick={() => toggleExplanation(id)}
          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-red-700"
        >
          {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          <span>{isOpen ? 'Ẩn giải thích' : 'Xem giải thích'}</span>
        </button>
        {isOpen && (
          <div className="mt-2 rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-700 sm:text-sm">
            {extraText && (
              <p className="mb-1.5 font-hanzi-sans text-slate-900">
                <strong>Nội dung gốc:</strong> {extraText}
              </p>
            )}
            <p>{explanationVi}</p>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Exam Header & Reload Button */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Đề kiểm tra {rule.title} · Đề #{exam.drawNumber}
          </h3>
          <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
            {showPinyin ? 'Hiển thị Pinyin (chuẩn HSK 1–2)' : 'Ẩn Pinyin (chuẩn HSK 3–6)'} · Ngân hàng {totalBankCount}{' '}
            câu
            {bestScore !== undefined && ` · Kỷ lục khách quan: ${bestScore}/${bestTotal ?? ''}`}
          </p>
        </div>

        <button
          type="button"
          onClick={handleReloadExam}
          className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-900 transition-colors hover:bg-slate-50 whitespace-nowrap sm:text-sm"
        >
          <RefreshCw className="h-4 w-4 text-red-700" />
          <span>Làm đề mới (Reload)</span>
        </button>
      </div>

      {/* Section-by-Section Switcher with Independent Scores */}
      <div className="grid gap-2.5 sm:grid-cols-3">
        {availableSections.map((sec) => {
          const isActive = activeSection === sec;
          const isSubmitted = submittedSections[sec];
          let statusText = 'Chưa nộp';
          if (isSubmitted) {
            if (sec === 'listening') {
              statusText = `${sectionScores.listening.correct}/${sectionScores.listening.total} đúng`;
            } else if (sec === 'reading') {
              statusText = `${sectionScores.reading.correct}/${sectionScores.reading.total} đúng`;
            } else {
              const objStr =
                sectionScores.writingObjective.total > 0
                  ? `${sectionScores.writingObjective.correct}/${sectionScores.writingObjective.total} câu`
                  : '';
              const essayAvg =
                exam.essays.length > 0
                  ? `${Math.round(
                      exam.essays.reduce((s, e) => s + (essayGrades[e.id]?.totalScore ?? 0), 0) / exam.essays.length,
                    )}/100đ`
                  : '';
              statusText = [objStr, essayAvg].filter(Boolean).join(' · ') || 'Đã chấm';
            }
          }

          return (
            <button
              key={sec}
              type="button"
              onClick={() => setActiveSection(sec)}
              className={`flex cursor-pointer items-center justify-between rounded-lg border px-4 py-3 text-left transition-colors ${
                isActive
                  ? 'border-red-700 bg-red-50/50 text-slate-900'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span className="text-sm font-semibold">{SECTION_LABELS[sec]}</span>
              <span
                className={`font-mono text-xs tabular-nums ${
                  isSubmitted ? 'font-semibold text-emerald-700' : 'text-slate-500'
                }`}
              >
                {statusText}
              </span>
            </button>
          );
        })}
      </div>

      {/* SECTION 1: LISTENING */}
      {activeSection === 'listening' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600">
              {exam.listening.length > 0
                ? `Gồm ${exam.listening.length} câu nghe hiểu (bốc ngẫu nhiên từ ngân hàng ${lesson.examBank?.listening.length ?? 0} câu).`
                : 'Chưa có ngân hàng câu nghe cho bài học này.'}
            </p>
            {exam.listening.length > 0 && (
              <div className="flex items-center gap-2">
                {submittedSections.listening ? (
                  <button
                    type="button"
                    onClick={() => handleResetSection('listening')}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Làm lại phần Nghe</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSubmitSection('listening')}
                    className="cursor-pointer rounded-md bg-red-700 px-4 py-2 text-xs font-medium text-white hover:bg-red-800 sm:text-sm"
                  >
                    Nộp phần Nghe
                  </button>
                )}
              </div>
            )}
          </div>

          {submittedSections.listening && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-5 py-4 text-sm text-emerald-900 tabular-nums">
              Điểm phần Nghe:{' '}
              <strong className="font-mono text-base">
                {sectionScores.listening.correct} / {sectionScores.listening.total}
              </strong>{' '}
              câu đúng (
              {exam.listening.length > 0
                ? Math.round((sectionScores.listening.correct / sectionScores.listening.total) * 100)
                : 0}
              %)
            </div>
          )}

          {exam.listening.map((q, idx) => {
            const picked = mcqAnswers[q.id];
            const isSubmitted = submittedSections.listening;
            const isCorrect = picked === q.mappedAnswerIndex;
            return (
              <article key={q.id} className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-hanzi-sans text-xs text-slate-500">
                      第 {idx + 1} 题 · {q.category}
                    </p>
                    <div className="mt-1.5">
                      {showPinyin && q.questionPinyin && (
                        <p className="mb-0.5 font-mono text-xs text-red-700">{q.questionPinyin}</p>
                      )}
                      <h4 className="font-hanzi-sans text-base font-semibold leading-relaxed text-slate-900">
                        {q.question}
                      </h4>
                    </div>
                  </div>
                  {isSubmitted && (
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold ${
                        isCorrect ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {isCorrect ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                      {isCorrect ? 'Đúng' : 'Sai'}
                    </span>
                  )}
                </div>

                {q.audioZh && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 p-3">
                    <Headphones className="h-4 w-4 text-red-700 shrink-0" />
                    <button
                      type="button"
                      onClick={() => handlePlayAudio(q.id, q.audioZh!, 0.92)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>Nghe chuẩn</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePlayAudio(q.id, q.audioZh!, 0.7)}
                      className="cursor-pointer rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      Nghe chậm (0.7x)
                    </button>
                    <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                      Đã phát: {playCounts[q.id] ?? 0} lần
                    </span>
                  </div>
                )}

                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {q.shuffledOptions.map((opt, oIdx) => {
                    const isSelected = picked === oIdx;
                    const isAns = oIdx === q.mappedAnswerIndex;
                    let cls = 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50';
                    if (isSubmitted) {
                      if (isAns) cls = 'border-emerald-400 bg-emerald-50 font-medium text-emerald-900';
                      else if (isSelected) cls = 'border-red-400 bg-red-50 text-red-900';
                      else cls = 'border-slate-100 bg-slate-50 text-slate-500';
                    } else if (isSelected) {
                      cls = 'border-red-700 bg-red-50/70 font-medium text-slate-900';
                    }
                    return (
                      <button
                        key={oIdx}
                        type="button"
                        disabled={isSubmitted}
                        onClick={() => setMcqAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                        className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-left text-sm transition-colors ${cls}`}
                      >
                        <span className="font-mono text-xs font-semibold text-slate-500">
                          {String.fromCharCode(65 + oIdx)}.
                        </span>
                        <span className="flex flex-col items-start">
                          {showPinyin && opt.pinyin && (
                            <span className="font-mono text-[11px] leading-tight text-red-700">{opt.pinyin}</span>
                          )}
                          <span className="font-hanzi-sans">{opt.text}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                {isSubmitted && renderExplanationToggle(q.id, q.explanationVi, q.audioZh)}
              </article>
            );
          })}
        </section>
      )}

      {/* SECTION 2: READING */}
      {activeSection === 'reading' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600">
              Gồm {exam.reading.length} câu đọc hiểu & từ vựng (đã xáo trộn thứ tự đáp án).
            </p>
            <div className="flex items-center gap-2">
              {submittedSections.reading ? (
                <button
                  type="button"
                  onClick={() => handleResetSection('reading')}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Làm lại phần Đọc</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSubmitSection('reading')}
                  className="cursor-pointer rounded-md bg-red-700 px-4 py-2 text-xs font-medium text-white hover:bg-red-800 sm:text-sm"
                >
                  Nộp phần Đọc
                </button>
              )}
            </div>
          </div>

          {submittedSections.reading && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-5 py-4 text-sm text-emerald-900 tabular-nums">
              Điểm phần Đọc:{' '}
              <strong className="font-mono text-base">
                {sectionScores.reading.correct} / {sectionScores.reading.total}
              </strong>{' '}
              câu đúng (
              {exam.reading.length > 0
                ? Math.round((sectionScores.reading.correct / sectionScores.reading.total) * 100)
                : 0}
              %)
            </div>
          )}

          {exam.reading.map((q, idx) => {
            const picked = mcqAnswers[q.id];
            const isSubmitted = submittedSections.reading;
            const isCorrect = picked === q.mappedAnswerIndex;
            return (
              <article key={q.id} className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-hanzi-sans text-xs text-slate-500">
                      第 {idx + 1} 题 · {q.category}
                    </p>
                    {q.passageZh && (
                      <p className="mt-2 rounded-lg bg-slate-50 p-3.5 font-hanzi-sans text-sm leading-relaxed text-slate-900">
                        {q.passageZh}
                      </p>
                    )}
                    <div className="mt-2">
                      {showPinyin && q.questionPinyin && (
                        <p className="mb-0.5 font-mono text-xs text-red-700">{q.questionPinyin}</p>
                      )}
                      <h4 className="font-hanzi-sans text-base font-semibold leading-relaxed text-slate-900">
                        {q.question}
                      </h4>
                    </div>
                  </div>
                  {isSubmitted && (
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold ${
                        isCorrect ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {isCorrect ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                      {isCorrect ? 'Đúng' : 'Sai'}
                    </span>
                  )}
                </div>

                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {q.shuffledOptions.map((opt, oIdx) => {
                    const isSelected = picked === oIdx;
                    const isAns = oIdx === q.mappedAnswerIndex;
                    let cls = 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50';
                    if (isSubmitted) {
                      if (isAns) cls = 'border-emerald-400 bg-emerald-50 font-medium text-emerald-900';
                      else if (isSelected) cls = 'border-red-400 bg-red-50 text-red-900';
                      else cls = 'border-slate-100 bg-slate-50 text-slate-500';
                    } else if (isSelected) {
                      cls = 'border-red-700 bg-red-50/70 font-medium text-slate-900';
                    }
                    return (
                      <button
                        key={oIdx}
                        type="button"
                        disabled={isSubmitted}
                        onClick={() => setMcqAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                        className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-left text-sm transition-colors ${cls}`}
                      >
                        <span className="font-mono text-xs font-semibold text-slate-500">
                          {String.fromCharCode(65 + oIdx)}.
                        </span>
                        <span className="flex flex-col items-start">
                          {showPinyin && opt.pinyin && (
                            <span className="font-mono text-[11px] leading-tight text-red-700">{opt.pinyin}</span>
                          )}
                          <span className="font-hanzi-sans">{opt.text}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                {isSubmitted && renderExplanationToggle(q.id, q.explanationVi)}
              </article>
            );
          })}
        </section>
      )}

      {/* SECTION 3: WRITING (HSK 2–6) */}
      {activeSection === 'writing' && (
        <section className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600">{rule.writingSummaryVi}</p>
            <div className="flex items-center gap-2">
              {submittedSections.writing ? (
                <button
                  type="button"
                  onClick={() => handleResetSection('writing')}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Chỉnh sửa & nộp lại</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSubmitSection('writing')}
                  className="cursor-pointer rounded-md bg-red-700 px-4 py-2 text-xs font-medium text-white hover:bg-red-800 sm:text-sm"
                >
                  Nộp phần Viết & Chấm tự động
                </button>
              )}
            </div>
          </div>

          {submittedSections.writing && sectionScores.writingObjective.total > 0 && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-5 py-4 text-sm text-emerald-900 tabular-nums">
              Phần Viết khách quan:{' '}
              <strong className="font-mono text-base">
                {sectionScores.writingObjective.correct} / {sectionScores.writingObjective.total}
              </strong>{' '}
              câu đúng · Bài viết tự luận được chấm tự động bên dưới.
            </div>
          )}

          {/* HSK 2: Pinyin -> Hanzi input */}
          {exam.pinyinInputs.map((item, idx) => {
            const isSubmitted = submittedSections.writing;
            const userVal = textAnswers[item.id] ?? '';
            const isCorrect =
              isSubmitted &&
              [item.answer, ...(item.acceptedAnswers ?? [])].map(normalizeAnswer).includes(normalizeAnswer(userVal));
            return (
              <article key={item.id} className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-xs text-slate-500">Nhìn Pinyin viết chữ Hán · Câu {idx + 1}</p>
                <div className="mt-2 flex flex-wrap items-baseline gap-3">
                  <span className="font-mono text-lg font-semibold text-red-700">{item.pinyin}</span>
                  <span className="text-sm text-slate-600">({item.meaningVi})</span>
                </div>
                <input
                  type="text"
                  disabled={isSubmitted}
                  value={userVal}
                  onChange={(e) => setTextAnswers((p) => ({ ...p, [item.id]: e.target.value }))}
                  placeholder="Nhập chữ Hán tương ứng..."
                  className="mt-3 w-full max-w-xs rounded-md border border-slate-300 px-3 py-2 font-hanzi-sans text-base text-slate-900 focus:border-red-700 focus:outline-none disabled:bg-slate-50"
                />
                {isSubmitted && (
                  <>
                    <p className={`mt-2 text-xs font-semibold ${isCorrect ? 'text-emerald-700' : 'text-red-700'}`}>
                      {isCorrect ? 'Chính xác!' : `Đáp án chuẩn: ${item.answer}`}
                    </p>
                    {renderExplanationToggle(item.id, item.explanationVi)}
                  </>
                )}
              </article>
            );
          })}

          {/* HSK 3: Fill missing Hanzi */}
          {exam.fillHanzi.map((item, idx) => {
            const isSubmitted = submittedSections.writing;
            const userVal = textAnswers[item.id] ?? '';
            const isCorrect =
              isSubmitted &&
              [item.answer, ...(item.acceptedAnswers ?? [])].map(normalizeAnswer).includes(normalizeAnswer(userVal));
            return (
              <article key={item.id} className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-xs text-slate-500">Điền chữ Hán vào câu · Câu {idx + 1}</p>
                <p className="mt-2 font-hanzi-sans text-lg text-slate-900">{item.sentenceWithBlank}</p>
                <p className="mt-1 text-xs text-slate-500">Gợi ý nghĩa: {item.hintMeaningVi}</p>
                <input
                  type="text"
                  disabled={isSubmitted}
                  value={userVal}
                  onChange={(e) => setTextAnswers((p) => ({ ...p, [item.id]: e.target.value }))}
                  placeholder="Nhập chữ Hán cần điền..."
                  className="mt-3 w-full max-w-xs rounded-md border border-slate-300 px-3 py-2 font-hanzi-sans text-base text-slate-900 focus:border-red-700 focus:outline-none disabled:bg-slate-50"
                />
                {isSubmitted && (
                  <>
                    <p className={`mt-2 text-xs font-semibold ${isCorrect ? 'text-emerald-700' : 'text-red-700'}`}>
                      {isCorrect ? 'Chính xác!' : `Đáp án chuẩn: ${item.answer}`}
                    </p>
                    {renderExplanationToggle(item.id, item.explanationVi)}
                  </>
                )}
              </article>
            );
          })}

          {/* HSK 4–5: Reorder Words into Sentence */}
          {exam.reorder.length > 0 && (
            <div className="space-y-4">
              <h4 className="font-hanzi-sans text-sm font-semibold text-slate-900">
                一、完成句子（{exam.reorder.length} 题）
              </h4>
              {exam.reorder.map((item, idx) => {
                const isSubmitted = submittedSections.writing;
                const picked = reorderSelection[item.id] ?? [];
                const builtSentence = picked.map((i) => item.shuffledWords[i]).join('');
                const isCorrect = isSubmitted && normalizeAnswer(builtSentence) === normalizeAnswer(item.correctOrder);

                return (
                  <article key={item.id} className="rounded-xl border border-slate-200 bg-white p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-hanzi-sans text-xs text-slate-500">
                        第 {idx + 1} 题 · {item.hintZh ?? '请将下列词语连成通顺的句子。'}
                      </p>
                      {!isSubmitted && picked.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setReorderSelection((p) => ({ ...p, [item.id]: [] }))}
                          className="cursor-pointer text-xs font-medium text-slate-500 hover:text-red-700"
                        >
                          Xếp lại
                        </button>
                      )}
                      {isSubmitted && (
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${
                            isCorrect ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {isCorrect ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                          {isCorrect ? 'Đúng' : 'Chưa đúng'}
                        </span>
                      )}
                    </div>

                    {/* Assembled output bar */}
                    <div className="mt-3 min-h-[48px] rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3.5 py-2.5 font-hanzi-sans text-base text-slate-900">
                      {builtSentence ? (
                        builtSentence
                      ) : (
                        <span className="font-sans text-xs text-slate-400">
                          Bấm lần lượt vào các cụm từ bên dưới để ghép thành câu...
                        </span>
                      )}
                    </div>

                    {/* Word tiles */}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {item.shuffledWords.map((word, tIdx) => {
                        const used = picked.includes(tIdx);
                        return (
                          <button
                            key={`${item.id}-${tIdx}`}
                            type="button"
                            disabled={isSubmitted}
                            onClick={() => handleToggleReorderToken(item.id, tIdx)}
                            className={`cursor-pointer rounded-md border px-3 py-1.5 font-hanzi-sans text-sm font-medium transition-colors ${
                              used
                                ? 'border-slate-200 bg-slate-100 text-slate-400 line-through'
                                : 'border-slate-300 bg-white text-slate-900 hover:border-red-700 hover:bg-red-50/50'
                            }`}
                          >
                            {word}
                          </button>
                        );
                      })}
                    </div>

                    {isSubmitted && (
                      <>
                        {!isCorrect && (
                          <p className="mt-3 font-hanzi-sans text-sm font-medium text-emerald-800">
                            Đáp án đúng: {item.correctOrder}
                          </p>
                        )}
                        {renderExplanationToggle(item.id, item.explanationVi)}
                      </>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {/* HSK 4–6: Automatic 0-Cost Essay Grading Prompts */}
          {exam.essays.length > 0 && (
            <div className="space-y-5">
              <h4 className="font-hanzi-sans text-sm font-semibold text-slate-900">
                {exam.reorder.length > 0 ? '二、写作表达' : '写作表达'}
              </h4>

              {exam.essays.map((task) => {
                const value = essayTexts[task.id] ?? '';
                const currentCount = countChineseChars(value);
                const grade = essayGrades[task.id];
                const sampleOpen = Boolean(openSamples[task.id]);

                return (
                  <article key={task.id} className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h5 className="font-hanzi-sans text-base font-semibold text-slate-900">
                        {task.titleZh ?? task.titleVi}
                      </h5>
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {task.minChars}–{task.maxChars} 字
                      </span>
                    </div>

                    <p className="mt-2 font-hanzi-sans text-sm leading-relaxed text-slate-800">
                      {task.promptZh ?? task.promptVi}
                    </p>

                    {task.imageUrl && (
                      <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                        <img
                          src={task.imageUrl}
                          alt={task.imageAlt ?? task.titleVi}
                          referrerPolicy="no-referrer"
                          className="h-52 w-full object-cover sm:h-64"
                        />
                      </div>
                    )}

                    {/* Optional HSK 6 long reading passage for summary */}
                    {task.sourceTextZh && (
                      <div className="mt-4 max-h-64 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-4 font-hanzi-sans text-sm leading-[1.9] text-slate-800">
                        {task.sourceTextZh}
                      </div>
                    )}

                    <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                      <span className="font-hanzi-sans font-medium text-slate-800">参考词语：</span>
                      <span className="font-hanzi-sans text-slate-900">{task.suggestedWords.join('、')}</span>
                    </div>

                    <div className="mt-3">
                      <textarea
                        rows={task.targetChars >= 200 ? 7 : 5}
                        value={value}
                        onChange={(e) => setEssayTexts((p) => ({ ...p, [task.id]: e.target.value }))}
                        placeholder={`Nhập bài viết tiếng Trung của bạn tại đây (khoảng ${task.targetChars} chữ Hán)...`}
                        className="w-full rounded-lg border border-slate-300 bg-white p-3.5 font-hanzi-sans text-base leading-relaxed text-slate-900 placeholder:font-sans placeholder:text-sm placeholder:text-slate-400 focus:border-red-700 focus:outline-none"
                      />
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span
                          className={`font-mono tabular-nums ${
                            currentCount >= task.minChars && currentCount <= task.maxChars
                              ? 'font-semibold text-emerald-700'
                              : 'text-slate-600'
                          }`}
                        >
                          Số chữ Hán hiện tại: {currentCount} / {task.targetChars}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const nextGrade = gradeEssayZeroCost(value, task, vocabWords);
                            setEssayGrades((prev) => ({ ...prev, [task.id]: nextGrade }));
                            setSubmittedSections((prev) => ({ ...prev, writing: true }));
                          }}
                          className="cursor-pointer rounded-md bg-slate-900 px-3.5 py-1.5 font-medium text-white hover:bg-slate-800"
                        >
                          Chấm nhanh đề này
                        </button>
                      </div>
                    </div>

                    {/* Zero-cost Grading Breakdown */}
                    {grade && (
                      <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                          <div>
                            <p className="text-xs font-medium text-slate-500">Kết quả chấm tự động 0 đồng</p>
                            <p className="mt-0.5 text-sm font-semibold text-slate-900">
                              {grade.totalScore >= 80
                                ? 'Bài viết rất tốt!'
                                : grade.totalScore >= 55
                                  ? 'Đạt yêu cầu — có thể mở rộng thêm từ vựng.'
                                  : 'Cần bổ sung độ dài và từ vựng trọng tâm.'}
                            </p>
                          </div>
                          <span className="font-mono text-3xl font-semibold text-red-700 tabular-nums">
                            {grade.totalScore}
                            <span className="text-sm font-normal text-slate-500">/100</span>
                          </span>
                        </div>

                        <div className="mt-3 grid grid-cols-3 gap-3 text-center text-xs tabular-nums">
                          <div className="rounded-lg bg-white p-2.5 border border-slate-200">
                            <p className="text-slate-500">Độ dài ({grade.charCount} chữ)</p>
                            <p className="mt-1 font-mono text-base font-semibold text-slate-900">
                              {grade.lengthScore}/50
                            </p>
                          </div>
                          <div className="rounded-lg bg-white p-2.5 border border-slate-200">
                            <p className="text-slate-500">Từ vựng HSK bài</p>
                            <p className="mt-1 font-mono text-base font-semibold text-slate-900">
                              {grade.vocabScore}/40
                            </p>
                          </div>
                          <div className="rounded-lg bg-white p-2.5 border border-slate-200">
                            <p className="text-slate-500">Cấu trúc & dấu câu</p>
                            <p className="mt-1 font-mono text-base font-semibold text-slate-900">
                              {grade.structureScore}/10
                            </p>
                          </div>
                        </div>

                        <div className="mt-4 space-y-2 text-xs text-slate-700 sm:text-sm">
                          <p>
                            <strong className="text-emerald-800">Từ vựng của bài đã dùng đúng ({grade.matchedLessonWords.length}):</strong>{' '}
                            <span className="font-hanzi-sans text-slate-900">
                              {grade.matchedLessonWords.length > 0 ? grade.matchedLessonWords.join('、') : 'Chưa phát hiện'}
                            </span>
                          </p>
                          {grade.missingSuggestedWords.length > 0 && (
                            <p>
                              <strong className="text-slate-800">Gợi ý bổ sung:</strong>{' '}
                              <span className="font-hanzi-sans text-slate-600">
                                {grade.missingSuggestedWords.join('、')}
                              </span>
                            </p>
                          )}
                          <ul className="list-disc space-y-1 pl-5 text-slate-700">
                            {grade.feedbackVi.map((fb, i) => (
                              <li key={i}>{fb}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}

                    {/* Collapsible Reference Sample Essay & Outline */}
                    <div className="mt-4 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => toggleSample(task.id)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-900 hover:bg-slate-50"
                      >
                        {sampleOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                        <span>
                          {sampleOpen
                            ? 'Ẩn bài mẫu tham khảo & Phân tích dàn ý'
                            : 'Xem bài mẫu tham khảo & Phân tích dàn ý'}
                        </span>
                      </button>

                      {sampleOpen && (
                        <div className="mt-4 space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
                          <div>
                            <h6 className="text-xs font-semibold text-slate-900">Phân tích dàn ý gợi ý</h6>
                            <div className="mt-2 space-y-2">
                              {task.outline.map((part, i) => (
                                <div key={i} className="rounded-lg bg-white p-3 text-xs border border-slate-200">
                                  <p className="font-semibold text-red-800">{part.section}</p>
                                  <p className="mt-0.5 leading-relaxed text-slate-700">{part.guidanceVi}</p>
                                </div>
                              ))}
                            </div>
                          </div>

                          <div>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h6 className="text-xs font-semibold text-slate-900">
                                Bài mẫu tham khảo ({countChineseChars(task.sampleEssayZh)} chữ Hán)
                              </h6>
                              <button
                                type="button"
                                onClick={() => speakChinese(task.sampleEssayZh, { rate: 0.9 })}
                                className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                              >
                                <Volume2 className="h-3.5 w-3.5" />
                                <span>Nghe bài mẫu</span>
                              </button>
                            </div>
                            <p className="mt-2 rounded-lg bg-white p-4 font-hanzi-sans text-base leading-[1.9] text-slate-900 border border-slate-200">
                              {task.sampleEssayZh}
                            </p>
                            <p className="mt-2.5 text-xs leading-relaxed text-slate-700 sm:text-sm">
                              <strong className="text-slate-900">Bản dịch:</strong> {task.sampleEssayVi}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Fallback note for levels without writing tasks populated yet */}
          {exam.pinyinInputs.length === 0 &&
            exam.fillHanzi.length === 0 &&
            exam.reorder.length === 0 &&
            exam.essays.length === 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
                Bài viết cho cấp độ này sẽ tự động kích hoạt ngay khi tệp dữ liệu bổ sung ngân hàng viết.
              </div>
            )}
        </section>
      )}
    </div>
  );
}
