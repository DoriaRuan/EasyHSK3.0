export type ExamSectionKey = 'listening' | 'reading' | 'writing';

export interface HskLevelRule {
  level: number;
  title: string;
  label: string;
  vocabPerLesson: number;
  showPinyinInExam: boolean;
  sections: ExamSectionKey[];
  examStructureVi: string;
  writingSummaryVi?: string;
}

/**
 * Quy chuẩn phân hóa 6 cấp độ HSK 3.0.
 */
export const HSK_LEVEL_RULES: Record<number, HskLevelRule> = {
  1: {
    level: 1,
    title: 'HSK 1',
    label: 'Sơ cấp nhập môn',
    vocabPerLesson: 10,
    showPinyinInExam: true,
    sections: ['listening', 'reading'],
    examStructureVi: '2 phần: Nghe · Đọc (kèm Pinyin)',
  },
  2: {
    level: 2,
    title: 'HSK 2',
    label: 'Sơ cấp giao tiếp',
    vocabPerLesson: 15,
    showPinyinInExam: true,
    sections: ['listening', 'reading', 'writing'],
    examStructureVi: '3 phần: Nghe · Đọc · Viết cơ bản (kèm Pinyin)',
    writingSummaryVi: 'Nhìn Pinyin nhập chữ Hán chính xác.',
  },
  3: {
    level: 3,
    title: 'HSK 3',
    label: 'Trung cấp nền tảng',
    vocabPerLesson: 20,
    showPinyinInExam: false,
    sections: ['listening', 'reading', 'writing'],
    examStructureVi: '3 phần: Nghe · Đọc · Viết (ẩn Pinyin)',
    writingSummaryVi: 'Điền chữ Hán phù hợp vào câu hoàn chỉnh.',
  },
  4: {
    level: 4,
    title: 'HSK 4',
    label: 'Trung cấp ứng dụng',
    vocabPerLesson: 25,
    showPinyinInExam: false,
    sections: ['listening', 'reading', 'writing'],
    examStructureVi: '3 phần: Nghe · Đọc · Viết đoạn ~80 chữ (ẩn Pinyin)',
    writingSummaryVi: 'Sắp xếp từ thành câu và viết đoạn văn ngắn khoảng 80 chữ.',
  },
  5: {
    level: 5,
    title: 'HSK 5',
    label: 'Cao cấp ứng dụng',
    vocabPerLesson: 30,
    showPinyinInExam: false,
    sections: ['listening', 'reading', 'writing'],
    examStructureVi: '3 phần: Nghe · Đọc · Viết 100 & 200 chữ (ẩn Pinyin)',
    writingSummaryVi: 'Sắp xếp câu, kể chuyện ~100 chữ theo tình huống/tranh và nghị luận ~200 chữ.',
  },
  6: {
    level: 6,
    title: 'HSK 6',
    label: 'Cao cấp chuyên sâu',
    vocabPerLesson: 35,
    showPinyinInExam: false,
    sections: ['listening', 'reading', 'writing'],
    examStructureVi: '3 phần: Nghe · Đọc · Tóm tắt & Nghị luận ~400 chữ (ẩn Pinyin)',
    writingSummaryVi: 'Tóm tắt văn bản dài (~1000 chữ còn ~400 chữ) và viết luận phân tích ~400 chữ.',
  },
};

export const HSK_LEVEL_LIST: HskLevelRule[] = [1, 2, 3, 4, 5, 6].map((lvl) => HSK_LEVEL_RULES[lvl]);

export function getLevelRule(level: number): HskLevelRule {
  return HSK_LEVEL_RULES[level] ?? HSK_LEVEL_RULES[5];
}
