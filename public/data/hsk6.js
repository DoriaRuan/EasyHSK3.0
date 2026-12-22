/**
 * Dữ liệu HSK 6 (chuẩn HSK 3.0) — Sẵn sàng cập nhật (Lazy Load).
 * Mỗi từ vựng hỗ trợ song ngữ: { id, word, pinyin, pos, meaningVi, meaningEn, collocationZh, collocationVi, exampleZh, examplePinyin, exampleVi }
 */
export const LEVEL_INFO = {
  level: 6,
  title: 'HSK 6',
  subtitle: 'Cao cấp chuyên sâu · Chuẩn HSK 3.0',
  vocabPerLesson: 35,
  description: 'Đọc hiểu báo chí, diễn thuyết học thuật, thành ngữ và sắc thái biểu đạt tinh tế.',
};

export const LESSONS = [];

if (typeof window !== 'undefined') {
  window.__HSK_DATA__ = window.__HSK_DATA__ || {};
  window.__HSK_DATA__[6] = { LEVEL_INFO, LESSONS };
}

export default LESSONS;
