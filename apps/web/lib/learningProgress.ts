/**
 * Shared, defensive readers for lesson-progress API payloads.
 *
 * The learning-loop tables are additive and may be absent in an environment,
 * so every caller must tolerate `{ progress: [] }`, `{ degraded: true }`, a
 * bare array, or a legacy id-keyed map without throwing.
 */

export interface LessonProgressRow {
  lesson_id: string
  completed: boolean
  best_score?: number
  completed_at?: string | null
  updated_at?: string
}

function unwrapPayload(payload: unknown): unknown {
  return (payload as { data?: unknown } | null)?.data ?? payload
}

function progressRows(payload: unknown): unknown {
  const data = unwrapPayload(payload)
  const record = data && typeof data === 'object' ? (data as Record<string, unknown>) : {}
  return record.progress ?? record.lessons ?? record.completed_lessons ?? record.completedLessons ?? data
}

function readString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined
}

/**
 * Response-envelope keys that are never lesson ids. Guards the legacy
 * id-keyed fallback against reading things like `{ degraded: true }` as a
 * completed lesson named "degraded".
 */
const ENVELOPE_KEYS = new Set([
  'data',
  'degraded',
  'error',
  'message',
  'sessions',
  'progress',
  'lessons',
  'completed_lessons',
  'completedLessons',
])

export function readLessonProgressRows(payload: unknown): LessonProgressRow[] {
  const rows = progressRows(payload)
  if (!Array.isArray(rows)) return []

  const parsed: LessonProgressRow[] = []
  for (const row of rows) {
    if (typeof row === 'string') {
      parsed.push({ lesson_id: row, completed: true })
      continue
    }
    if (!row || typeof row !== 'object') continue

    const item = row as Record<string, unknown>
    const lessonId = readString(item.lesson_id) ?? readString(item.lessonId) ?? readString(item.id)
    if (!lessonId) continue

    parsed.push({
      lesson_id: lessonId,
      completed: item.completed === true,
      best_score: typeof item.best_score === 'number' ? item.best_score : undefined,
      completed_at:
        item.completed_at === null ? null : readString(item.completed_at),
      updated_at: readString(item.updated_at),
    })
  }
  return parsed
}

export function readCompletedLessonIds(payload: unknown): Set<string> {
  const rows = readLessonProgressRows(payload)
  if (rows.length > 0) {
    return new Set(rows.filter(row => row.completed).map(row => row.lesson_id))
  }

  // Legacy fallback: a plain object keyed by lesson id.
  const raw = progressRows(payload)
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const completed = new Set<string>()
    for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
      if (ENVELOPE_KEYS.has(id)) continue
      if (
        value === true ||
        (value && typeof value === 'object' && (value as Record<string, unknown>).completed === true)
      ) {
        completed.add(id)
      }
    }
    return completed
  }

  return new Set()
}
