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
  Layers,
} from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { useReadingStore } from '../store/readingStore';
import { getStoryByIdAsync, useReadingStories } from '../data/reading/loader';
import ReadingPractice from '../components/reading/ReadingPractice';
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
  const library = '/reading?view=stories';
  const originals = Boolean(storyId) || searchParams.get('view') === 'stories';
  const initialShowQuiz = searchParams.get('quiz') === 'true';

  const { user } = useAuthStore();
  const isAuthenticated = !!user;
  const { studyLevel, unlocked, isUnlocked } = useStudyLevel();

  // Only stories the user has unlocked are ever listed or counted, lazy-loaded per level.
  const {
    stories: availableStories,
    loading: storiesLoading,
    error: storiesError,
    retry: retryStories,
  } = useReadingStories(originals ? unlocked : []);

  const [resolvedStory, setResolvedStory] = useState(null);
  const [resolvingStory, setResolvingStory] = useState(Boolean(storyId));
  const [lookupError, setLookupError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLookupError(false);
    if (!originals || !storyId) {
      setResolvedStory(null);
      setResolvingStory(false);
      return;
    }
    const localHit = availableStories.find((s) => s.id === storyId);
    if (localHit) {
      setResolvedStory(localHit);
      setResolvingStory(false);
      return;
    }
    setResolvedStory(null);
    setResolvingStory(true);
    getStoryByIdAsync(storyId)
      .then((found) => {
        if (active) setResolvedStory(found);
      })
      .catch(() => {
        if (active) setLookupError(true);
      })
      .finally(() => {
        if (active) setResolvingStory(false);
      });
    return () => {
      active = false;
    };
  }, [storyId, availableStories, originals, attempt]);

  const { progressMap, loading, loadAllProgress } = useReadingStore();
  const [pickedLevel, setSelectedLevel] = useState('ALL');
  // 'ALL' means every unlocked level; a stale pick of a locked level falls back to it.
  const selectedLevel = pickedLevel === 'ALL' || unlocked.includes(pickedLevel) ? pickedLevel : 'ALL';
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
      const matchLevel = selectedLevel === 'ALL' || s.level === selectedLevel;
      if (!matchLevel) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.trim().toLowerCase();
      return (
        s.title.toLowerCase().includes(q) ||
        s.englishTitle.toLowerCase().includes(q) ||
        (s.description && s.description.toLowerCase().includes(q))
      );
    });
  }, [availableStories, selectedLevel, searchQuery]);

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

  const levelCounts = useMemo(() => {
    const counts = { ALL: availableStories.length };
    for (const lvl of unlocked) {
      counts[lvl] = availableStories.filter((s) => s.level === lvl).length;
    }
    return counts;
  }, [availableStories, unlocked]);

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

  if (!originals && !storiesError) {
    const practiceLevel = selectedLevel === 'ALL' ? studyLevel : selectedLevel;
    return (
      <ReadingPractice
        key={`${practiceLevel}:${user?.id || 'guest'}`}
        owner={user?.id}
        level={practiceLevel}
        unlocked={unlocked}
        onSelectLevel={setSelectedLevel}
        openLibrary={() => navigate(library)}
      />
    );
  }

  // Compact header bar shown only while reading an individual full story
  const storyViewBar = (
    <div className="max-w-5xl mx-auto px-4 pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface/80 px-4 py-2.5 text-xs text-muted-foreground">
        <span>Original stories · May include advanced Japanese.</span>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 font-semibold text-teal-600 dark:text-teal-400 hover:underline py-1 cursor-pointer"
          onClick={() => navigate('/reading')}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Back to level practice</span>
        </button>
      </div>
    </div>
  );

  // If a specific story is requested via route or selection
  if (storyId) {
    const story =
      (resolvedStory?.id === storyId && resolvedStory) ||
      availableStories.find((s) => s.id === storyId) ||
      null;

    if (!story && (storiesLoading || resolvingStory)) {
      return (
        <div className="max-w-4xl mx-auto px-4 py-16 text-center text-sm text-muted-foreground">
          Loading story...
        </div>
      );
    }

    if (!story && lookupError) {
      return (
        <section className="card p-6 max-w-2xl mx-auto my-8" role="alert">
          <p>Could not load this story. Check your connection and try again.</p>
          <button className="p-3 underline" onClick={() => setAttempt((value) => value + 1)}>
            Retry
          </button>
          <button className="p-3 underline" onClick={() => navigate(library)}>
            Back to library
          </button>
        </section>
      );
    }

    if (!story) {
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
            onClick={() => navigate(library)}
            className="px-6 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
          >
            {t('common.back', 'Back to Library')}
          </button>
        </div>
      );
    }

    if (!isUnlocked(story.level)) {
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
            onClick={() => navigate(library)}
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
        {storyViewBar}
        <StoryReader
          key={story.id}
          story={story}
          initialProgress={storyProgress}
          initialShowQuiz={initialShowQuiz}
          onBack={() => navigate(library)}
        />
      </>
    );
  }

  const completedCount = Object.values(progressMap).filter((p) => p?.status === 'completed').length;

  return (
    <div className="max-w-5xl mx-auto px-1 sm:px-6 py-2 sm:py-6 space-y-5 sm:space-y-6">
      <SEO
        title="Japanese Graded Readers (多読 Tadoku)"
        description="Read curated Japanese graded stories across your unlocked JLPT levels with toggleable furigana, pitch accent audio, vocabulary lookups, and comprehension quizzes."
        path="/reading"
      />

      <ReadingStudioHeader
        mode="stories"
        level={studyLevel}
        unlocked={unlocked}
        selectedLevel={selectedLevel}
        onSelectLevel={setSelectedLevel}
        levelCounts={levelCounts}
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
