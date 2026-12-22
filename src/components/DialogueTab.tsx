import { Eye, EyeOff, Languages, Square, Volume2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { speakChinese, speakEnglish, stopSpeaking } from '../lib/speech';
import type { LessonData, VocabItem } from '../types/hsk';

interface DialogueTabProps {
  lesson: LessonData;
}

export function DialogueTab({ lesson }: DialogueTabProps) {
  const [showPinyin, setShowPinyin] = useState(true);
  const [showVi, setShowVi] = useState(true);
  const [selectedWord, setSelectedWord] = useState<VocabItem | null>(null);
  const [playingLineId, setPlayingLineId] = useState<string | null>(null);
  const [isReadingAll, setIsReadingAll] = useState(false);
  const readingAllRef = useRef(false);

  // Build regex matching all 30 vocab words longest-first so compound words highlight cleanly.
  const { vocabRegex, vocabMap } = useMemo(() => {
    const map = new Map<string, VocabItem>();
    const sorted = [...lesson.vocab].sort((a, b) => b.word.length - a.word.length);
    sorted.forEach((v) => map.set(v.word, v));
    const escaped = sorted.map((v) => v.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    return {
      vocabRegex: new RegExp(`(${escaped.join('|')})`, 'g'),
      vocabMap: map,
    };
  }, [lesson.vocab]);

  // Verify how many unique vocab words appear in the dialogue
  const coveredCount = useMemo(() => {
    const fullText = lesson.dialogue.lines.map((l) => l.zh).join(' ');
    return lesson.vocab.filter((v) => fullText.includes(v.word)).length;
  }, [lesson]);

  useEffect(() => {
    return () => {
      readingAllRef.current = false;
      stopSpeaking();
    };
  }, []);

  const playSingleLine = (lineId: string, text: string) => {
    readingAllRef.current = false;
    setIsReadingAll(false);
    setPlayingLineId(lineId);
    speakChinese(text, {
      onEnd: () => setPlayingLineId(null),
      onError: () => setPlayingLineId(null),
    });
  };

  const handleStop = () => {
    readingAllRef.current = false;
    setIsReadingAll(false);
    setPlayingLineId(null);
    stopSpeaking();
  };

  const handleReadAll = () => {
    if (isReadingAll) {
      handleStop();
      return;
    }

    readingAllRef.current = true;
    setIsReadingAll(true);

    const readNext = (idx: number) => {
      if (!readingAllRef.current || idx >= lesson.dialogue.lines.length) {
        readingAllRef.current = false;
        setIsReadingAll(false);
        setPlayingLineId(null);
        return;
      }
      const line = lesson.dialogue.lines[idx];
      setPlayingLineId(line.id);
      speakChinese(line.zh, {
        rate: 0.9,
        onEnd: () => {
          if (readingAllRef.current) {
            window.setTimeout(() => readNext(idx + 1), 320);
          }
        },
        onError: () => {
          readingAllRef.current = false;
          setIsReadingAll(false);
          setPlayingLineId(null);
        },
      });
    };

    readNext(0);
  };

  const renderHighlightedZh = (text: string) => {
    const parts = text.split(vocabRegex);
    return parts.map((part, idx) => {
      const match = vocabMap.get(part);
      if (!match) return <span key={idx}>{part}</span>;
      const isSelected = selectedWord?.id === match.id;
      return (
        <button
          key={idx}
          type="button"
          onClick={() => {
            setSelectedWord(match);
            speakChinese(match.word);
          }}
          className={`mx-0.5 inline cursor-pointer rounded px-0.5 font-semibold underline decoration-red-700/40 decoration-2 underline-offset-4 transition-colors ${
            isSelected
              ? 'bg-red-700 text-white decoration-transparent'
              : 'text-slate-900 hover:bg-red-50 hover:text-red-800'
          }`}
        >
          {part}
        </button>
      );
    });
  };

  return (
    <div className="space-y-6">
      {/* Context Banner */}
      <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
        <img
          src="/src/assets/images/hsk_office_dialogue_1797942710196.jpg"
          alt="Bối cảnh hội thoại công sở hiện đại"
          referrerPolicy="no-referrer"
          className="h-44 w-full object-cover opacity-80 sm:h-52"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/50 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
          <p className="text-xs font-medium text-slate-200">
            Lồng ghép {coveredCount}/{lesson.vocab.length} từ mới · Chạm vào từ in đậm để tra nghĩa nhanh
          </p>
          <h3 className="mt-1 text-xl font-semibold text-white">{lesson.dialogue.title}</h3>
          <p className="mt-1 max-w-3xl text-sm text-slate-200">{lesson.dialogue.context}</p>
        </div>
      </div>

      {/* Controls Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPinyin((v) => !v)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              showPinyin
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {showPinyin ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            <span>Pinyin</span>
          </button>
          <button
            type="button"
            onClick={() => setShowVi((v) => !v)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              showVi
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Languages className="h-3.5 w-3.5" />
            <span>Dịch tiếng Việt</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleReadAll}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-md px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap sm:text-sm ${
            isReadingAll
              ? 'bg-red-700 text-white hover:bg-red-800'
              : 'bg-red-700 text-white hover:bg-red-800'
          }`}
        >
          {isReadingAll ? (
            <>
              <Square className="h-3.5 w-3.5 fill-current" />
              <span>Dừng đọc</span>
            </>
          ) : (
            <>
              <Volume2 className="h-4 w-4" />
              <span>Đọc toàn bài</span>
            </>
          )}
        </button>
      </div>

      {/* Main Layout: Dialogue Lines + Sticky Quick Lookup Card */}
      <div className="grid items-start gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-8">
          {lesson.dialogue.lines.map((line) => {
            const isSpeaking = playingLineId === line.id;
            return (
              <article
                key={line.id}
                className={`rounded-xl border p-4 transition-colors sm:p-5 ${
                  isSpeaking ? 'border-red-700 bg-red-50/30' : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-baseline gap-2">
                    <span className="font-hanzi-sans text-sm font-semibold text-slate-900">{line.speaker}</span>
                    <span className="text-xs text-slate-500">· {line.role}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => (isSpeaking ? handleStop() : playSingleLine(line.id, line.zh))}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                      isSpeaking
                        ? 'border-red-700 bg-red-700 text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
                    }`}
                    aria-label={isSpeaking ? 'Dừng câu này' : `Nghe câu của ${line.speaker}`}
                  >
                    {isSpeaking ? <Square className="h-3 w-3 fill-current" /> : <Volume2 className="h-3.5 w-3.5" />}
                    <span>{isSpeaking ? 'Đang đọc' : 'Nghe'}</span>
                  </button>
                </div>

                <p className="mt-3 font-hanzi-sans text-lg leading-[1.85] text-slate-900 sm:text-xl">
                  {renderHighlightedZh(line.zh)}
                </p>

                {showPinyin && (
                  <p className="mt-2 font-mono text-xs leading-relaxed text-slate-500 sm:text-[13px]">{line.pinyin}</p>
                )}

                {showVi && (
                  <p className="mt-2.5 border-t border-slate-100 pt-2.5 text-sm leading-relaxed text-slate-700">
                    {line.vi}
                  </p>
                )}
              </article>
            );
          })}
        </div>

        {/* Side Quick Meaning Inspector */}
        <aside className="lg:sticky lg:top-20 lg:col-span-4">
          {selectedWord ? (
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-red-700">Tra nhanh từ mới</p>
                  <div className="mt-1 flex items-baseline gap-2.5">
                    <span className="font-hanzi text-3xl font-semibold text-slate-900">{selectedWord.word}</span>
                    <span className="font-mono text-sm text-slate-600">{selectedWord.pinyin}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedWord(null)}
                  className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  aria-label="Đóng khung tra nghĩa"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="mt-1 text-xs text-slate-500">{selectedWord.pos}</p>
              <p className="mt-3 text-base font-semibold text-slate-900">{selectedWord.meaningVi}</p>
              {selectedWord.meaningEn && (
                <div className="mt-1 flex items-center gap-2 text-xs text-slate-600">
                  <span className="font-medium text-slate-700">{selectedWord.meaningEn}</span>
                  <button
                    type="button"
                    onClick={() => speakEnglish(selectedWord.meaningEn!)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    aria-label={`Nghe phát âm tiếng Anh: ${selectedWord.meaningEn}`}
                  >
                    <Volume2 className="h-3 w-3" />
                    <span>EN</span>
                  </button>
                </div>
              )}

              <div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm">
                <p className="text-xs font-medium text-slate-500">Cụm từ cố định</p>
                <p className="mt-0.5 font-hanzi-sans font-medium text-slate-900">
                  {selectedWord.collocationZh}{' '}
                  <span className="font-sans font-normal text-slate-600">— {selectedWord.collocationVi}</span>
                </p>
              </div>

              <div className="mt-3 border-t border-slate-100 pt-3">
                <p className="font-hanzi-sans text-sm text-slate-900">{selectedWord.exampleZh}</p>
                <p className="mt-1 text-xs text-slate-500">{selectedWord.examplePinyin}</p>
                <p className="mt-1 text-xs text-slate-700">{selectedWord.exampleVi}</p>
              </div>

              <button
                type="button"
                onClick={() => speakChinese(selectedWord.word)}
                className="mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>Nghe phát âm chuẩn</span>
              </button>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-6 text-center">
              <p className="text-sm font-medium text-slate-800">Chạm vào bất kỳ từ in đậm nào</p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Nghĩa tiếng Việt, Pinyin, từ loại, cụm từ đi kèm và nút phát âm sẽ hiển thị ngay tại đây mà không làm
                gián đoạn việc đọc bài khóa.
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
