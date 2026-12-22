import { Loader2, Send, X } from 'lucide-react';
import { useState } from 'react';

interface GrammarTutorDrawerProps {
  open: boolean;
  lessonContext?: string;
  onClose: () => void;
}

const SAMPLE_QUESTIONS = [
  'Phân biệt 落实 và 实现 khi nói về mục tiêu dự án?',
  'Cấu trúc 把有限的资源集中在… dùng trong ngữ cảnh công sở khác gì tiếng Việt?',
  'Cách dùng từ 协调 và 沟通 tự nhiên khi làm việc với sếp Trung Quốc?',
];

export function GrammarTutorDrawer({ open, lessonContext, onClose }: GrammarTutorDrawerProps) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const ask = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    setQuestion(trimmed);
    setLoading(true);
    setError(null);
    setAnswer(null);

    try {
      const res = await fetch('/api/tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: trimmed, context: lessonContext }),
      });
      const data = (await res.json()) as { answer?: string; error?: string };
      if (!res.ok) {
        setError(data.error ?? 'Không thể xử lý câu hỏi lúc này.');
        return;
      }
      setAnswer(data.answer ?? '');
    } catch {
      setError('Không thể kết nối máy chủ. Bạn vẫn có thể học bình thường cả 4 tab bài học.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutor-drawer-title"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 id="tutor-drawer-title" className="text-base font-semibold text-slate-900">
              Hỏi đáp ngữ pháp & sắc thái từ
            </h2>
            <p className="text-xs text-slate-500">Phân tích chuyên sâu theo ngữ cảnh HSK 3.0</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Đóng bảng hỏi đáp"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          {!answer && !loading && !error && (
            <div className="space-y-4">
              <p className="text-sm leading-relaxed text-slate-600">
                Nhập một câu tiếng Trung cần sửa hoặc cặp từ gần nghĩa cần phân biệt. Gợi ý câu hỏi nhanh:
              </p>
              <div className="space-y-2">
                {SAMPLE_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => ask(q)}
                    className="w-full cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left text-sm text-slate-800 transition-colors hover:border-red-700 hover:bg-red-50/40"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {loading && (
            <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
              <Loader2 className="h-4 w-4 animate-spin text-red-700 shrink-0" />
              <span>Đang suy luận và phân tích sắc thái ngữ pháp...</span>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</div>
          )}

          {answer && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-sm leading-relaxed whitespace-pre-wrap text-slate-800">
              {answer}
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(question);
          }}
          className="border-t border-slate-200 p-4"
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ví dụ: Phân biệt 优化 và 调整..."
              className="flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-red-700 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !question.trim()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Gửi</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
