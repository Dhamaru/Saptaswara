import { describe, expect, it } from 'vitest';
import { recommendNextLesson, type LearningPathLesson } from './learningPath';

const lessons: LearningPathLesson[] = [
  {
    id: 'stage-two',
    title: 'Raga map',
    stage: 2,
    stageTitle: 'Raga Grammar',
    ragaName: 'Yaman',
    estimatedMinutes: 5,
    href: '/library',
    cta: 'Explore',
  },
  {
    id: 'stage-one-a',
    title: 'Find Sa',
    stage: 1,
    stageTitle: 'Foundations',
    ragaName: 'Yaman',
    estimatedMinutes: 3,
    href: '/studio?lesson_id=stage-one-a',
    cta: 'Find Sa',
  },
  {
    id: 'stage-one-b',
    title: 'Sa → Re',
    stage: 1,
    stageTitle: 'Foundations',
    ragaName: 'Yaman',
    estimatedMinutes: 4,
    href: '/studio?lesson_id=stage-one-b',
    cta: 'Practice',
  },
];

describe('recommendNextLesson', () => {
  it('returns null for an empty curriculum', () => {
    expect(recommendNextLesson([], [])).toBeNull();
  });

  it('starts with the lowest-stage lesson, preserving curriculum order within a stage', () => {
    const result = recommendNextLesson(lessons, []);
    expect(result?.lesson.id).toBe('stage-one-a');
    expect(result?.kind).toBe('start');
    expect(result?.label).toBe('Start here');
    expect(result?.remaining).toBe(3);
  });

  it('continues with the first incomplete lesson without mutating input order', () => {
    const originalOrder = lessons.map((lesson) => lesson.id);
    const result = recommendNextLesson(lessons, ['stage-one-a']);

    expect(result?.lesson.id).toBe('stage-one-b');
    expect(result?.kind).toBe('continue');
    expect(result?.remaining).toBe(2);
    expect(result?.reason).toContain('1 of 2 complete');
    expect(lessons.map((lesson) => lesson.id)).toEqual(originalOrder);
  });

  it('moves to the next stage when the current stage is done', () => {
    const result = recommendNextLesson(lessons, ['stage-one-a', 'stage-one-b']);
    expect(result?.lesson.id).toBe('stage-two');
    expect(result?.kind).toBe('continue');
    expect(result?.remaining).toBe(1);
  });

  it('suggests a review lesson once everything is complete', () => {
    const result = recommendNextLesson(lessons, lessons.map((lesson) => lesson.id));
    expect(result?.kind).toBe('review');
    expect(result?.label).toBe('Keep it fresh');
    expect(result?.remaining).toBe(0);
    expect(result?.lesson.id).toBe('stage-two');
  });

  it('mentions the last practised raga only when it matches', () => {
    const matched = recommendNextLesson(lessons, ['stage-one-a'], {
      lastPracticedRaga: 'yaman',
    });
    expect(matched?.reason).toContain('Pick up Yaman');

    const unmatched = recommendNextLesson(lessons, ['stage-one-a'], {
      lastPracticedRaga: 'Bhairavi',
    });
    expect(unmatched?.reason).not.toContain('Pick up');
  });

  it('ignores unknown completed ids', () => {
    const result = recommendNextLesson(lessons, ['not-a-lesson']);
    expect(result?.lesson.id).toBe('stage-one-a');
    expect(result?.remaining).toBe(3);
  });
});
