import { Check, ChevronLeft, ChevronRight, RotateCcw, Shuffle, Volume2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { speakChinese, speakEnglish } from '../lib/speech';
import type { VocabItem, VocabStatus } from '../types/hsk';
import { PronunciationChecker } from './PronunciationChecker';

interface VocabFlashcardTabProps {
  level: number;
  vocab: VocabItem[];
  vocabStatus: Record<string, VocabStatus>;
  onSetStatus: (wordId: string, status: VocabStatus) => void;
}

type FilterMode = 'all' | 'review' | 'mastered' | 'unseen';

export function VocabFlashcardTab({ level, vocab, vocabStatus, onSetStatus }: VocabFlashcardTabProps) {
  const showFrontPinyin = level <= 3;
  const [filter, setFilter] = useState<FilterMode>('all');
  const [shuffledIds, setShuffledIds] = useState<string[] | null>(null);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [speakingText, setSpeakingText] = useState<string | null>(null);

  const orderedList = useMemo(() => {
    const base = shuffledIds
      ? shuffledIds
          .map((id) => vocab.find((v) => v.id === id))
          .filter((item): item is VocabItem => Boolean(item))
      : vocab;

    if (filter === 'all') return base;
    return base.filter((item) => {
      const st = vocabStatus[item.id] ?? 'unseen';
      return st === filter;
    });
  }, [vocab, shuffledIds, filter, vocabStatus]);

  useEffect(() => {
    if (index >= orderedList.length) {
      setIndex(Math.max(0, orderedList.length - 1));
    }
    setFlipped(false);
  }, [orderedList.length, index]);

  const counts = useMemo(() => {
    let mastered = 0;
    let review = 0;
    vocab.forEach((v) => {
      const st = vocabStatus[v.id];
      if (st === 'mastered') mastered += 1;
      else if (st === 'review') review += 1;
    });
    return {
      all: vocab.length,
      mastered,
      review,
      unseen: vocab.length - mastered - review,
    };
  }, [vocab, vocabStatus]);

  const current = orderedList[index];

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space' && current) {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.code === 'ArrowRight' && orderedList.length > 0) {
        setFlipped(false);
        setIndex((i) => (i + 1) % orderedList.length);
      } else if (e.code === 'ArrowLeft' && orderedList.length > 0) {
        setFlipped(false);
        setIndex((i) => (i - 1 + orderedList.length) % orderedList.length);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [current, orderedList.length]);

  const handlePlay = (text: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSpeakingText(text);
    speakChinese(text, {
      onEnd: () => setSpeakingText(null),
      onError: () => setSpeakingText(null),
    });
  };

  const handlePlayEn = (text: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSpeakingText(`en:${text}`);
    speakEnglish(text, {
      onEnd: () => setSpeakingText(null),
      onError: () => setSpeakingText(null),
    });
  };

  const handleShuffle = () => {
    if (shuffledIds) {
      setShuffledIds(null);
    } else {
      const ids = [...vocab.map((v) => v.id)];
      for (let i = ids.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [ids[i], ids[j]] = [ids[j], ids[i]];
      }
      setShuffledIds(ids);
    }
    setIndex(0);
    setFlipped(false);
  };

  const markAndAdvance = (status: VocabStatus) => {
    if (!current) return;
    onSetStatus(current.id, status);
    if (index < orderedList.length - 1) {
      setFlipped(false);
      setIndex((i) => i + 1);
    }
  };

  const currentStatus: VocabStatus = current ? vocabStatus[current.id] ?? 'unseen' : 'unseen';
  const progressPct = vocab.length > 0 ? Math.round((counts.mastered / vocab.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Progress & Filter Toolbar */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(
            [
              { id: 'all', label: `Tất cả (${counts.all})` },
              { id: 'review', label: `Cần ôn (${counts.review})` },
              { id: 'mastered', label: `Đã thuộc (${counts.mastered})` },
              { id: 'unseen', label: `Chưa học (${counts.unseen})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setFilter(tab.id);
                setIndex(0);
                setFlipped(false);
              }}
              className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors tabular-nums ${
                filter === tab.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-600 tabular-nums">
            <span>Tiến độ thuộc</span>
            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-200">
              <div className="h-full bg-emerald-700 transition-all" style={{ width: `${progressPct}%` }} />
            </div>
            <span className="font-mono font-medium text-slate-900">{progressPct}%</span>
          </div>
          <button
            type="button"
            onClick={handleShuffle}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              shuffledIds
                ? 'border-red-700 bg-red-50 text-red-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Shuffle className="h-3.5 w-3.5" />
            <span>{shuffledIds ? 'Đang xáo trộn' : 'Xáo trộn thẻ'}</span>
          </button>
        </div>
      </div>

      {!current ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
          <p className="text-base font-medium text-slate-900">Không có thẻ nào trong nhóm lọc này.</p>
          <p className="mt-1 text-sm text-slate-600">Chuyển sang “Tất cả” để tiếp tục luyện tập đủ 30 từ vựng.</p>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className="mt-4 cursor-pointer rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            Xem toàn bộ 30 từ
          </button>
        </div>
      ) : (
        <div className="mx-auto max-w-2xl">
          {/* Card Counter Row */}
          <div className="mb-3 flex items-center justify-between text-xs text-slate-500">
            <span className="font-mono tabular-nums">
              Thẻ {String(index + 1).padStart(2, '0')} / {String(orderedList.length).padStart(2, '0')}
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              {currentStatus === 'mastered' && (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-700" />
                  <span className="text-emerald-700">Đã thuộc</span>
                </>
              )}
              {currentStatus === 'review' && (
                <>
                  <RotateCcw className="h-3.5 w-3.5 text-amber-700" />
                  <span className="text-amber-700">Cần ôn lại</span>
                </>
              )}
              {currentStatus === 'unseen' && <span>Chưa đánh dấu</span>}
            </span>
          </div>

          {/* 3D Flip Flashcard */}
          <div className="perspective-1200">
            <div
              role="button"
              tabIndex={0}
              aria-label={`Flashcard từ ${current.word}. Nhấn để lật xem nghĩa và ví dụ.`}
              onClick={() => setFlipped((f) => !f)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') setFlipped((f) => !f);
              }}
              className={`relative min-h-[380px] w-full cursor-pointer transition-transform duration-500 transform-style-preserve-3d ${
                flipped ? 'rotate-y-180' : ''
              }`}
            >
              {/* Front Face */}
              <div className="absolute inset-0 flex flex-col items-center justify-between rounded-xl border border-slate-200 bg-white p-6 sm:p-8 backface-hidden">
                <div className={`flex w-full items-center text-xs text-slate-500 ${showFrontPinyin ? 'justify-between' : 'justify-end'}`}>
                  {showFrontPinyin && <span>{current.pos}</span>}
                  <button
                    type="button"
                    onClick={(e) => handlePlay(current.word, e)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      speakingText === current.word
                        ? 'border-red-700 bg-red-50 text-red-700'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>Nghe</span>
                  </button>
                </div>

                <div className="flex flex-col items-center py-4 text-center">
                  <p className="font-hanzi text-6xl font-semibold tracking-wide text-slate-900 sm:text-7xl">
                    {current.word}
                  </p>
                  {showFrontPinyin && (
                    <p className="mt-4 font-mono text-lg text-red-700">{current.pinyin}</p>
                  )}
                </div>

                <p className="text-xs text-slate-500">
                  {showFrontPinyin
                    ? 'Chạm vào thẻ hoặc nhấn Space để xem nghĩa & câu ví dụ'
                    : 'Chạm vào thẻ hoặc nhấn Space để xem Pinyin, nghĩa & câu ví dụ'}
                </p>
              </div>

              {/* Back Face */}
              <div className="absolute inset-0 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 sm:p-8 backface-hidden rotate-y-180">
                <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex items-baseline gap-3">
                      <span className="font-hanzi text-3xl font-semibold text-slate-900">{current.word}</span>
                      <span className="font-mono text-sm text-red-700">{current.pinyin}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{current.pos}</p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => handlePlay(current.word, e)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>Phát âm</span>
                  </button>
                </div>

                <div className="space-y-4 py-3">
                  <div>
                    <p className="text-xs font-medium text-slate-500">Nghĩa ứng dụng thực tế</p>
                    <p className="mt-1 text-xl font-semibold text-slate-900">{current.meaningVi}</p>
                    {current.meaningEn && (
                      <div className="mt-1.5 flex items-center gap-2 text-sm text-slate-600">
                        <span className="font-medium text-slate-700">{current.meaningEn}</span>
                        <button
                          type="button"
                          onClick={(e) => handlePlayEn(current.meaningEn!, e)}
                          className={`inline-flex cursor-pointer items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
                            speakingText === `en:${current.meaningEn}`
                              ? 'border-red-700 bg-red-50 text-red-700'
                              : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                          }`}
                          aria-label={`Nghe phát âm tiếng Anh: ${current.meaningEn}`}
                          title="Nghe phát âm tiếng Anh (en-US)"
                        >
                          <Volume2 className="h-3 w-3" />
                          <span>EN</span>
                        </button>
                      </div>
                    )}
                    <p className="mt-2 text-sm text-slate-600">
                      Cụm từ hay dùng:{' '}
                      <span className="font-hanzi-sans font-medium text-slate-900">{current.collocationZh}</span> —{' '}
                      {current.collocationVi}
                    </p>
                  </div>

                  <div className="rounded-lg bg-slate-50 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-hanzi-sans text-base leading-relaxed text-slate-900">{current.exampleZh}</p>
                      <button
                        type="button"
                        onClick={(e) => handlePlay(current.exampleZh, e)}
                        className="cursor-pointer rounded-md p-1.5 text-slate-600 hover:bg-white hover:text-red-700 shrink-0"
                        aria-label="Nghe câu ví dụ"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{current.examplePinyin}</p>
                    <p className="mt-1.5 text-sm text-slate-700">{current.exampleVi}</p>
                  </div>
                </div>

                <p className="text-center text-xs text-slate-400">Chạm lại để quay về mặt chữ Hán</p>
              </div>
            </div>
          </div>

          {/* Action Controls */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setFlipped(false);
                setIndex((i) => (i - 1 + orderedList.length) % orderedList.length);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Trước</span>
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => markAndAdvance('review')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  currentStatus === 'review'
                    ? 'border-amber-600 bg-amber-50 text-amber-800'
                    : 'border-slate-200 bg-white text-slate-800 hover:border-amber-500 hover:bg-amber-50/50'
                }`}
              >
                <RotateCcw className="h-4 w-4" />
                <span>Cần ôn lại</span>
              </button>
              <button
                type="button"
                onClick={() => markAndAdvance('mastered')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  currentStatus === 'mastered'
                    ? 'border-emerald-700 bg-emerald-700 text-white'
                    : 'border-emerald-700 bg-emerald-50 text-emerald-800 hover:bg-emerald-700 hover:text-white'
                }`}
              >
                <Check className="h-4 w-4" />
                <span>Đã thuộc</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setFlipped(false);
                setIndex((i) => (i + 1) % orderedList.length);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <span>Tiếp</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Speech Recognition Pronunciation Checker */}
          <PronunciationChecker targetWord={current.word} pinyin={current.pinyin} />
        </div>
      )}

      {/* Full 30-Word Quick Grid */}
      <div className="border-t border-slate-200 pt-6">
        <h3 className="text-sm font-semibold text-slate-900">Danh sách nhanh toàn bộ từ vựng ({vocab.length} từ)</h3>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6">
          {vocab.map((item) => {
            const st = vocabStatus[item.id] ?? 'unseen';
            const isSelected = current?.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setFilter('all');
                  const targetIdx = (shuffledIds ?? vocab.map((v) => v.id)).indexOf(item.id);
                  setIndex(targetIdx >= 0 ? targetIdx : 0);
                  setFlipped(false);
                }}
                className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-colors ${
                  isSelected
                    ? 'border-red-700 bg-red-50/50'
                    : st === 'mastered'
                      ? 'border-emerald-200 bg-emerald-50/40'
                      : st === 'review'
                        ? 'border-amber-200 bg-amber-50/40'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate font-hanzi-sans text-sm font-semibold text-slate-900">{item.word}</p>
                  <p className="truncate text-[11px] text-slate-500">{item.pinyin}</p>
                </div>
                {st === 'mastered' && <Check className="h-3.5 w-3.5 shrink-0 text-emerald-700" aria-label="Đã thuộc" />}
                {st === 'review' && (
                  <RotateCcw className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-label="Cần ôn lại" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
