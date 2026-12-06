'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { audioEngine } from '@/lib/audio'
import { swaraToFrequency } from '@/lib/musicalMath'
import { BEGINNER_LESSON_IDS } from '@/lib/curriculum'
import { readCompletedLessonIds } from '@/lib/learningProgress'
import { createClient } from '@/lib/supabase/client'

type NoteEvent = { note: string; id: number } | null

interface BeginnerLessonProps {
  playedNote: NoteEvent
  isStarted: boolean
}

const EXERCISES = [
  { title: 'Find Sa', notes: ['Sa'], hint: 'Sa is your home note. Play it once.' },
  { title: 'Sa → Re', notes: ['Sa', 'Re'], hint: 'Play Sa, then Re.' },
  { title: 'Sa → Re → Ga', notes: ['Sa', 'Re', 'Ga'], hint: 'Build your first three-note phrase.' },
]

export function BeginnerLesson({ playedNote, isStarted }: BeginnerLessonProps) {
  const searchParams = useSearchParams()
  const requestedLessonId = searchParams.get('lesson_id')

  const [exerciseIndex, setExerciseIndex] = useState(0)
  const [progress, setProgress] = useState(0)
  const [status, setStatus] = useState<'idle' | 'listening' | 'correct' | 'try-again'>('idle')
  const [lastEventId, setLastEventId] = useState(-1)
  const [completedLessons, setCompletedLessons] = useState<Set<string>>(new Set())
  const [savingLesson, setSavingLesson] = useState<string | null>(null)
  const [saveNote, setSaveNote] = useState<string | null>(null)
  const [saveDegraded, setSaveDegraded] = useState(false)
  const savingRef = useRef<Set<string>>(new Set())

  const exercise = EXERCISES[exerciseIndex]
  const lessonId = BEGINNER_LESSON_IDS[exerciseIndex]
  const lessonDone = Boolean(lessonId && completedLessons.has(lessonId))

  const expected = useMemo(() => exercise.notes[progress], [exercise, progress])

  // Deep link from /learn: /studio?lesson_id=sa-re opens that exercise.
  useEffect(() => {
    if (!requestedLessonId) return
    const index = (BEGINNER_LESSON_IDS as readonly string[]).indexOf(requestedLessonId)
    if (index < 0) return
    setExerciseIndex(index)
    setProgress(0)
    setStatus('idle')
  }, [requestedLessonId])

  // Load previously completed foundation steps. Failure is silent: the lesson
  // still works locally if progress storage or auth is unavailable.
  useEffect(() => {
    let active = true
    async function loadProgress() {
      try {
        const supabase = createClient()
        const { data: { session } } = await supabase.auth.getSession()
        const headers: Record<string, string> = {}
        if (session?.access_token) headers.Authorization = `Bearer ${session.access_token}`
        const res = await fetch('/api/learn/progress', { headers })
        if (!res.ok) return
        const json = await res.json().catch(() => null)
        if (active) setCompletedLessons(readCompletedLessonIds(json))
      } catch {
        // Progress is a side-car; ignore.
      }
    }
    loadProgress()
    return () => { active = false }
  }, [])

  const markLessonComplete = useCallback(async (id: string) => {
    if (!id || completedLessons.has(id) || savingRef.current.has(id)) return
    savingRef.current.add(id)
    setSavingLesson(id)
    setSaveNote(null)
    try {
      const supabase = createClient()
      const { data: { session } } = await supabase.auth.getSession()
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (session?.access_token) headers.Authorization = `Bearer ${session.access_token}`

      const res = await fetch('/api/learn/progress', {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ lessonId: id, completed: true }),
      })
      const json = await res.json().catch(() => null)

      if (!res.ok) {
        if (json?.degraded === true) {
          setSaveDegraded(true)
          setCompletedLessons(prev => new Set(prev).add(id))
          return
        }
        throw new Error(`Lesson save failed: ${res.status}`)
      }

      setCompletedLessons(prev => new Set(prev).add(id))
    } catch (err) {
      console.error('Failed to save beginner lesson progress:', err)
      setSaveNote('Could not sync this step — your practice still counts on this device.')
    } finally {
      savingRef.current.delete(id)
      setSavingLesson(null)
    }
  }, [completedLessons])

  useEffect(() => {
    if (!playedNote || playedNote.id === lastEventId) return
    setLastEventId(playedNote.id)
    const received = playedNote.note.replace(/[\^'.]/g, '').trim()
    if (received !== expected) {
      setStatus('try-again')
      return
    }

    const nextProgress = progress + 1
    if (nextProgress >= exercise.notes.length) {
      setProgress(nextProgress)
      setStatus('correct')
      if (lessonId) markLessonComplete(lessonId)
    } else {
      setProgress(nextProgress)
      setStatus('listening')
    }
  }, [playedNote, lastEventId, expected, progress, exercise, lessonId, markLessonComplete])

  const reset = (index = exerciseIndex) => {
    setExerciseIndex(index)
    setProgress(0)
    setStatus('idle')
  }

  const playSequence = async (notes: string[]) => {
    if (!isStarted) return
    for (const note of notes) {
      audioEngine?.playSwara(swaraToFrequency(note), '8n', undefined, 0.8)
      await new Promise(resolve => setTimeout(resolve, 460))
    }
  }

  const statusText = status === 'correct'
    ? 'Wonderful — you completed this exercise.'
    : status === 'try-again'
      ? `Try ${expected} next. The keyboard will show you the note names.`
      : status === 'listening'
        ? `Good. Now play ${expected}.`
        : exercise.hint

  return (
    <section data-testid="beginner-lesson" className="p-5 rounded-3xl bg-primary/5 border border-primary/20">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-primary/70 font-bold">Start here · interactive lesson</div>
          <h3 className="mt-1 text-xl font-display text-on-surface">{exercise.title}</h3>
          <p className="mt-1 text-sm text-on-surface-variant/70">{statusText}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            {lessonDone ? (
              <span data-testid="lesson-saved" className="font-mono text-[8px] uppercase tracking-widest text-secondary">
                ✓ Saved to your learning path
              </span>
            ) : savingLesson === lessonId ? (
              <span className="font-mono text-[8px] uppercase tracking-widest text-on-surface-variant/40">Saving…</span>
            ) : null}
            {saveDegraded && (
              <span className="font-mono text-[8px] uppercase tracking-widest text-tertiary/70">
                Progress sync unavailable — kept for this visit.
              </span>
            )}
            {saveNote && (
              <span role="status" className="font-mono text-[8px] uppercase tracking-widest text-tertiary/70">
                {saveNote}
              </span>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          <button data-testid="lesson-show-me" onClick={() => playSequence(exercise.notes)} disabled={!isStarted} className="px-3 py-2 rounded-xl border border-primary/30 text-primary font-mono text-[9px] uppercase tracking-wider disabled:opacity-30">Show me</button>
          <button data-testid="lesson-play-with-me" onClick={() => playSequence(exercise.notes)} disabled={!isStarted} className="px-3 py-2 rounded-xl bg-primary/15 text-primary font-mono text-[9px] uppercase tracking-wider disabled:opacity-30">Play with me</button>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2">
        {exercise.notes.map((note, index) => (
          <span key={note} className={`px-3 py-1.5 rounded-lg border font-mono text-xs ${index < progress ? 'bg-secondary/15 border-secondary/30 text-secondary' : index === progress ? 'bg-primary/15 border-primary/30 text-primary' : 'border-outline-variant/20 text-on-surface-variant/40'}`}>{note}</span>
        ))}
        <span className="ml-auto font-mono text-[9px] uppercase tracking-wider text-on-surface-variant/40">{progress}/{exercise.notes.length}</span>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {EXERCISES.map((item, index) => (
          <button key={item.title} onClick={() => reset(index)} className={`px-2.5 py-1.5 rounded-lg font-mono text-[8px] uppercase tracking-wider ${index === exerciseIndex ? 'bg-on-surface/10 text-on-surface' : 'text-on-surface-variant/40 hover:text-on-surface'}`}>
            {completedLessons.has(BEGINNER_LESSON_IDS[index]) ? '✓ ' : ''}{index + 1}. {item.title}
          </button>
        ))}
        <button onClick={() => reset()} className="ml-auto px-2.5 py-1.5 rounded-lg font-mono text-[8px] uppercase tracking-wider text-on-surface-variant/50 hover:text-on-surface">Reset</button>
      </div>
    </section>
  )
}
