/**
 * Dữ liệu HSK 4 (chuẩn HSK 3.0) — Sẵn sàng cập nhật (Lazy Load).
 * Mỗi từ vựng hỗ trợ song ngữ: { id, word, pinyin, pos, meaningVi, meaningEn, collocationZh, collocationVi, exampleZh, examplePinyin, exampleVi }
 */
export const LEVEL_INFO = {
  level: 4,
  title: 'HSK 4',
  subtitle: 'Trung cấp ứng dụng · Chuẩn HSK 3.0',
  vocabPerLesson: 25,
  description: 'Thảo luận lưu loát chủ đề xã hội, phỏng vấn, hợp tác nhóm và văn hóa doanh nghiệp.',
};

export const LESSONS = [];

if (typeof window !== 'undefined') {
  window.__HSK_DATA__ = window.__HSK_DATA__ || {};
  window.__HSK_DATA__[4] = { LEVEL_INFO, LESSONS };
}

export default LESSONS;
