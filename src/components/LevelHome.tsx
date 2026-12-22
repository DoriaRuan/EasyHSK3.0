import { ArrowRight, BookOpenCheck, Clock, Lock } from 'lucide-react';
import { HSK_LEVEL_LIST, getLevelRule } from '../lib/hskConfig';
import { countMastered, getLessonProgress } from '../lib/progress';
import type { LessonData, LevelInfo, ProgressMap } from '../types/hsk';

interface LevelHomeProps {
  selectedLevel: number;
  levelInfo: LevelInfo | null;
  lessons: LessonData[];
  loading: boolean;
  error: string | null;
  accessMap: Record<string, boolean>;
  progressMap: ProgressMap;
  onSelectLevel: (level: number) => void;
  onOpenLesson: (lesson: LessonData) => void;
  onOpenDefaultHsk5: () => void;
}

export function LevelHome({
  selectedLevel,
  levelInfo,
  lessons,
  loading,
  error,
  accessMap,
  progressMap,
  onSelectLevel,
  onOpenLesson,
  onOpenDefaultHsk5,
}: LevelHomeProps) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Editorial 2-column Hero Split */}
      <section className="grid items-stretch gap-8 lg:grid-cols-12 lg:gap-10">
        <div className="flex flex-col justify-center lg:col-span-6">
          <p className="text-sm font-medium text-red-700">Lộ trình chuẩn HSK 3.0 · 6 cấp độ</p>
          <h1
            className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl lg:text-[2.65rem] lg:leading-[1.14]"
            style={{ textWrap: 'balance' }}
          >
            Tự học tiếng Trung thực chiến từ HSK 1 đến HSK 6
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600">
            Mỗi bài học gói gọn trong 4 bước mạch lạc: thẻ Flashcard phát âm chuẩn Bắc Kinh, bài khóa công sở tự nhiên,
            3 trò chơi ghi nhớ phản xạ và bài kiểm tra 30 câu có giải thích chi tiết.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onOpenDefaultHsk5}
              className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-red-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-red-800 whitespace-nowrap"
            >
              <span>Vào ngay HSK 5 · Bài 1</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <a
              href="#chon-cap-do"
              className="text-sm font-medium text-slate-700 underline-offset-4 hover:text-slate-900 hover:underline whitespace-nowrap"
            >
              Xem danh sách cấp độ
            </a>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-slate-200 pt-5 text-sm text-slate-600">
            <span>Tải dữ liệu theo cấp độ</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>Lưu tiến độ trên thiết bị</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>Phát âm Web Speech zh-CN</span>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="h-64 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 sm:h-80 lg:h-full lg:min-h-[340px]">
            <img
              src="/src/assets/images/hero_hsk_study_desk_1797942708560.jpg"
              alt="Bàn học tiếng Trung tối giản với sổ tay, bút máy, chén trà và ấn triện đỏ"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Level Selector Section */}
      <section id="chon-cap-do" className="mt-14 border-t border-slate-200 pt-10">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">Chọn cấp độ HSK 3.0</h2>
            <p className="mt-1 text-sm text-slate-600">
              Trình duyệt chỉ tải tệp dữ liệu của cấp độ bạn chọn để giữ tốc độ mở trang nhanh.
            </p>
          </div>
          <p className="font-mono text-xs text-slate-500 tabular-nums">data/hsk{selectedLevel}.js</p>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {HSK_LEVEL_LIST.map((item) => {
            const isActive = item.level === selectedLevel;
            return (
              <button
                key={item.level}
                type="button"
                onClick={() => onSelectLevel(item.level)}
                className={`flex cursor-pointer flex-col items-start rounded-lg border p-4 text-left transition-colors ${
                  isActive
                    ? 'border-red-700 bg-red-50/40 text-slate-900'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span className={`text-lg font-semibold ${isActive ? 'text-red-800' : 'text-slate-900'}`}>
                  {item.title}
                </span>
                <span className="mt-1 text-xs leading-snug text-slate-600">{item.label}</span>
                <span className="mt-2 font-mono text-[11px] font-medium text-slate-500 tabular-nums">
                  {item.vocabPerLesson} từ / bài
                </span>
              </button>
            );
          })}
        </div>

        {/* Level Exam Structure Note */}
        <p className="mt-3 text-xs text-slate-600">
          Quy chuẩn {getLevelRule(selectedLevel).title}: {getLevelRule(selectedLevel).vocabPerLesson} từ vựng/bài ·{' '}
          {getLevelRule(selectedLevel).examStructureVi}
        </p>

        {/* Selected Level Lessons Panel */}
        <div className="mt-8">
          {loading ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8">
              <div className="h-5 w-40 animate-pulse rounded bg-slate-200" />
              <div className="mt-3 h-4 w-72 animate-pulse rounded bg-slate-100" />
              <div className="mt-6 h-24 w-full animate-pulse rounded-lg bg-slate-100" />
            </div>
          ) : error ? (
            <div className="rounded-xl border border-red-200 bg-red-50/60 p-8 text-center">
              <h3 className="text-base font-semibold text-red-900">Không thể tải dữ liệu HSK {selectedLevel}</h3>
              <p className="mt-1.5 text-sm text-red-700">{error}</p>
            </div>
          ) : lessons.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center sm:py-16">
              <p className="font-hanzi text-2xl font-semibold text-slate-300">敬请期待</p>
              <h3 className="mt-3 text-lg font-semibold text-slate-900">
                {levelInfo?.title ?? `HSK ${selectedLevel}`} · Sắp ra mắt
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
                {levelInfo?.description ??
                  'Nội dung bài học cho cấp độ này đang được biên soạn theo chuẩn HSK 3.0. Bạn có thể chọn HSK 5 để học ngay Bài 1 đầy đủ 30 từ vựng.'}
              </p>
              <button
                type="button"
                onClick={() => onSelectLevel(5)}
                className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-50"
              >
                <span>Mở HSK 5 đang sẵn sàng</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                <h3 className="text-lg font-semibold text-slate-900">
                  {levelInfo?.title ?? `HSK ${selectedLevel}`} — {lessons.length} bài học sẵn sàng
                </h3>
                <p className="text-xs text-slate-500">{levelInfo?.subtitle}</p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {lessons.map((lesson) => {
                  const accessKey = `${lesson.level}-${lesson.lessonNumber}`;
                  const allowed = accessMap[accessKey] !== false;
                  const lp = getLessonProgress(progressMap, lesson.id);
                  const { mastered } = countMastered(lp);
                  const pct = lesson.vocab.length > 0 ? Math.round((mastered / lesson.vocab.length) * 100) : 0;

                  return (
                    <article
                      key={lesson.id}
                      className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 transition-colors hover:border-slate-300"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
                          <span>
                            Bài {lesson.lessonNumber} · {lesson.topic}
                          </span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="h-3.5 w-3.5" />
                            {lesson.estimatedMinutes} phút
                          </span>
                        </div>

                        <div className="mt-3 flex items-baseline gap-3">
                          <h4 className="font-hanzi text-2xl font-semibold text-slate-900">{lesson.title}</h4>
                          <span className="text-base font-medium text-slate-700">{lesson.titleVi}</span>
                        </div>

                        <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{lesson.summary}</p>
                      </div>

                      <div className="mt-6 border-t border-slate-100 pt-4">
                        <div className="flex items-center justify-between text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1.5 tabular-nums">
                            <BookOpenCheck className="h-3.5 w-3.5 text-emerald-700" />
                            Đã thuộc {mastered}/{lesson.vocab.length} từ
                          </span>
                          <span className="font-mono tabular-nums">
                            {lp.bestQuizScore !== undefined
                              ? `Điểm cao nhất: ${lp.bestQuizScore}/${lp.bestQuizTotal ?? lesson.quiz.length}`
                              : `${pct}% hoàn thành`}
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full bg-emerald-700 transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>

                        <div className="mt-4 flex items-center justify-between gap-3">
                          <span className="text-xs text-slate-500">
                            {lesson.vocab.length} từ · {lesson.quiz.length} câu hỏi
                          </span>
                          <button
                            type="button"
                            onClick={() => onOpenLesson(lesson)}
                            className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
                          >
                            {!allowed && <Lock className="h-3.5 w-3.5" />}
                            <span>{allowed ? 'Bắt đầu học' : 'Mở khóa VIP'}</span>
                            <ArrowRight className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
