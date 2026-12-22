import { BookOpen } from 'lucide-react';
import type { AuthMode } from '../types/hsk';

interface HeaderProps {
  activeView: 'home' | 'lesson';
  hasActiveLesson: boolean;
  authMode: AuthMode;
  onGoHome: () => void;
  onGoLesson: () => void;
  onOpenTutor: () => void;
  onOpenAuth: () => void;
}

export function Header({
  activeView,
  hasActiveLesson,
  authMode,
  onGoHome,
  onGoLesson,
  onOpenTutor,
  onOpenAuth,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:gap-8 sm:px-6">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-2 text-left text-lg font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span
            aria-hidden="true"
            className="inline-flex h-7 w-7 items-center justify-center rounded-sm bg-red-700 font-hanzi text-sm font-bold text-white"
          >
            HSK3.0
          </span>
          <span>Easy HSK 3.0</span>
        </button>

        {/* Zone 2: Clean single-line text nav links */}
        <nav
          aria-label="Điều hướng chính"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
        >
          <button
            type="button"
            onClick={onGoHome}
            className={`whitespace-nowrap shrink-0 cursor-pointer border-b-2 py-1 transition-colors ${
              activeView === 'home'
                ? 'border-red-700 text-slate-900'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Cấp độ
          </button>
          <button
            type="button"
            onClick={onGoLesson}
            disabled={!hasActiveLesson}
            className={`whitespace-nowrap shrink-0 cursor-pointer border-b-2 py-1 transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
              activeView === 'lesson'
                ? 'border-red-700 text-slate-900'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Bài học
          </button>
          <button
            type="button"
            onClick={onOpenTutor}
            className="whitespace-nowrap shrink-0 cursor-pointer border-b-2 border-transparent py-1 transition-colors hover:text-slate-900"
          >
            Hỏi đáp ngữ pháp
          </button>
        </nav>

        {/* Zone 3: Primary action button */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenTutor}
            className="inline-flex md:hidden items-center justify-center rounded-md border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 cursor-pointer"
            aria-label="Mở hỏi đáp ngữ pháp"
          >
            <BookOpen className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onOpenAuth}
            className="whitespace-nowrap shrink-0 cursor-pointer rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 sm:px-4 sm:text-sm"
          >
            {authMode.ctaLabel}
          </button>
        </div>
      </div>
    </header>
  );
}
