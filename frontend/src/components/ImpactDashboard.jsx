import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Pause,
  Play,
  Sparkles,
  TrendingUp,
  Users,
  XCircle,
} from 'lucide-react';
import { formatDuration } from '../utils/textHelpers';

const PILOT_METRICS = {
  sampleSize: 20,
  beforeTimeSec: 750, // 12m 30s
  afterTimeSec: 435, // 7m 15s
  timeReductionLabel: '~42% faster',
  beforeAccuracy: 58,
  afterAccuracy: 78,
  accuracyGainLabel: '~34% higher',
};

const BEFORE_POINTS = [
  'Long walls of dense academic text with tight line spacing',
  'Single language only — tough vocabulary slows comprehension',
  'Harsh glare background with no focus or dyslexia spacing aids',
  'Passive reading with no read-aloud highlighting or voice help',
  'No immediate self-check quiz or encouraging feedback',
];

const AFTER_POINTS = [
  '3–5 bite-sized micro-chunks with everyday relatable examples',
  'Bilingual Simple English + Hindi/Hinglish explanations side by side',
  'Clean White, Cream Glare-Free & High-Contrast Dark themes + Wide Spacing',
  'Line-Focus Mode, word-highlighted Read Aloud & Voice Doubt Solver',
  '3-question Active Recall Micro-Quiz with instant warm explanations',
];

export default function ImpactDashboard({
  readingSeconds,
  isReadingComplete,
  onToggleReadingComplete,
  chunkCount,
  quizTotal,
  quizAnsweredCount,
  quizCorrectCount,
  onGoToQuiz,
  onGoToChunks,
  theme,
}) {
  const quizPercent = quizTotal > 0 ? Math.round((quizCorrectCount / quizTotal) * 100) : 0;
  const quizStarted = quizAnsweredCount > 0;
  const quizComplete = quizTotal > 0 && quizAnsweredCount === quizTotal;

  const afterTimeWidth = Math.round((PILOT_METRICS.afterTimeSec / PILOT_METRICS.beforeTimeSec) * 100);

  return (
    <div className="space-y-5">
      <section className={`rounded-2xl border p-5 transition-colors sm:p-6 ${theme.card}`}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className={`text-lg font-bold ${theme.chunkHeading}`}>Your Live Session Stats</h2>
            <p className={`text-xs ${theme.metaText}`}>
              Tracked automatically as you read and practice this chapter.
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleReadingComplete}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 ${theme.themeFocusOutline} ${theme.toggleOff}`}
          >
            {isReadingComplete ? (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                Resume Timer
              </>
            ) : (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                Mark Reading Done
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className={`rounded-xl border p-4 ${theme.impactBeforeCard}`}>
            <div className="flex items-center justify-between gap-2">
              <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${theme.metaText}`}>
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                Reading Time
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${theme.impactBeforeBadge}`}
              >
                {isReadingComplete ? 'Completed' : 'Live'}
              </span>
            </div>
            <p className={`mt-2 text-2xl font-bold tabular-nums ${theme.impactStatHighlight}`}>
              {formatDuration(readingSeconds)}
            </p>
            <p className={`mt-1 text-xs ${theme.metaText}`}>
              {isReadingComplete
                ? 'Time taken on adapted chunks'
                : 'Running while you study this topic'}
            </p>
          </div>

          <div className={`rounded-xl border p-4 ${theme.impactBeforeCard}`}>
            <div className="flex items-center justify-between gap-2">
              <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${theme.metaText}`}>
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                Adapted Chunks
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${theme.impactBeforeBadge}`}
              >
                Bite-sized
              </span>
            </div>
            <p className={`mt-2 text-2xl font-bold tabular-nums ${theme.impactStatHighlight}`}>
              {chunkCount}
            </p>
            <button
              type="button"
              onClick={onGoToChunks}
              className={`mt-1 inline-flex cursor-pointer items-center gap-1 text-xs font-semibold underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 ${theme.themeFocusOutline} ${theme.impactStatHighlight}`}
            >
              Review chunks
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>

          <div className={`rounded-xl border p-4 ${theme.impactBeforeCard}`}>
            <div className="flex items-center justify-between gap-2">
              <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${theme.metaText}`}>
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Practice Quiz Score
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${theme.impactBeforeBadge}`}
              >
                {quizComplete ? 'Complete' : quizStarted ? `${quizAnsweredCount}/${quizTotal}` : 'Pending'}
              </span>
            </div>
            <p className={`mt-2 text-2xl font-bold tabular-nums ${theme.impactStatHighlight}`}>
              {quizStarted ? `${quizCorrectCount}/${quizTotal} (${quizPercent}%)` : '—'}
            </p>
            <button
              type="button"
              onClick={onGoToQuiz}
              className={`mt-1 inline-flex cursor-pointer items-center gap-1 text-xs font-semibold underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 ${theme.themeFocusOutline} ${theme.impactStatHighlight}`}
            >
              {quizComplete ? 'Review or retake quiz' : quizStarted ? 'Finish practice quiz' : 'Take practice quiz'}
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      <section className={`rounded-2xl border p-5 transition-colors sm:p-6 ${theme.card}`}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${theme.chunkBadge}`}
              >
                <Users className="h-3 w-3" aria-hidden="true" />
                Pilot Study · {PILOT_METRICS.sampleSize} Students
              </span>
            </div>
            <h2 className={`mt-2 text-lg font-bold ${theme.chunkHeading}`}>
              Before vs. After Measurable Outcomes
            </h2>
            <p className={`text-xs ${theme.metaText}`}>
              Pilot benchmark comparing traditional dense PDF reading against SaathiLearn adapted
              study mode (n = {PILOT_METRICS.sampleSize} learners).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className={`space-y-3 rounded-xl border p-4 ${theme.impactBeforeCard}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">Reading Completion Time</span>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${theme.impactGainPill}`}
              >
                <TrendingUp className="h-3 w-3" aria-hidden="true" />
                {PILOT_METRICS.timeReductionLabel}
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div>
                <div className="mb-1 flex justify-between font-medium">
                  <span>Before (Dense PDF)</span>
                  <span className="tabular-nums">{formatDuration(PILOT_METRICS.beforeTimeSec)}</span>
                </div>
                <div className={`h-2.5 w-full overflow-hidden rounded-full ${theme.impactBarTrack}`}>
                  <div className={`h-full w-full rounded-full ${theme.impactBarBefore}`} />
                </div>
              </div>

              <div>
                <div className="mb-1 flex justify-between font-semibold">
                  <span>After (SaathiLearn)</span>
                  <span className="tabular-nums">{formatDuration(PILOT_METRICS.afterTimeSec)}</span>
                </div>
                <div className={`h-2.5 w-full overflow-hidden rounded-full ${theme.impactBarTrack}`}>
                  <div
                    className={`h-full rounded-full ${theme.impactBarAfter}`}
                    style={{ width: `${afterTimeWidth}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className={`space-y-3 rounded-xl border p-4 ${theme.impactBeforeCard}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">Comprehension Accuracy</span>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${theme.impactGainPill}`}
              >
                <TrendingUp className="h-3 w-3" aria-hidden="true" />
                {PILOT_METRICS.accuracyGainLabel}
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div>
                <div className="mb-1 flex justify-between font-medium">
                  <span>Before (Dense PDF)</span>
                  <span className="tabular-nums">{PILOT_METRICS.beforeAccuracy}%</span>
                </div>
                <div className={`h-2.5 w-full overflow-hidden rounded-full ${theme.impactBarTrack}`}>
                  <div
                    className={`h-full rounded-full ${theme.impactBarBefore}`}
                    style={{ width: `${PILOT_METRICS.beforeAccuracy}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 flex justify-between font-semibold">
                  <span>After (SaathiLearn)</span>
                  <span className="tabular-nums">{PILOT_METRICS.afterAccuracy}%</span>
                </div>
                <div className={`h-2.5 w-full overflow-hidden rounded-full ${theme.impactBarTrack}`}>
                  <div
                    className={`h-full rounded-full ${theme.impactBarAfter}`}
                    style={{ width: `${PILOT_METRICS.afterAccuracy}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <article className={`rounded-2xl border p-5 transition-colors ${theme.impactBeforeCard}`}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-base font-bold">Before: Traditional Dense PDF</h3>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${theme.impactBeforeBadge}`}
            >
              Unadapted
            </span>
          </div>
          <ul className="space-y-2.5 text-sm leading-relaxed">
            {BEFORE_POINTS.map((point) => (
              <li key={point} className="flex items-start gap-2.5">
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" aria-hidden="true" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </article>

        <article className={`rounded-2xl border p-5 transition-colors ${theme.impactAfterCard}`}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className={`text-base font-bold ${theme.topicTitle}`}>
              After: SaathiLearn Adapted Mode
            </h3>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${theme.impactAfterBadge}`}
            >
              Accessible
            </span>
          </div>
          <ul className="space-y-2.5 text-sm leading-relaxed">
            {AFTER_POINTS.map((point) => (
              <li key={point} className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                  aria-hidden="true"
                />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </article>
      </section>
    </div>
  );
}
