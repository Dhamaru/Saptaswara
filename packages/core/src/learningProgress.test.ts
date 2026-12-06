import { describe, expect, it } from 'vitest';
import {
  readCompletedLessonIds,
  readLessonProgressRows,
} from '@/lib/learningProgress';

describe('readLessonProgressRows', () => {
  it('reads the canonical { progress: [] } payload', () => {
    const rows = readLessonProgressRows({
      progress: [
        { lesson_id: 'find-sa', completed: true, best_score: 90 },
        { lesson_id: 'sa-re', completed: false },
      ],
    });

    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ lesson_id: 'find-sa', completed: true, best_score: 90 });
    expect(rows[1]).toMatchObject({ lesson_id: 'sa-re', completed: false });
  });

  it('accepts a bare array, camelCase ids, and id aliases', () => {
    const rows = readLessonProgressRows([
      { lessonId: 'sa-re-ga', completed: true },
      { id: 'guided-riyaz', completed: true },
      'reflect',
    ]);

    expect(rows.map((row) => row.lesson_id)).toEqual([
      'sa-re-ga',
      'guided-riyaz',
      'reflect',
    ]);
    expect(rows.every((row) => row.completed)).toBe(true);
  });

  it('ignores malformed entries instead of throwing', () => {
    const rows = readLessonProgressRows({
      progress: [null, 42, {}, { lesson_id: 'find-sa', completed: true }],
    });
    expect(rows).toEqual([
      { lesson_id: 'find-sa', completed: true, best_score: undefined, completed_at: undefined, updated_at: undefined },
    ]);
  });

  it('returns an empty array for degraded or non-array payloads', () => {
    expect(readLessonProgressRows({ degraded: true })).toEqual([]);
    expect(readLessonProgressRows(null)).toEqual([]);
    expect(readLessonProgressRows('nope')).toEqual([]);
  });
});

describe('readCompletedLessonIds', () => {
  it('returns only completed lesson ids', () => {
    const ids = readCompletedLessonIds({
      progress: [
        { lesson_id: 'find-sa', completed: true },
        { lesson_id: 'sa-re', completed: false },
      ],
    });
    expect([...ids]).toEqual(['find-sa']);
  });

  it('unwraps a { data: ... } envelope', () => {
    const ids = readCompletedLessonIds({
      data: { progress: [{ lesson_id: 'sa-re-ga', completed: true }] },
    });
    expect([...ids]).toEqual(['sa-re-ga']);
  });

  it('supports the legacy id-keyed map', () => {
    const ids = readCompletedLessonIds({
      'find-sa': true,
      'sa-re': { completed: true },
      'sa-re-ga': false,
    });
    expect([...ids].sort()).toEqual(['find-sa', 'sa-re']);
  });

  it('returns an empty set when degraded with no rows', () => {
    expect(readCompletedLessonIds({ degraded: true }).size).toBe(0);
    expect(readCompletedLessonIds({ progress: [] }).size).toBe(0);
  });
});
