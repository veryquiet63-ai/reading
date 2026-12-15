import { useEffect, useState } from 'react';
import { Play, Star } from 'lucide-react';
import { DEFAULT_LESSONS } from './data/khmerLessons';
import { AppMode, ReadingLesson } from './types/reading';
import { ReadingStage } from './components/ReadingStage';
import { SyllableBlender } from './components/SyllableBlender';
import { QuizGame } from './components/QuizGame';
import { LessonBuilder } from './components/LessonBuilder';

const STORAGE_KEYS = {
  completedRows: 'aan_sabay_completed_rows_v1',
  customLessons: 'aan_sabay_custom_lessons_v1',
  totalStars: 'aan_sabay_total_stars_v1',
};

const NAV_ITEMS: { id: AppMode; label: string }[] = [
  { id: 'read', label: 'អានរូបភាព' },
  { id: 'blend', label: 'ផ្គុំអក្សរ' },
  { id: 'quiz', label: 'ល្បែងរករូប' },
  { id: 'create', label: 'បង្កើតមេរៀន' },
];

export default function App() {
  const [mode, setMode] = useState<AppMode>('read');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [autoPlaySignal, setAutoPlaySignal] = useState(0);

  const [customLessons, setCustomLessons] = useState<ReadingLesson[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.customLessons);
      return saved ? (JSON.parse(saved) as ReadingLesson[]) : [];
    } catch {
      return [];
    }
  });

  const [completedRowIds, setCompletedRowIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.completedRows);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [totalStars, setTotalStars] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.totalStars);
      return saved ? Number(saved) || 0 : 0;
    } catch {
      return 0;
    }
  });

  const allLessons = [...DEFAULT_LESSONS, ...customLessons];
  const [activeLessonId, setActiveLessonId] = useState<string>(DEFAULT_LESSONS[0].id);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.customLessons, JSON.stringify(customLessons));
    } catch {
      // ignore storage quota errors
    }
  }, [customLessons]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.completedRows, JSON.stringify(completedRowIds));
    } catch {
      // ignore storage quota errors
    }
  }, [completedRowIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.totalStars, String(totalStars));
    } catch {
      // ignore storage quota errors
    }
  }, [totalStars]);

  const handleMarkRowCompleted = (rowId: string) => {
    setCompletedRowIds((prev) => {
      if (prev.includes(rowId)) return prev;
      setTotalStars((s) => s + 1);
      return [...prev, rowId];
    });
  };

  const handleResetLessonProgress = (lessonId: string) => {
    const targetLesson = allLessons.find((l) => l.id === lessonId);
    if (!targetLesson) return;
    const targetIds = new Set(targetLesson.rows.map((r) => r.id));
    setCompletedRowIds((prev) => prev.filter((id) => !targetIds.has(id)));
  };

  const handleCreateLesson = (newLesson: ReadingLesson) => {
    setCustomLessons((prev) => [...prev, newLesson]);
    setActiveLessonId(newLesson.id);
    setMode('read');
  };

  const handleDeleteCustomLesson = (lessonId: string) => {
    setCustomLessons((prev) => prev.filter((l) => l.id !== lessonId));
    if (activeLessonId === lessonId) {
      setActiveLessonId(DEFAULT_LESSONS[0].id);
    }
  };

  const handlePrimaryHeaderAction = () => {
    if (mode !== 'read') {
      setMode('read');
      window.setTimeout(() => setAutoPlaySignal((n) => n + 1), 80);
    } else {
      setAutoPlaySignal((n) => n + 1);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAF7] text-stone-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="bg-white border-b border-stone-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setMode('read');
            }}
            className="font-khmer-textbook text-xl sm:text-2xl font-bold text-[#E11D74] tracking-tight whitespace-nowrap shrink-0"
          >
            អានសប្បាយ
          </a>

          {/* Zone 2: Clean Single-line Nav Links */}
          <nav
            aria-label="ម៉ឺនុយចម្បង"
            className="flex items-center gap-4 sm:gap-7 overflow-x-auto"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`text-xs sm:text-sm font-semibold py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-pink-600 ${
                    isActive
                      ? 'border-pink-600 text-stone-950'
                      : 'border-transparent text-stone-600 hover:text-stone-950 hover:border-stone-300'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="hidden sm:flex items-center shrink-0">
            <button
              type="button"
              onClick={handlePrimaryHeaderAction}
              className="px-4 py-2 rounded-xl bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>អានតាមលំដាប់</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Learning Canvas */}
      <main id="top" className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {mode === 'read' && (
          <ReadingStage
            lessons={allLessons}
            activeLessonId={activeLessonId}
            onSelectLesson={setActiveLessonId}
            soundEnabled={soundEnabled}
            onToggleSound={() => setSoundEnabled((prev) => !prev)}
            completedRowIds={completedRowIds}
            onMarkRowCompleted={handleMarkRowCompleted}
            onResetLessonProgress={handleResetLessonProgress}
            autoPlaySignal={autoPlaySignal}
            onDeleteCustomLesson={handleDeleteCustomLesson}
          />
        )}

        {mode === 'blend' && <SyllableBlender soundEnabled={soundEnabled} />}

        {mode === 'quiz' && (
          <QuizGame
            lessons={allLessons}
            soundEnabled={soundEnabled}
            totalStars={totalStars}
            onEarnStar={() => setTotalStars((s) => s + 1)}
          />
        )}

        {mode === 'create' && (
          <LessonBuilder
            soundEnabled={soundEnabled}
            onCreateLesson={handleCreateLesson}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-stone-200 bg-white mt-auto">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-xs text-stone-500">
          <span>អានសប្បាយ · កម្មវិធីរៀនអានភាសាខ្មែរតាមរូបភាពតំណាង</span>
          <div className="flex items-center gap-2 font-semibold text-stone-700 tabular-nums">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
            <span>ផ្កាយលើកទឹកចិត្ត៖ {totalStars}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
