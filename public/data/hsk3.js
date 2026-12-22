/**
 * Dữ liệu HSK 3 (chuẩn HSK 3.0) — Sẵn sàng cập nhật (Lazy Load).
 * Mỗi từ vựng hỗ trợ song ngữ: { id, word, pinyin, pos, meaningVi, meaningEn, collocationZh, collocationVi, exampleZh, examplePinyin, exampleVi }
 */
export const LEVEL_INFO = {
  level: 3,
  title: 'HSK 3',
  subtitle: 'Trung cấp nền tảng · Chuẩn HSK 3.0',
  vocabPerLesson: 20,
  description: 'Diễn đạt quan điểm, kể lại trải nghiệm và xử lý tình huống đời sống, du lịch, học tập.',
};

export const LESSONS = [];

if (typeof window !== 'undefined') {
  window.__HSK_DATA__ = window.__HSK_DATA__ || {};
  window.__HSK_DATA__[3] = { LEVEL_INFO, LESSONS };
}

export default LESSONS;
