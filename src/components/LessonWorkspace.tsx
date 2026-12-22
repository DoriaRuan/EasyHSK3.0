import { ArrowLeft, BookOpen, CheckSquare, Gamepad2, MessageSquareText } from 'lucide-react';
import { useState } from 'react';
import type { LessonData, LessonProgress, VocabStatus } from '../types/hsk';
import { DialogueTab } from './DialogueTab';
import { GamesTab } from './GamesTab';
import { QuizTab } from './QuizTab';
import { VocabFlashcardTab } from './VocabFlashcardTab';

interface LessonWorkspaceProps {
  lesson: LessonData;
  progress: LessonProgress;
  onBack: () => void;
  onSetVocabStatus: (wordId: string, status: VocabStatus) => void;
  onRecordMatchTime: (seconds: number) => void;
  onFinishQuiz: (score: number, total: number) => void;
  onMarkSeenQuizIds: (ids: string[]) => void;
  onOpenTutor: () => void;
}

type StudyTab = 'vocab' | 'dialogue' | 'games' | 'quiz';

export function LessonWorkspace({
  lesson,
  progress,
  onBack,
  onSetVocabStatus,
  onRecordMatchTime,
  onFinishQuiz,
  onMarkSeenQuizIds,
  onOpenTutor,
}: LessonWorkspaceProps) {
  const [tab, setTab] = useState<StudyTab>('vocab');

  const tabs: Array<{ id: StudyTab; label: string; icon: typeof BookOpen }> = [
    { id: 'vocab', label: `Từ vựng (${lesson.vocab.length})`, icon: BookOpen },
    { id: 'dialogue', label: 'Bài khóa thực tế', icon: MessageSquareText },
    { id: 'games', label: 'Trò chơi & Luyện viết', icon: Gamepad2 },
    { id: 'quiz', label: 'Kiểm tra cuối bài', icon: CheckSquare },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Lesson Heading */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-600 transition-colors hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Quay lại danh sách bài</span>
          </button>

          <p className="mt-3 text-xs text-red-700 font-medium">
            HSK {lesson.level} · Bài {lesson.lessonNumber} · {lesson.topic}
          </p>
          <div className="mt-1 flex flex-wrap items-baseline gap-3">
            <h1 className="font-hanzi text-3xl font-semibold text-slate-900">{lesson.title}</h1>
            <span className="text-xl font-medium text-slate-700">{lesson.titleVi}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenTutor}
          className="w-fit cursor-pointer rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
        >
          Giải thích ngữ pháp bài này
        </button>
      </div>

      {/* 4 Study Tabs */}
      <div
        role="tablist"
        aria-label="Các phần học trong bài"
        className="mt-6 flex gap-1 overflow-x-auto border-b border-slate-200 pb-px"
      >
        {tabs.map((item) => {
          const Icon = item.icon;
          const isActive = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setTab(item.id)}
              className={`inline-flex cursor-pointer items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'border-red-700 text-red-800'
                  : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Tab Content */}
      <div className="mt-6 pb-12">
        {tab === 'vocab' && (
          <VocabFlashcardTab
            level={lesson.level}
            vocab={lesson.vocab}
            vocabStatus={progress.vocabStatus}
            onSetStatus={onSetVocabStatus}
          />
        )}
        {tab === 'dialogue' && <DialogueTab lesson={lesson} />}
        {tab === 'games' && (
          <GamesTab
            lesson={lesson}
            bestMatchTimeSec={progress.bestMatchTimeSec}
            onRecordMatchTime={onRecordMatchTime}
          />
        )}
        {tab === 'quiz' && (
          <QuizTab
            lesson={lesson}
            bestScore={progress.bestQuizScore}
            bestTotal={progress.bestQuizTotal}
            seenQuizIds={progress.seenQuizIds}
            onFinishQuiz={onFinishQuiz}
            onMarkSeenQuizIds={onMarkSeenQuizIds}
          />
        )}
      </div>
    </div>
  );
}
