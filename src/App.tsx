import { useCallback, useEffect, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { GrammarTutorDrawer } from './components/GrammarTutorDrawer';
import { Header } from './components/Header';
import { LessonWorkspace } from './components/LessonWorkspace';
import { LevelHome } from './components/LevelHome';
import { loadAuthController, loadHskLevel } from './lib/hskLoader';
import {
  getLessonProgress,
  markSeenQuizIds,
  readProgress,
  recordMatchTime,
  recordQuizResult,
  updateVocabStatus,
} from './lib/progress';
import type {
  AuthModule,
  AuthState,
  LessonData,
  LevelInfo,
  ProgressMap,
  VocabStatus,
} from './types/hsk';

const FALLBACK_AUTH: AuthState = {
  user: {
    id: null,
    name: 'Khách trải nghiệm',
    phone: null,
    tier: 'beta',
    isLoggedIn: false,
  },
  mode: {
    mode: 'free-beta',
    bannerText: 'Phiên bản trải nghiệm miễn phí - Đang mở khóa toàn bộ bài học',
    ctaLabel: 'Đăng nhập / Nâng cấp VIP',
    phaseDescription:
      'Hiện tại toàn bộ bài học đang mở tự do. Ở Giai đoạn 2, chỉ cần thay thế tệp public/auth.js bằng Supabase (SĐT + Mật khẩu).',
  },
  dialogOpen: false,
};

export default function App() {
  const [authController, setAuthController] = useState<AuthModule | null>(null);
  const [authState, setAuthState] = useState<AuthState>(FALLBACK_AUTH);

  const [view, setView] = useState<'home' | 'lesson'>('home');
  const [selectedLevel, setSelectedLevel] = useState<number>(5);
  const [levelInfo, setLevelInfo] = useState<LevelInfo | null>(null);
  const [lessons, setLessons] = useState<LessonData[]>([]);
  const [levelLoading, setLevelLoading] = useState<boolean>(true);
  const [levelError, setLevelError] = useState<string | null>(null);
  const [accessMap, setAccessMap] = useState<Record<string, boolean>>({});

  const [activeLesson, setActiveLesson] = useState<LessonData | null>(null);
  const [progressMap, setProgressMap] = useState<ProgressMap>(() => readProgress());
  const [tutorOpen, setTutorOpen] = useState(false);

  // Tải module auth.js tách rời (Phase 1 Free Beta, Phase 2 chỉ cần thay file auth.js)
  useEffect(() => {
    let unsub: (() => void) | undefined;
    let active = true;

    loadAuthController()
      .then((mod) => {
        if (!active) return;
        setAuthController(mod);
        setAuthState(mod.getAuthState());
        unsub = mod.subscribeAuth((next) => {
          setAuthState(next);
        });
      })
      .catch(() => {
        // Fallback giữ banner beta mặc định
      });

    return () => {
      active = false;
      unsub?.();
    };
  }, []);

  // Tải lười (Lazy Load) dữ liệu cấp độ từ /data/hsk{level}.js
  const fetchLevel = useCallback(
    async (level: number) => {
      setSelectedLevel(level);
      setLevelLoading(true);
      setLevelError(null);
      try {
        const mod = await loadHskLevel(level);
        setLevelInfo(mod.LEVEL_INFO ?? null);
        setLessons(mod.LESSONS);

        // Luôn hỏi auth.js quyền mở từng bài học (giao diện không tự quyết định khóa/mở)
        const nextAccess: Record<string, boolean> = {};
        for (const lesson of mod.LESSONS) {
          const allowed = authController
            ? await authController.canAccessLesson(lesson.level, lesson.lessonNumber)
            : true;
          nextAccess[`${lesson.level}-${lesson.lessonNumber}`] = Boolean(allowed);
        }
        setAccessMap(nextAccess);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Lỗi không xác định khi tải tệp dữ liệu.';
        setLevelError(msg);
        setLessons([]);
      } finally {
        setLevelLoading(false);
      }
    },
    [authController],
  );

  useEffect(() => {
    void fetchLevel(5);
  }, [fetchLevel]);

  const handleOpenLesson = async (lesson: LessonData) => {
    const allowed = authController
      ? await authController.canAccessLesson(lesson.level, lesson.lessonNumber)
      : true;
    if (!allowed) {
      authController?.openAuthDialog();
      return;
    }
    setActiveLesson(lesson);
    setView('lesson');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenDefaultHsk5 = async () => {
    const mod = await loadHskLevel(5);
    if (mod.LESSONS.length > 0) {
      await handleOpenLesson(mod.LESSONS[0]);
    } else {
      await fetchLevel(5);
    }
  };

  const handleSetVocabStatus = (wordId: string, status: VocabStatus) => {
    if (!activeLesson) return;
    setProgressMap(updateVocabStatus(activeLesson.id, wordId, status));
  };

  const handleRecordMatchTime = useCallback(
    (seconds: number) => {
      if (!activeLesson) return;
      setProgressMap(recordMatchTime(activeLesson.id, seconds));
    },
    [activeLesson],
  );

  const handleFinishQuiz = (score: number, total: number) => {
    if (!activeLesson) return;
    setProgressMap(recordQuizResult(activeLesson.id, score, total));
  };

  const handleMarkSeenQuizIds = useCallback(
    (ids: string[]) => {
      if (!activeLesson) return;
      setProgressMap(markSeenQuizIds(activeLesson.id, ids));
    },
    [activeLesson],
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#f8f9fb] text-slate-900">
      <Header
        activeView={view}
        hasActiveLesson={Boolean(activeLesson)}
        authMode={authState.mode}
        onGoHome={() => setView('home')}
        onGoLesson={() => {
          if (activeLesson) setView('lesson');
        }}
        onOpenTutor={() => setTutorOpen(true)}
        onOpenAuth={() => {
          if (authController) authController.openAuthDialog();
          else setAuthState((s) => ({ ...s, dialogOpen: true }));
        }}
      />

      {/* Phase 1 Free Beta Banner (from decoupled auth.js) */}
      <div className="border-b border-red-200/80 bg-red-50/70 px-4 py-2 text-center text-xs font-medium text-red-900 sm:text-[13px]">
        {authState.mode.bannerText}
      </div>

      <main className="flex-1">
        {view === 'home' || !activeLesson ? (
          <LevelHome
            selectedLevel={selectedLevel}
            levelInfo={levelInfo}
            lessons={lessons}
            loading={levelLoading}
            error={levelError}
            accessMap={accessMap}
            progressMap={progressMap}
            onSelectLevel={(lvl) => void fetchLevel(lvl)}
            onOpenLesson={(lesson) => void handleOpenLesson(lesson)}
            onOpenDefaultHsk5={() => void handleOpenDefaultHsk5()}
          />
        ) : (
          <LessonWorkspace
            lesson={activeLesson}
            progress={getLessonProgress(progressMap, activeLesson.id)}
            onBack={() => setView('home')}
            onSetVocabStatus={handleSetVocabStatus}
            onRecordMatchTime={handleRecordMatchTime}
            onFinishQuiz={handleFinishQuiz}
            onMarkSeenQuizIds={handleMarkSeenQuizIds}
            onOpenTutor={() => setTutorOpen(true)}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white px-4 py-6 text-center text-xs text-slate-500">
        <p>HánNgữ HSK 3.0 · Dữ liệu tách riêng theo cấp độ trong thư mục data/ · Quyền truy cập điều khiển qua auth.js</p>
      </footer>

      <AuthModal
        open={authState.dialogOpen}
        user={authState.user}
        mode={authState.mode}
        onClose={() => {
          if (authController) authController.closeAuthDialog();
          else setAuthState((s) => ({ ...s, dialogOpen: false }));
        }}
      />

      <GrammarTutorDrawer
        open={tutorOpen}
        lessonContext={
          activeLesson
            ? `HSK ${activeLesson.level} Bài ${activeLesson.lessonNumber}: ${activeLesson.title} (${activeLesson.titleVi}). Từ vựng chính: ${activeLesson.vocab.map((v) => v.word).join(', ')}.`
            : undefined
        }
        onClose={() => setTutorOpen(false)}
      />
    </div>
  );
}
