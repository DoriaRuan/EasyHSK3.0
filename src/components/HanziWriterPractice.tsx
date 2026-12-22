import HanziWriter from 'hanzi-writer';
import { CheckCircle2, Eye, EyeOff, Pencil, Play, RotateCcw, Volume2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { speakChinese } from '../lib/speech';
import type { VocabItem } from '../types/hsk';

interface HanziWriterPracticeProps {
  vocab: VocabItem[];
  level: number;
}

export function HanziWriterPractice({ vocab, level }: HanziWriterPracticeProps) {
  const [selectedWordId, setSelectedWordId] = useState<string>(vocab[0]?.id ?? '');
  const [charIdx, setCharIdx] = useState<number>(0);
  const [showOutline, setShowOutline] = useState<boolean>(true);
  const [mode, setMode] = useState<'quiz' | 'view'>('quiz');
  const [mistakes, setMistakes] = useState<number>(0);
  const [completed, setCompleted] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<boolean>(false);
  const [quizKey, setQuizKey] = useState<number>(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const writerRef = useRef<HanziWriter | null>(null);

  const currentWord = useMemo(
    () => vocab.find((v) => v.id === selectedWordId) ?? vocab[0],
    [vocab, selectedWordId],
  );

  const chars = useMemo(() => {
    if (!currentWord) return [];
    return Array.from(currentWord.word).filter((c) => /[\u4e00-\u9fa5]/.test(c));
  }, [currentWord]);

  const activeChar = chars[charIdx] ?? chars[0] ?? '汉';

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !activeChar) return;

    el.innerHTML = '';
    setCompleted(false);
    setMistakes(0);
    setLoadError(false);

    let cancelled = false;
    try {
      const writer = HanziWriter.create(el, activeChar, {
        width: 248,
        height: 248,
        padding: 18,
        showOutline,
        showCharacter: mode === 'view',
        strokeAnimationSpeed: 1.0,
        delayBetweenStrokes: 180,
        strokeColor: '#111827',
        outlineColor: '#CBD5E1',
        radicalColor: '#B91C1C',
        drawingColor: '#111827',
        drawingWidth: 16,
        highlightColor: '#B91C1C',
        showHintAfterMisses: 3,
        highlightOnComplete: true,
        onLoadCharDataError: () => {
          if (!cancelled) setLoadError(true);
        },
      });

      writerRef.current = writer;

      if (mode === 'quiz') {
        void writer.quiz({
          onMistake: () => {
            if (!cancelled) setMistakes((m) => m + 1);
          },
          onComplete: () => {
            if (!cancelled) {
              setCompleted(true);
              speakChinese(activeChar);
            }
          },
        });
      }
    } catch {
      if (!cancelled) setLoadError(true);
    }

    return () => {
      cancelled = true;
      writerRef.current = null;
      el.innerHTML = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeChar, mode, quizKey]);

  // Toggle outline dynamically without rebuilding the canvas
  useEffect(() => {
    const writer = writerRef.current;
    if (!writer) return;
    try {
      if (showOutline) writer.showOutline();
      else writer.hideOutline();
    } catch {
      // ignore if char data not ready
    }
  }, [showOutline]);

  const handleAnimate = () => {
    const writer = writerRef.current;
    if (!writer) return;
    writer.showCharacter();
    void writer.animateCharacter({
      onComplete: () => {
        if (mode === 'quiz') {
          setQuizKey((k) => k + 1);
        }
      },
    });
  };

  const handleRestartQuiz = () => {
    setMode('quiz');
    setQuizKey((k) => k + 1);
  };

  if (!currentWord) return null;

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Writing Pad */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-7">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <p className="text-xs font-medium text-red-700">
              Luyện viết Hán tự · HSK {level} (bật/tắt nét mờ mọi cấp độ)
            </p>
            <div className="mt-1 flex items-baseline gap-2.5">
              <h3 className="font-hanzi text-2xl font-semibold text-slate-900">{currentWord.word}</h3>
              <span className="font-mono text-sm text-red-700">{currentWord.pinyin}</span>
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              {currentWord.meaningVi}
              {currentWord.meaningEn ? ` · ${currentWord.meaningEn}` : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={() => speakChinese(currentWord.word)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Volume2 className="h-3.5 w-3.5" />
            <span>Nghe từ</span>
          </button>
        </div>

        {/* Character selector inside multi-character word */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">Chọn chữ:</span>
            {chars.map((c, idx) => (
              <button
                key={`${currentWord.id}-${idx}`}
                type="button"
                onClick={() => {
                  setCharIdx(idx);
                  setMode('quiz');
                }}
                className={`h-10 w-10 cursor-pointer rounded-md border font-hanzi text-xl font-semibold transition-colors ${
                  idx === charIdx
                    ? 'border-red-700 bg-red-50 text-red-800'
                    : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          {/* Mandatory Hide/Show Outline Toggle across ALL 6 levels */}
          <button
            type="button"
            onClick={() => setShowOutline((v) => !v)}
            aria-pressed={showOutline}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              showOutline
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-red-700 bg-red-50 text-red-800'
            }`}
          >
            {showOutline ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            <span>{showOutline ? 'Đang hiện nét mờ (Ẩn)' : 'Đang ẩn nét mờ (Hiện)'}</span>
          </button>
        </div>

        {/* Tian Zi Ge Canvas */}
        <div className="mt-6 flex flex-col items-center">
          <div className="relative flex h-[252px] w-[252px] items-center justify-center rounded-lg border-2 border-slate-300 bg-[#fcfcfd]">
            {/* Traditional calligraphy cross-grid (田字格) */}
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full"
              viewBox="0 0 252 252"
            >
              <line x1="126" y1="0" x2="126" y2="252" stroke="#e2e8f0" strokeDasharray="5 5" strokeWidth="1" />
              <line x1="0" y1="126" x2="252" y2="126" stroke="#e2e8f0" strokeDasharray="5 5" strokeWidth="1" />
              <line x1="0" y1="0" x2="252" y2="252" stroke="#f1f5f9" strokeDasharray="4 6" strokeWidth="1" />
              <line x1="252" y1="0" x2="0" y2="252" stroke="#f1f5f9" strokeDasharray="4 6" strokeWidth="1" />
            </svg>

            <div ref={containerRef} className="relative z-10 h-[248px] w-[248px] touch-none" />

            {loadError && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-white/95 p-4 text-center">
                <p className="text-sm font-medium text-slate-900">Không tải được dữ liệu nét chữ “{activeChar}”.</p>
                <p className="mt-1 text-xs text-slate-600">Kiểm tra kết nối mạng rồi bấm thử lại.</p>
                <button
                  type="button"
                  onClick={handleRestartQuiz}
                  className="mt-3 cursor-pointer rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
                >
                  Thử lại
                </button>
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleAnimate}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Xem thứ tự nét</span>
            </button>
            <button
              type="button"
              onClick={handleRestartQuiz}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Tự viết lại</span>
            </button>
            <button
              type="button"
              onClick={() => setMode((m) => (m === 'quiz' ? 'view' : 'quiz'))}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{mode === 'quiz' ? 'Xem chữ mẫu đầy đủ' : 'Chuyển sang tập tô'}</span>
            </button>
          </div>

          <div className="mt-4 flex min-h-[28px] items-center justify-center gap-4 text-xs tabular-nums">
            <span className="text-slate-600">
              Số nét viết lệch: <strong className="font-mono text-slate-900">{mistakes}</strong>
            </span>
            {completed && (
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                Viết hoàn chỉnh chữ “{activeChar}”!
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Right: Word Picker */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
        <h4 className="text-sm font-semibold text-slate-900">Chọn từ vựng để luyện viết ({vocab.length} từ)</h4>
        <p className="mt-1 text-xs text-slate-600">
          {showOutline
            ? 'Đang bật nét mờ hỗ trợ tô theo thứ tự nét bút chuẩn.'
            : 'Đang tắt nét mờ — chế độ tự nhớ nét nâng cao.'}
        </p>

        <div className="mt-4 grid max-h-[380px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 lg:grid-cols-2">
          {vocab.map((item) => {
            const active = item.id === currentWord.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelectedWordId(item.id);
                  setCharIdx(0);
                  setMode('quiz');
                }}
                className={`cursor-pointer rounded-lg border px-3 py-2 text-left transition-colors ${
                  active
                    ? 'border-red-700 bg-red-50/50 text-slate-900'
                    : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                }`}
              >
                <p className="font-hanzi-sans text-sm font-semibold">{item.word}</p>
                <p className="truncate font-mono text-[11px] text-slate-500">{item.pinyin}</p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
