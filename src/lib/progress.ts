import type { LessonProgress, ProgressMap, VocabStatus } from '../types/hsk';

const STORAGE_KEY = 'hsk3_study_progress_v1';

export function readProgress(): ProgressMap {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as ProgressMap;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeProgress(map: ProgressMap): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // localStorage may be unavailable or full
  }
}

export function getLessonProgress(map: ProgressMap, lessonId: string): LessonProgress {
  return map[lessonId] ?? { vocabStatus: {} };
}

export function updateVocabStatus(lessonId: string, wordId: string, status: VocabStatus): ProgressMap {
  const map = readProgress();
  const current = getLessonProgress(map, lessonId);
  const next: ProgressMap = {
    ...map,
    [lessonId]: {
      ...current,
      vocabStatus: {
        ...current.vocabStatus,
        [wordId]: status,
      },
    },
  };
  writeProgress(next);
  return next;
}

export function recordQuizResult(lessonId: string, score: number, total: number): ProgressMap {
  const map = readProgress();
  const current = getLessonProgress(map, lessonId);
  const isBetter = current.bestQuizScore === undefined || score > current.bestQuizScore;
  const next: ProgressMap = {
    ...map,
    [lessonId]: {
      ...current,
      bestQuizScore: isBetter ? score : current.bestQuizScore,
      bestQuizTotal: isBetter ? total : current.bestQuizTotal,
    },
  };
  writeProgress(next);
  return next;
}

export function recordMatchTime(lessonId: string, seconds: number): ProgressMap {
  const map = readProgress();
  const current = getLessonProgress(map, lessonId);
  const isBetter = current.bestMatchTimeSec === undefined || seconds < current.bestMatchTimeSec;
  const next: ProgressMap = {
    ...map,
    [lessonId]: {
      ...current,
      bestMatchTimeSec: isBetter ? seconds : current.bestMatchTimeSec,
    },
  };
  writeProgress(next);
  return next;
}

export function markSeenQuizIds(lessonId: string, questionIds: string[]): ProgressMap {
  const map = readProgress();
  const current = getLessonProgress(map, lessonId);
  const merged = Array.from(new Set([...(current.seenQuizIds ?? []), ...questionIds]));
  const next: ProgressMap = {
    ...map,
    [lessonId]: {
      ...current,
      seenQuizIds: merged,
    },
  };
  writeProgress(next);
  return next;
}

export function resetSeenQuizIds(lessonId: string): ProgressMap {
  const map = readProgress();
  const current = getLessonProgress(map, lessonId);
  const next: ProgressMap = {
    ...map,
    [lessonId]: {
      ...current,
      seenQuizIds: [],
    },
  };
  writeProgress(next);
  return next;
}

export function countMastered(progress: LessonProgress): { mastered: number; review: number } {
  const values = Object.values(progress.vocabStatus);
  return {
    mastered: values.filter((v) => v === 'mastered').length,
    review: values.filter((v) => v === 'review').length,
  };
}
