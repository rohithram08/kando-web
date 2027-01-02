// src/pages/ReadingPage.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Graded Japanese Reading Page — Graded Reader (多読 Tadoku)
// Curated Graded Stories across unlocked JLPT levels + interactive practice path
// ─────────────────────────────────────────────────────────────────────────────

import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import {
  BookOpen,
  AlertCircle,
  Search,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { useReadingStore } from '../store/readingStore';
import { inferLevelFromStoryId, useReadingStories } from '../data/reading/loader';
import ReadingStudioHeader from '../components/reading/ReadingStudioHeader';
import ReadingZigZagPath from '../components/reading/ReadingZigZagPath';
import { usePathFocus } from '../components/reading/readerNavigation';
import StoryCard, { storyStars } from '../components/reading/StoryCard';
import StoryReader from '../components/reading/StoryReader';
import { useI18n } from '../i18n';
import { useStudyLevel } from '../hooks/useStudyLevel';
import { unlockedRangeLabel } from '../utils/levelAccess';
import SEO from '../components/common/SEO';

const STORIES_PER_PAGE = 12;

export default function ReadingPage() {
  const { t } = useI18n();
  const { storyId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const initialShowQuiz = searchParams.get('quiz') === 'true';

  const { user } = useAuthStore();
  const isAuthenticated = !!user;
  const { studyLevel, unlocked, isUnlocked } = useStudyLevel();

  const [pickedLevel, setSelectedLevel] = useState(null);
  const linkedLevel = storyId ? inferLevelFromStoryId(storyId) : null;
  const selectedLevel = linkedLevel && isUnlocked(linkedLevel)
    ? linkedLevel : unlocked.includes(pickedLevel) ? pickedLevel : studyLevel;
  const locked = linkedLevel && !isUnlocked(linkedLevel);
  const {
    stories, loading: storiesLoading, error: storiesError, retry: retryStories,
  } = useReadingStories(locked ? [] : [selectedLevel]);
  // Suppress any previous level's response while switching or after a demotion.
  const availableStories = useMemo(() => stories.filter(s =>
    s.level === selectedLevel && s.published !== false), [stories, selectedLevel]);
  const { progressMap, loading, loadAllProgress } = useReadingStore();
  function backToStories() {
    setSelectedLevel(selectedLevel);
    navigate('/reading');
  }
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const { path, pending } = usePathFocus();
  const [progressLoaded, setProgressLoaded] = useState(false);

  useEffect(() => {
    let mounted = true;
    loadAllProgress(isAuthenticated, user?.id).finally(() => {
      if (mounted) setProgressLoaded(true);
    });
    return () => {
      mounted = false;
    };
  }, [isAuthenticated, user?.id, loadAllProgress]);

  // Reset page when filter or search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedLevel, searchQuery]);

  // ── Library Overview Filtering & Pagination ──
  const filteredStories = useMemo(() => {
    return availableStories.filter((s) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.trim().toLowerCase();
      return (
        s.title.toLowerCase().includes(q) ||
        s.englishTitle.toLowerCase().includes(q) ||
        (s.description && s.description.toLowerCase().includes(q))
      );
    });
  }, [availableStories, searchQuery]);

  const totalPages = Math.ceil(filteredStories.length / STORIES_PER_PAGE) || 1;
  function turnPage(step) {
    const next = currentPage + step;
    if (next < 1 || next > totalPages) return;
    pending.current = step > 0 ? 0 : -1;
    setCurrentPage(next);
  }
  const paginatedStories = useMemo(() => {
    const start = (currentPage - 1) * STORIES_PER_PAGE;
    return filteredStories.slice(start, start + STORIES_PER_PAGE);
  }, [filteredStories, currentPage]);

  const { earnedStoryStars, nextStory } = useMemo(() => {
    let starsSum = 0;
    let recommended = null;
    for (const s of filteredStories) {
      const rec = progressMap[s.id];
      starsSum += storyStars(rec);
      if (!recommended && rec?.status === 'in_progress') {
        recommended = s;
      }
    }
    if (!recommended) {
      recommended = filteredStories.find((s) => progressMap[s.id]?.status !== 'completed') || filteredStories[0] || null;
    }
    return { earnedStoryStars: starsSum, nextStory: recommended };
  }, [filteredStories, progressMap]);

  // If a specific story is requested via route or selection
  if (storyId) {
    const story = availableStories.find(s => s.id === storyId);
    if (!locked && !story && storiesLoading) {
      return (
        <div className="max-w-4xl mx-auto px-4 py-16 text-center text-sm text-muted-foreground">
          Loading story...
        </div>
      );
    }

    if (!locked && !story && storiesError) {
      return (
        <section className="card p-6 max-w-2xl mx-auto my-8" role="alert">
          <p>Could not load this story. Check your connection and try again.</p>
          <button className="p-3 underline" onClick={retryStories}>
            Retry
          </button>
          <button className="p-3 underline" onClick={backToStories}>
            Back to library
          </button>
        </section>
      );
    }

    if (!locked && !story) {
      return (
        <div className="max-w-4xl mx-auto px-4 py-16 text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400">
            <AlertCircle className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-2">
            {t('reading.story_not_found', 'Story Not Found')}
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
            {t('reading.story_not_found_desc', 'The requested reading text could not be located.')}
          </p>
          <button
            onClick={backToStories}
            className="px-6 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
          >
            {t('common.back', 'Back to Library')}
          </button>
        </div>
      );
    }

    if (locked || !story || !isUnlocked(story.level)) {
      return (
        <div className="max-w-4xl mx-auto px-4 py-16 text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400">
            <AlertCircle className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-2">
            {t('reading.story_locked', 'Not unlocked yet')}
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
            {t(
              'reading.story_locked_desc',
              'This story is above your current level. Keep studying and it will open up.',
            )}
          </p>
          <button
            onClick={backToStories}
            className="px-6 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
          >
            {t('common.back', 'Back to Library')}
          </button>
        </div>
      );
    }

    if (!progressLoaded && loading && !progressMap[story.id]) {
      return (
        <div className="max-w-4xl mx-auto px-4 py-20 text-center">
          <div className="w-8 h-8 border-3 border-teal-500/30 border-t-teal-600 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
            {t('common.loading', 'Loading reading progress...')}
          </p>
        </div>
      );
    }

    const storyProgress = progressMap[story.id] || {
      storyId: story.id,
      status: 'not_started',
      lastSentenceIndex: 0,
      quizScore: null,
    };

    return (
      <>
        <SEO
          title={story ? `${story.title} (${story.level}) - Graded Reader` : 'Graded Reader Story'}
          description={
            story
              ? story.description ||
                `Read "${story.title}" (${story.level}) in Japanese with native audio, furigana, and comprehension checks.`
              : 'Read Japanese stories.'
          }
          path={`/reading/${storyId}`}
        />
        <StoryReader
          key={story.id}
          story={story}
          initialProgress={storyProgress}
          initialShowQuiz={initialShowQuiz}
          onBack={backToStories}
        />
      </>
    );
  }

  const completedCount = availableStories.filter(s => progressMap[s.id]?.status === 'completed').length;

  return (
    <div className="max-w-5xl mx-auto px-1 sm:px-6 py-2 sm:py-6 space-y-5 sm:space-y-6">
      <SEO
        title="Japanese Graded Readers (多読 Tadoku)"
        description="Read curated Japanese graded stories across your unlocked JLPT levels with toggleable furigana, pitch accent audio, vocabulary lookups, and comprehension quizzes."
        path="/reading"
      />

      <ReadingStudioHeader
        level={selectedLevel}
        unlocked={unlocked}
        onSelectLevel={setSelectedLevel}
        starsEarned={earnedStoryStars}
        starsTotal={filteredStories.length * 3}
        completedLabel={`${completedCount} mastered`}
        onBackToPractice={() => navigate('/reading')}
        onContinueNext={nextStory ? () => navigate(`/reading/${nextStory.id}`) : undefined}
        continueLabel={
          nextStory
            ? progressMap[nextStory.id]?.status === 'in_progress'
              ? 'Continue story'
              : 'Read next story'
            : undefined
        }
      />

      {/* ── Stats & Search Controls ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3 flex-1">
          <div className="min-w-0 px-3.5 py-3 rounded-2xl border border-border bg-surface shadow-2xs">
            <span className="block truncate text-2xs sm:text-xs text-muted-foreground">
              {t('reading.all_stories', 'Available Stories')}
            </span>
            <div className="text-lg font-bold text-foreground mt-0.5 tabular-nums">
              {availableStories.length}
            </div>
          </div>
          <div className="min-w-0 px-3.5 py-3 rounded-2xl border border-border bg-surface shadow-2xs">
            <span className="block truncate text-2xs sm:text-xs text-muted-foreground">
              {t('common.mastered', 'Mastered Stories')}
            </span>
            <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">
              {completedCount}
            </div>
          </div>
          <div className="min-w-0 px-3.5 py-3 rounded-2xl border border-border bg-surface shadow-2xs">
            <span className="block truncate text-2xs sm:text-xs text-muted-foreground">
              {t('common.your_levels', 'Your levels')}
            </span>
            <div className="text-lg font-bold text-teal-600 dark:text-teal-400 mt-0.5">
              {unlockedRangeLabel(studyLevel)}
            </div>
          </div>
        </div>

        <div className="relative w-full md:w-72 shrink-0">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search stories"
            placeholder={t('reading.search_placeholder', 'Search stories, titles...')}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-surface text-xs text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-teal-500/25 focus:border-teal-500 transition-all"
          />
        </div>
      </div>

      {/* ── Interactive Zig-Zag Joint Story Trail ── */}
      {storiesLoading ? (
        <p role="status" className="py-12 text-center text-sm text-muted-foreground">
          Loading stories…
        </p>
      ) : storiesError && paginatedStories.length === 0 ? (
        <div
          role="alert"
          className="text-center py-16 px-4 border border-dashed border-red-200 dark:border-red-900/50 rounded-2xl"
        >
          <BookOpen className="w-10 h-10 mx-auto text-red-400 mb-2 opacity-70" />
          <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">
            {t('reading.load_error_title', 'Could not load reading stories')}
          </p>
          <p className="text-xs text-gray-500 mt-1">
            {t('reading.load_error_hint', 'Please check your connection and try again.')}
          </p>
          <button
            type="button"
            onClick={retryStories}
            className="mt-4 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            {t('reading.retry', 'Retry')}
          </button>
        </div>
      ) : paginatedStories.length === 0 ? (
        <div className="text-center py-16 px-4 border border-dashed border-border rounded-2xl">
          <BookOpen className="w-10 h-10 mx-auto text-muted-foreground mb-2 opacity-50" />
          <p className="text-sm font-semibold text-foreground">
            {t('reading.no_match_title', 'No stories match your filter')}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {t('reading.no_match_hint', 'Try choosing a different level or clearing the search query.')}
          </p>
        </div>
      ) : (
        <ReadingZigZagPath pathRef={path} onTurn={turnPage}>
          <p className="sr-only">One star for completion, two for 60%, three for 90%.</p>
          {paginatedStories.map((story, index) => (
            <StoryCard
              number={(currentPage - 1) * STORIES_PER_PAGE + index + 1}
              index={index}
              isNextUp={story.id === nextStory?.id}
              key={story.id}
              story={story}
              progress={progressMap[story.id]}
              onSelect={(id) => {
                pending.current = index;
                navigate(`/reading/${id}`);
              }}
            />
          ))}
        </ReadingZigZagPath>
      )}

      {/* ── Pagination Controls ── */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-4 border-t border-border">
          <span className="text-xs text-muted-foreground tabular-nums">
            Showing {(currentPage - 1) * STORIES_PER_PAGE + 1}–
            {Math.min(currentPage * STORIES_PER_PAGE, filteredStories.length)} of{' '}
            {filteredStories.length} stories
          </span>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              disabled={currentPage === 1}
              aria-label="Previous story page"
              onClick={() => turnPage(-1)}
              className={`p-2 rounded-lg border text-xs font-semibold flex items-center transition-colors ${
                currentPage === 1
                  ? 'border-border text-muted-foreground/40 cursor-not-allowed'
                  : 'border-border text-foreground hover:bg-muted cursor-pointer'
              }`}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <span aria-live="polite" className="text-xs font-semibold text-foreground px-2 tabular-nums">
              Page {currentPage} of {totalPages}
            </span>

            <button
              type="button"
              disabled={currentPage === totalPages}
              aria-label="Next story page"
              onClick={() => turnPage(1)}
              className={`p-2 rounded-lg border text-xs font-semibold flex items-center transition-colors ${
                currentPage === totalPages
                  ? 'border-border text-muted-foreground/40 cursor-not-allowed'
                  : 'border-border text-foreground hover:bg-muted cursor-pointer'
              }`}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Guest Notice */}
      {!isAuthenticated && (
        <div className="mt-8 p-4 rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 text-xs text-amber-800 dark:text-amber-300 flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>
            You are reading as a guest. Your reading position and quiz completion will be saved in
            your browser, but sign in to earn XP and sync across devices.
          </span>
        </div>
      )}
    </div>
  );
}
