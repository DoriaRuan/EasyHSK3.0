/**
 * Dữ liệu HSK 2 (chuẩn HSK 3.0) — Sẵn sàng cập nhật (Lazy Load).
 * Mỗi từ vựng hỗ trợ song ngữ: { id, word, pinyin, pos, meaningVi, meaningEn, collocationZh, collocationVi, exampleZh, examplePinyin, exampleVi }
 */
export const LEVEL_INFO = {
  level: 2,
  title: 'HSK 2',
  subtitle: 'Sơ cấp giao tiếp · Chuẩn HSK 3.0',
  vocabPerLesson: 15,
  description: 'Mở rộng vốn từ mua sắm, thời tiết, phương tiện di chuyển và hỏi đáp công việc đơn giản.',
};

export const LESSONS = [];

if (typeof window !== 'undefined') {
  window.__HSK_DATA__ = window.__HSK_DATA__ || {};
  window.__HSK_DATA__[2] = { LEVEL_INFO, LESSONS };
}

export default LESSONS;
