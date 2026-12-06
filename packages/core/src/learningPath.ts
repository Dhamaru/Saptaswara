/**
 * Deterministic next-lesson guidance for the learning loop.
 *
 * Pure: no network calls, no clock, no AI. The same lessons + completed set
 * always produce the same recommendation. This keeps the "Continue learning"
 * card useful even when the user has not practised recently.
 */

export interface LearningPathLesson {
  id: string;
  title: string;
  stage: number;
  stageTitle: string;
  ragaName: string;
  estimatedMinutes: number;
  href: string;
  cta: string;
}

export type LearningRecommendationKind = 'start' | 'continue' | 'review';

export interface LearningRecommendation<
  T extends LearningPathLesson = LearningPathLesson,
> {
  /** The lesson the learner should open next. */
  lesson: T;
  kind: LearningRecommendationKind;
  /** Short card heading, e.g. "Continue learning". */
  label: string;
  /** One or two deterministic sentences explaining the choice. */
  reason: string;
  /** How many lessons are still incomplete (0 when reviewing). */
  remaining: number;
}

export interface RecommendNextLessonOptions {
  /** Most recently practised raga, used only to personalise the reason text. */
  lastPracticedRaga?: string | null;
}

function normaliseRaga(value: string | null | undefined): string {
  return (value ?? '').trim().toLowerCase();
}

/**
 * Picks the first incomplete lesson in curriculum order. When every lesson is
 * complete it suggests the final lesson as a low-pressure review instead of
 * returning null, so the learner always has a next step.
 */
export function recommendNextLesson<T extends LearningPathLesson>(
  lessons: readonly T[],
  completedLessonIds: Iterable<string>,
  options: RecommendNextLessonOptions = {}
): LearningRecommendation<T> | null {
  if (lessons.length === 0) return null;

  const completed = new Set(completedLessonIds);
  // Copy before sorting so the caller's curriculum order is never mutated.
  const ordered = [...lessons].sort((a, b) => a.stage - b.stage);
  const completedCount = ordered.filter((lesson) => completed.has(lesson.id)).length;
  const remaining = ordered.length - completedCount;

  if (remaining === 0) {
    const review = ordered[ordered.length - 1];
    return {
      lesson: review,
      kind: 'review',
      label: 'Keep it fresh',
      reason: `All ${ordered.length} lessons are complete. Revisit ${review.title} whenever you want a relaxed refresher.`,
      remaining: 0,
    };
  }

  const next = ordered.find((lesson) => !completed.has(lesson.id)) as T;
  const stageLessons = ordered.filter((lesson) => lesson.stage === next.stage);
  const stageDone = stageLessons.filter((lesson) => completed.has(lesson.id)).length;
  const kind: LearningRecommendationKind = completedCount === 0 ? 'start' : 'continue';
  const label = kind === 'start' ? 'Start here' : 'Continue learning';

  const ragaNote =
    next.ragaName &&
    normaliseRaga(options.lastPracticedRaga) === normaliseRaga(next.ragaName)
      ? ` Pick up ${next.ragaName} where you left off.`
      : '';

  const reason =
    kind === 'start'
      ? `Stage ${next.stage} · ${next.stageTitle}. About ${next.estimatedMinutes} minutes to begin.`
      : `Stage ${next.stage} · ${next.stageTitle} — ${stageDone} of ${stageLessons.length} complete in this stage.${ragaNote}`;

  return { lesson: next, kind, label, reason, remaining };
}
