import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const read = (relative) => {
  const full = path.join(root, relative)
  return fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : ''
}
const learnPage = read('apps/web/app/learn/page.tsx')
const navbar = read('apps/web/components/Navbar.tsx')
const curriculum = read('apps/web/lib/curriculum.ts')
const sessionsApi = read('apps/web/app/api/practice/sessions/route.ts')
const progressApi = read('apps/web/app/api/learn/progress/route.ts')
const library = read('apps/web/app/library/page.tsx')
const riyazPage = read('apps/web/app/riyaz/page.tsx')
const profilePage = read('apps/web/app/profile/page.tsx')
const beginnerLesson = read('apps/web/components/BeginnerLesson.tsx')
const learningPath = read('packages/core/src/learningPath.ts')

const checks = [
  ['/learn page exists', learnPage.includes('Learn, step by step.') && learnPage.includes("'/api/learn/progress'") && learnPage.includes("'/api/practice/sessions?limit=5'")],
  ['Learn nav link exists', navbar.includes("name: 'Learn', href: '/learn', title: 'Learn — beginner curriculum'")],
  ['curriculum file exists', curriculum.includes('export const CURRICULUM_STAGES') && curriculum.includes('export const CURRICULUM_LESSONS')],
  ['practice sessions API exists', sessionsApi.length > 0],
  ['learn progress API exists', progressApi.length > 0],
  ['library has Practise this raga CTA', library.includes('Practise this raga') && library.includes('/riyaz?raga_name=')],
  ['deterministic next-lesson helper exists', learningPath.includes('export function recommendNextLesson')],
  ['learn hub shows next-lesson guidance', learnPage.includes('recommendNextLesson') && learnPage.includes('data-testid="next-lesson-card"')],
  ['profile shows next-lesson guidance', profilePage.includes('recommendNextLesson') && profilePage.includes('data-testid="profile-next-lesson"')],
  ['guided riyaz link carries lesson context', curriculum.includes('lesson_id=guided-riyaz')],
  ['riyaz reads and sends lesson context', riyazPage.includes("searchParams.get('lesson_id')") && riyazPage.includes('lessonId: lessonIdForWrite') && riyazPage.includes('stage: stageForWrite')],
  ['foundation steps persist to lesson progress', beginnerLesson.includes("'/api/learn/progress'") && beginnerLesson.includes('BEGINNER_LESSON_IDS')],
]
const failed = checks.filter(([, ok]) => !ok)
for (const [label, ok] of checks) console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`)
if (failed.length) process.exitCode = 1
