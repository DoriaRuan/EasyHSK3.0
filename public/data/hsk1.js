/**
 * Dữ liệu HSK 1 (chuẩn HSK 3.0) — Sẵn sàng cập nhật (Lazy Load).
 * Mỗi từ vựng hỗ trợ song ngữ: { id, word, pinyin, pos, meaningVi, meaningEn, collocationZh, collocationVi, exampleZh, examplePinyin, exampleVi }
 */
export const LEVEL_INFO = {
  level: 1,
  title: 'HSK 1',
  subtitle: 'Sơ cấp nhập môn · Chuẩn HSK 3.0',
  vocabPerLesson: 10,
  description: 'Làm quen với thanh điệu, từ vựng sinh hoạt căn bản và giao tiếp chào hỏi thường ngày.',
};

export const LESSONS = [];

if (typeof window !== 'undefined') {
  window.__HSK_DATA__ = window.__HSK_DATA__ || {};
  window.__HSK_DATA__[1] = { LEVEL_INFO, LESSONS };
}

export default LESSONS;
