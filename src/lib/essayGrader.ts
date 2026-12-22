import type { EssayPromptTask } from '../types/hsk';

export interface EssayGradeResult {
  charCount: number;
  lengthScore: number;
  vocabScore: number;
  structureScore: number;
  totalScore: number;
  matchedLessonWords: string[];
  matchedSuggestedWords: string[];
  missingSuggestedWords: string[];
  connectorsFound: string[];
  feedbackVi: string[];
}

const DISCOURSE_CONNECTORS = [
  '首先',
  '其次',
  '最后',
  '因此',
  '所以',
  '因为',
  '虽然',
  '但是',
  '然而',
  '不仅',
  '而且',
  '此外',
  '同时',
  '总之',
  '我认为',
  '在我看来',
  '一方面',
  '另一方面',
  '只有',
  '才能',
  '为了',
  '通过',
  '于是',
  '最终',
  '尽管',
];

export function countChineseChars(text: string): number {
  const matches = text.match(/[\u4e00-\u9fa5]/g);
  return matches ? matches.length : 0;
}

/**
 * Chấm điểm tự động 0 đồng cho bài viết tự luận HSK 4–6 dựa trên:
 * - Số lượng chữ Hán thực tế (tối đa 50 điểm)
 * - Mật độ từ vựng mục tiêu của bài & từ gợi ý của đề (tối đa 40 điểm)
 * - Dấu câu chuẩn & từ nối mạch lạc (tối đa 10 điểm)
 */
export function gradeEssayZeroCost(
  text: string,
  task: EssayPromptTask,
  lessonVocabWords: string[],
): EssayGradeResult {
  const cleanText = text.trim();
  const charCount = countChineseChars(cleanText);

  // 1) Length Score (max 50)
  let lengthScore = 0;
  if (charCount === 0) {
    lengthScore = 0;
  } else if (charCount >= task.minChars && charCount <= task.maxChars) {
    lengthScore = 50;
  } else if (charCount < task.minChars) {
    const ratio = charCount / task.minChars;
    lengthScore = Math.round(Math.min(49, ratio * 50));
  } else {
    // Slightly above max is only mildly penalized
    const excess = charCount - task.maxChars;
    const penalty = Math.min(18, Math.round((excess / Math.max(40, task.targetChars)) * 25));
    lengthScore = Math.max(32, 50 - penalty);
  }

  // 2) Vocab Coverage Score (max 40)
  const matchedLessonWords = Array.from(
    new Set(lessonVocabWords.filter((w) => w.length > 0 && cleanText.includes(w))),
  );
  const matchedSuggestedWords = task.suggestedWords.filter((w) => cleanText.includes(w));
  const missingSuggestedWords = task.suggestedWords.filter((w) => !cleanText.includes(w));

  const targetVocabGoal = Math.max(4, Math.min(8, Math.round(task.targetChars / 22)));
  const lessonRatio = Math.min(1, matchedLessonWords.length / targetVocabGoal);
  const suggestedRatio =
    task.suggestedWords.length > 0 ? Math.min(1, matchedSuggestedWords.length / Math.min(4, task.suggestedWords.length)) : 1;
  const vocabScore = charCount === 0 ? 0 : Math.round(lessonRatio * 26 + suggestedRatio * 14);

  // 3) Structure & Punctuation Score (max 10)
  const hasEndPunct = /[。！？]/.test(cleanText);
  const hasComma = /[，、；]/.test(cleanText);
  const sentenceCount = (cleanText.match(/[。！？]/g) ?? []).length;
  const connectorsFound = DISCOURSE_CONNECTORS.filter((c) => cleanText.includes(c));

  let structureScore = 0;
  if (charCount > 0) {
    if (hasEndPunct) structureScore += 3;
    if (hasComma) structureScore += 2;
    if (sentenceCount >= 2 || charCount >= 70) structureScore += 2;
    structureScore += Math.min(3, connectorsFound.length);
  }

  const totalScore = Math.max(0, Math.min(100, lengthScore + vocabScore + structureScore));

  // Build concise Vietnamese feedback
  const feedbackVi: string[] = [];
  if (charCount === 0) {
    feedbackVi.push('Bạn chưa nhập nội dung chữ Hán nào. Hãy thử viết theo gợi ý dàn ý bên dưới.');
  } else if (charCount < task.minChars) {
    feedbackVi.push(
      `Bài viết hiện có ${charCount} chữ Hán, còn thiếu khoảng ${task.minChars - charCount} chữ để đạt ngưỡng tối thiểu (${task.minChars}–${task.maxChars} chữ).`,
    );
  } else if (charCount <= task.maxChars) {
    feedbackVi.push(`Độ dài lý tưởng (${charCount} chữ Hán, nằm trong khoảng chuẩn ${task.minChars}–${task.maxChars} chữ).`);
  } else {
    feedbackVi.push(
      `Bài viết hơi dài (${charCount} chữ Hán so với khung ${task.minChars}–${task.maxChars} chữ), hãy cô đọng lại các ý chính.`,
    );
  }

  if (matchedLessonWords.length >= targetVocabGoal) {
    feedbackVi.push(`Vận dụng rất tốt ${matchedLessonWords.length} từ vựng HSK của bài học.`);
  } else if (matchedLessonWords.length > 0) {
    feedbackVi.push(
      `Đã dùng ${matchedLessonWords.length} từ vựng mục tiêu của bài. Thử bổ sung thêm để nâng điểm mật độ từ vựng (mục tiêu ≥ ${targetVocabGoal} từ).`,
    );
  } else if (charCount > 0) {
    feedbackVi.push('Chưa thấy từ vựng trọng tâm của bài. Hãy lồng ghép tự nhiên các từ gợi ý để đạt điểm cao hơn.');
  }

  if (charCount > 0) {
    if (!hasEndPunct) {
      feedbackVi.push('Nên sử dụng dấu câu tiếng Trung chuẩn (， 。 ！ ？) để ngắt ý rõ ràng.');
    } else if (connectorsFound.length === 0 && task.targetChars >= 100) {
      feedbackVi.push('Gợi ý thêm từ nối (首先, 其次, 因此, 但是, 最终...) để đoạn văn mạch lạc hơn.');
    } else if (connectorsFound.length > 0) {
      feedbackVi.push(`Đã dùng liên từ mạch lạc: ${connectorsFound.slice(0, 5).join('、')}.`);
    }
  }

  return {
    charCount,
    lengthScore,
    vocabScore,
    structureScore,
    totalScore,
    matchedLessonWords,
    matchedSuggestedWords,
    missingSuggestedWords,
    connectorsFound,
    feedbackVi,
  };
}
