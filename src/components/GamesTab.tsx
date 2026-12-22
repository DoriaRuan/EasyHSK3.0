import { Check, CheckCircle2, Lightbulb, RotateCcw, Volume2, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { speakChinese } from '../lib/speech';
import type { ConfusableWordItem, LessonData } from '../types/hsk';
import { HanziWriterPractice } from './HanziWriterPractice';

interface GamesTabProps {
  lesson: LessonData;
  bestMatchTimeSec?: number;
  onRecordMatchTime: (seconds: number) => void;
}

type GameMode = 'confusable' | 'collocation' | 'fill' | 'write';

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function GamesTab({ lesson }: GamesTabProps) {
  const [game, setGame] = useState<GameMode>('confusable');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
        {(
          [
            { id: 'confusable', label: '1. Tinh mắt tìm chữ đúng' },
            { id: 'collocation', label: '2. Ghép cụm từ cố định' },
            { id: 'fill', label: '3. Điền từ vào bài khóa' },
            { id: 'write', label: '4. Luyện viết chữ Hán' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setGame(item.id)}
            className={`cursor-pointer whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-medium transition-colors sm:text-sm ${
              game === item.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {game === 'confusable' && <ConfusableWordsGame items={lesson.confusables ?? []} />}
      {game === 'collocation' && <CollocationGame lesson={lesson} />}
      {game === 'fill' && <FillBlankGame lesson={lesson} />}
      {game === 'write' && <HanziWriterPractice vocab={lesson.vocab} level={lesson.level} />}
    </div>
  );
}

function ConfusableWordsGame({ items }: { items: ConfusableWordItem[] }) {
  const [roundSeed, setRoundSeed] = useState(0);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [finished, setFinished] = useState(false);

  const deck = useMemo(() => {
    void roundSeed;
    return shuffle(items).map((item) => ({
      ...item,
      shuffledOptions: shuffle(item.options),
    }));
  }, [items, roundSeed]);

  const current = deck[idx];
  const answered = picked !== null;
  const isCorrect = picked === current?.answer;

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-600">
        Dữ liệu câu hỏi phân biệt chữ gần giống (辨析形近字) cho bài học này đang được cập nhật.
      </div>
    );
  }

  const handleChoose = (opt: string) => {
    if (answered) return;
    setPicked(opt);
    const fullSentence = current.contextZh.replace('____', current.answer);
    speakChinese(fullSentence, { rate: 0.9 });
    if (opt === current.answer) {
      setScore((s) => s + 1);
      setStreak((st) => st + 1);
    } else {
      setStreak(0);
    }
  };

  const handleNext = () => {
    if (idx < deck.length - 1) {
      setIdx((i) => i + 1);
      setPicked(null);
    } else {
      setFinished(true);
    }
  };

  const handleRestart = () => {
    setRoundSeed((s) => s + 1);
    setIdx(0);
    setPicked(null);
    setScore(0);
    setStreak(0);
    setFinished(false);
  };

  if (finished) {
    return (
      <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-8 text-center">
        <p className="font-hanzi text-2xl font-semibold text-red-700">辨析形近字</p>
        <h3 className="mt-2 text-xl font-semibold text-slate-900">Hoàn thành vòng luyện tinh mắt!</h3>
        <p className="mt-2 font-mono text-3xl font-semibold text-emerald-700 tabular-nums">
          {score} / {deck.length}
        </p>
        <p className="mt-2 text-sm text-slate-600">
          {score >= Math.ceil(deck.length * 0.85)
            ? 'Mắt rất tinh! Bạn nhận diện chữ Hán gần giống rất chắc chắn.'
            : 'Chơi thêm một lượt để phân biệt bộ thủ và mặt chữ chắc chắn hơn.'}
        </p>
        <button
          type="button"
          onClick={handleRestart}
          className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-md bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Chơi lại vòng mới</span>
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      {/* Header Metrics */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 text-xs">
        <div>
          <span className="font-semibold text-slate-900">Tinh mắt tìm chữ đúng</span>
          <span className="mx-2 text-slate-300">·</span>
          <span className="font-hanzi text-slate-600">辨析形近字</span>
        </div>

        <div className="flex items-center gap-4 font-mono tabular-nums text-slate-700">
          <span>
            Câu {String(idx + 1).padStart(2, '0')} / {String(deck.length).padStart(2, '0')}
          </span>
          <span className="text-emerald-700">Điểm: {score}</span>
          {streak >= 2 && <span className="text-red-700">Chuỗi đúng: {streak}</span>}
        </div>
      </div>

      {/* Question Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        {/* Context Sentence Only */}
        <p className="font-hanzi-sans text-xl leading-relaxed text-slate-900 sm:text-2xl">
          {answered
            ? current.contextZh.split('____').map((part, i, arr) => (
                <span key={i}>
                  {part}
                  {i < arr.length - 1 && (
                    <strong
                      className={`mx-1 underline decoration-2 underline-offset-4 ${
                        isCorrect ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {current.answer}
                    </strong>
                  )}
                </span>
              ))
            : current.contextZh.replaceAll('____', '______')}
        </p>

        {/* 4 Look-alike Hanzi Options */}
        <div className="mt-6 grid grid-cols-2 gap-3">
          {current.shuffledOptions.map((opt) => {
            const isAns = opt === current.answer;
            const isPick = opt === picked;
            let cls = 'border-slate-200 bg-white text-slate-900 hover:border-red-700 hover:bg-red-50/40';
            if (answered) {
              if (isAns) cls = 'border-emerald-700 bg-emerald-50 text-emerald-900';
              else if (isPick) cls = 'border-red-700 bg-red-50 text-red-900';
              else cls = 'border-slate-100 bg-slate-50 text-slate-400';
            }
            return (
              <button
                key={opt}
                type="button"
                disabled={answered}
                onClick={() => handleChoose(opt)}
                className={`cursor-pointer rounded-xl border px-4 py-4 font-hanzi text-2xl font-semibold tracking-wider transition-colors sm:text-3xl ${cls}`}
              >
                {opt}
              </button>
            );
          })}
        </div>

        {/* Feedback & Look-alike Distinction Panel */}
        {answered && (
          <div className="mt-6 space-y-4 border-t border-slate-200 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 text-sm font-semibold ${
                  isCorrect ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {isCorrect ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Chính xác! Rất tinh mắt!</span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-4 w-4" />
                    <span>Nhầm rồi! Đáp án đúng là “{current.answer}”.</span>
                  </>
                )}
              </span>

              <button
                type="button"
                onClick={() => speakChinese(current.contextZh.replace('____', current.answer))}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-slate-700 hover:text-red-700"
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>Nghe câu chuẩn</span>
              </button>
            </div>

            <div className="rounded-lg bg-slate-50 p-4 text-sm">
              <p className="text-xs text-slate-700 sm:text-sm">
                <strong className="text-slate-900">Nghĩa đúng:</strong>{' '}
                <span className="font-medium text-slate-900">{current.meaningVi}</span>
              </p>
              <p className="mt-2 font-medium text-slate-900">Phân biệt nhanh chữ gần giống:</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-700 sm:text-sm">{current.distinguishVi}</p>

              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {current.pairNotes.map((note) => (
                  <button
                    key={note.word}
                    type="button"
                    onClick={() => speakChinese(note.word)}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-xs transition-colors ${
                      note.word === current.answer
                        ? 'border-emerald-300 bg-emerald-50/70'
                        : 'border-slate-200 bg-white hover:bg-slate-100'
                    }`}
                  >
                    <span className="shrink-0">
                      <strong className="font-hanzi-sans text-sm text-slate-900">{note.word}</strong>{' '}
                      <span className="font-mono text-[11px] text-red-700">{note.pinyin}</span>
                    </span>
                    <span className="truncate text-slate-600">{note.meaningVi}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleNext}
                className="cursor-pointer rounded-md bg-slate-900 px-5 py-2 text-sm font-medium text-white hover:bg-slate-800"
              >
                {idx < deck.length - 1 ? 'Câu tiếp theo' : 'Xem tổng kết'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function CollocationGame({ lesson }: { lesson: LessonData }) {
  const [seed, setSeed] = useState(0);
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [wrongRightId, setWrongRightId] = useState<string | null>(null);

  const items = useMemo(() => {
    void seed;
    return shuffle(lesson.collocations).slice(0, 8);
  }, [lesson.collocations, seed]);

  const rightList = useMemo(() => shuffle(items), [items]);
  const finished = matchedIds.length === items.length;

  const handleRightClick = (rightId: string) => {
    if (!selectedLeft || matchedIds.includes(rightId)) return;
    if (selectedLeft === rightId) {
      const pair = items.find((i) => i.id === rightId);
      if (pair) speakChinese(`${pair.left}${pair.right}`);
      setMatchedIds((prev) => [...prev, rightId]);
      setSelectedLeft(null);
      setWrongRightId(null);
    } else {
      setWrongRightId(rightId);
      window.setTimeout(() => setWrongRightId(null), 500);
    }
  };

  const reset = () => {
    setSeed((s) => s + 1);
    setSelectedLeft(null);
    setMatchedIds([]);
    setWrongRightId(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">Ghép cụm từ cố định chuẩn bản xứ</h3>
          <p className="text-xs text-slate-600">
            Chọn vế trái rồi bấm vế phải để tạo thành cụm động từ / tính từ tự nhiên trong HSK 5.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs text-slate-600 tabular-nums">
            Đã ghép: {matchedIds.length}/{items.length}
          </span>
          <button
            type="button"
            onClick={reset}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Bộ mới</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:gap-8">
        <div className="space-y-2.5">
          {items.map((item) => {
            const matched = matchedIds.includes(item.id);
            const selected = selectedLeft === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={matched}
                onClick={() => setSelectedLeft(item.id)}
                className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-4 py-3 text-left transition-colors ${
                  matched
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : selected
                      ? 'border-red-700 bg-red-50 text-red-900'
                      : 'border-slate-200 bg-white text-slate-900 hover:border-slate-300'
                }`}
              >
                <span className="font-hanzi-sans text-lg font-semibold">{item.left}</span>
                {matched && <Check className="h-4 w-4 text-emerald-700" />}
              </button>
            );
          })}
        </div>

        <div className="space-y-2.5">
          {rightList.map((item) => {
            const matched = matchedIds.includes(item.id);
            const isWrong = wrongRightId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={matched}
                onClick={() => handleRightClick(item.id)}
                className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-4 py-3 text-left transition-colors ${
                  matched
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : isWrong
                      ? 'border-red-600 bg-red-100 text-red-900'
                      : 'border-slate-200 bg-white text-slate-900 hover:border-slate-300'
                }`}
              >
                <span className="font-hanzi-sans text-lg font-semibold">{item.right}</span>
                {matched && <span className="text-xs text-emerald-800">{item.meaningVi}</span>}
              </button>
            );
          })}
        </div>
      </div>

      {matchedIds.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">
            {finished ? 'Xuất sắc! Toàn bộ cụm từ đã ghép đúng:' : 'Cụm từ đã hoàn thành:'}
          </p>
          <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
            {items
              .filter((i) => matchedIds.includes(i.id))
              .map((i) => (
                <button
                  key={i.id}
                  type="button"
                  onClick={() => speakChinese(`${i.left}${i.right}`)}
                  className="flex cursor-pointer items-center justify-between rounded-md bg-slate-50 px-3 py-2 text-left text-sm hover:bg-slate-100"
                >
                  <span>
                    <strong className="font-hanzi-sans text-slate-900">
                      {i.left}
                      {i.right}
                    </strong>{' '}
                    <span className="font-mono text-xs text-slate-500">({i.pinyin})</span>
                  </span>
                  <span className="text-xs text-slate-700">{i.meaningVi}</span>
                </button>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}

function FillBlankGame({ lesson }: { lesson: LessonData }) {
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);

  const items = lesson.fillBlanks;
  const current = items[idx];
  const isCorrect = picked === current.answer;
  const fullSentence = current.sentence.replace('____', current.answer);

  const handleChoose = (opt: string) => {
    if (picked !== null) return;
    setPicked(opt);
    if (opt === current.answer) {
      setCorrectCount((c) => c + 1);
      speakChinese(fullSentence);
    }
  };

  const handleNext = () => {
    if (idx < items.length - 1) {
      setIdx((i) => i + 1);
      setPicked(null);
      setShowHint(false);
    } else {
      setIdx(0);
      setPicked(null);
      setShowHint(false);
      setCorrectCount(0);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center justify-between border-b border-slate-200 pb-4 text-xs text-slate-600">
        <span className="font-mono tabular-nums">
          Câu {String(idx + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}
        </span>
        <span className="font-mono text-emerald-700 tabular-nums">Đúng: {correctCount}</span>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <p className="text-xs font-medium text-slate-500">Trích trực tiếp từ bài khóa</p>
        <p className="mt-3 font-hanzi-sans text-2xl leading-relaxed text-slate-900">
          {picked !== null
            ? current.sentence.split('____').map((part, i, arr) => (
                <span key={i}>
                  {part}
                  {i < arr.length - 1 && (
                    <strong className={`mx-1 underline underline-offset-4 ${isCorrect ? 'text-emerald-700' : 'text-red-700'}`}>
                      {current.answer}
                    </strong>
                  )}
                </span>
              ))
            : current.sentence}
        </p>

        <div className="mt-4 flex items-center gap-3">
          <button
            type="button"
            onClick={() => setShowHint((h) => !h)}
            className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
            <span>{showHint ? 'Ẩn gợi ý' : 'Xem gợi ý nghĩa'}</span>
          </button>
          {picked !== null && (
            <button
              type="button"
              onClick={() => speakChinese(fullSentence)}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-red-700 hover:text-red-800"
            >
              <Volume2 className="h-3.5 w-3.5" />
              <span>Nghe cả câu</span>
            </button>
          )}
        </div>
        {showHint && <p className="mt-2 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900">{current.hintVi}</p>}

        <div className="mt-6 grid grid-cols-2 gap-3">
          {current.options.map((opt) => {
            const isAnswer = opt === current.answer;
            const isPicked = opt === picked;
            let cls = 'border-slate-200 bg-white text-slate-900 hover:border-slate-400';
            if (picked !== null) {
              if (isAnswer) cls = 'border-emerald-700 bg-emerald-50 text-emerald-900';
              else if (isPicked) cls = 'border-red-700 bg-red-50 text-red-900';
              else cls = 'border-slate-100 bg-slate-50 text-slate-400';
            }
            return (
              <button
                key={opt}
                type="button"
                onClick={() => handleChoose(opt)}
                disabled={picked !== null}
                className={`cursor-pointer rounded-lg border px-4 py-3 font-hanzi-sans text-lg font-medium transition-colors ${cls}`}
              >
                {opt}
              </button>
            );
          })}
        </div>

        {picked !== null && (
          <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
            <span className={`text-sm font-medium ${isCorrect ? 'text-emerald-700' : 'text-red-700'}`}>
              {isCorrect ? 'Chính xác!' : `Chưa đúng. Đáp án chuẩn là “${current.answer}”.`}
            </span>
            <button
              type="button"
              onClick={handleNext}
              className="cursor-pointer rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              {idx < items.length - 1 ? 'Câu tiếp theo' : 'Làm lại từ đầu'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
