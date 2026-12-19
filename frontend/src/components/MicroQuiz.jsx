import {
  ArrowRight,
  Award,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

const getEncouragement = (score, total) => {
  if (total === 0) return '';
  const ratio = score / total;
  if (ratio === 1) {
    return 'Amazing work! You nailed every single idea from this chapter.';
  }
  if (ratio >= 0.66) {
    return 'Great progress! You already understand most of the key ideas — give the missed one a quick glance.';
  }
  if (ratio > 0) {
    return 'Good start! Active recall helps your brain lock these ideas in. Try reviewing the chunks and retaking once.';
  }
  return "No worries at all — that's how learning clicks! Check the friendly explanations below and give it another go.";
};

export default function MicroQuiz({
  quiz = [],
  selectedAnswers = {},
  onSelectAnswer,
  onRetakeQuiz,
  onViewImpact,
  theme,
  wideSpacing = false,
}) {
  const safeQuiz = Array.isArray(quiz) ? quiz : [];
  const totalQuestions = safeQuiz.length;

  const answeredCount = safeQuiz.reduce(
    (count, _item, index) => (selectedAnswers[index] !== undefined ? count + 1 : count),
    0,
  );
  const correctCount = safeQuiz.reduce((count, item, index) => {
    const picked = selectedAnswers[index];
    return picked !== undefined && picked === item.correctIndex ? count + 1 : count;
  }, 0);

  const isComplete = totalQuestions > 0 && answeredCount === totalQuestions;
  const accuracyPercent = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

  const wideSpacingStyle = wideSpacing
    ? { letterSpacing: '0.08em', wordSpacing: '0.16em', lineHeight: 2.0 }
    : undefined;
  const textLineClass = wideSpacing ? '' : 'leading-relaxed';

  if (totalQuestions === 0) {
    return (
      <section className={`rounded-2xl border p-8 text-center ${theme.card}`}>
        <p className={`text-sm font-medium ${theme.metaText}`}>
          No practice quiz questions were generated for this material. Try uploading a slightly
          longer note or the sample chapter.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      <section
        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-4 transition-colors ${theme.card}`}
      >
        <div>
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${theme.chunkBadge}`}
            >
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Active Recall
            </span>
            <span className={`text-xs font-medium ${theme.metaText}`}>
              {answeredCount} of {totalQuestions} answered
            </span>
          </div>
          <p className={`mt-1 text-sm ${theme.uploadSubtitle}`}>
            Pick an answer to check your understanding right away with a friendly tip.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className={`text-right text-xs font-medium ${theme.metaText}`}>
            <span className={`block text-base font-bold ${theme.impactStatHighlight}`}>
              {correctCount} / {totalQuestions}
            </span>
            Score so far
          </div>
        </div>
      </section>

      {safeQuiz.map((item, qIndex) => {
        const pickedIndex = selectedAnswers[qIndex];
        const isAnswered = pickedIndex !== undefined;
        const isCorrect = isAnswered && pickedIndex === item.correctIndex;
        const options = Array.isArray(item.options) ? item.options : [];

        return (
          <article
            key={`${item.question}-${qIndex}`}
            className={`rounded-2xl border p-5 transition-colors sm:p-6 ${theme.card}`}
          >
            <div className="mb-4 flex items-start gap-3">
              <span
                aria-hidden="true"
                className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-semibold ${theme.chunkBadge}`}
              >
                Q{qIndex + 1}
              </span>
              <h2
                style={wideSpacingStyle}
                className={`text-base font-semibold sm:text-lg ${textLineClass} ${theme.chunkHeading}`}
              >
                {item.question}
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-2.5" role="group" aria-label={`Options for question ${qIndex + 1}`}>
              {options.map((optionText, optIndex) => {
                const isThisSelected = pickedIndex === optIndex;
                const isThisCorrectOption = optIndex === item.correctIndex;

                let optionClass = theme.quizOptionIdle;
                let StatusIcon = null;

                if (isAnswered) {
                  if (isThisCorrectOption) {
                    optionClass = theme.quizOptionCorrect;
                    StatusIcon = CheckCircle2;
                  } else if (isThisSelected) {
                    optionClass = theme.quizOptionWrong;
                    StatusIcon = XCircle;
                  } else {
                    optionClass = theme.quizOptionMuted;
                  }
                }

                return (
                  <button
                    key={`${qIndex}-${optIndex}`}
                    type="button"
                    disabled={isAnswered}
                    onClick={() => onSelectAnswer(qIndex, optIndex)}
                    aria-pressed={isThisSelected}
                    style={wideSpacingStyle}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 ${theme.themeFocusOutline} ${
                      isAnswered ? 'cursor-default' : 'cursor-pointer'
                    } ${textLineClass} ${optionClass}`}
                  >
                    <span className="flex min-w-0 items-start gap-3">
                      <span
                        aria-hidden="true"
                        className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-current/25 text-xs font-bold"
                      >
                        {OPTION_LETTERS[optIndex] || optIndex + 1}
                      </span>
                      <span className="min-w-0">{optionText}</span>
                    </span>
                    {StatusIcon && (
                      <StatusIcon
                        className={`h-5 w-5 shrink-0 ${
                          isThisCorrectOption ? 'text-emerald-600' : 'text-rose-500'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {isAnswered && (
              <div
                role="status"
                aria-live="polite"
                style={wideSpacingStyle}
                className={`mt-4 rounded-xl border px-4 py-3.5 text-sm ${textLineClass} ${
                  isCorrect ? theme.quizExplainCorrect : theme.quizExplainWrong
                }`}
              >
                <p className="mb-1 flex items-center gap-1.5 font-semibold">
                  {isCorrect ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                      Right answer! Nice recall.
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                      Good try — the right answer is {OPTION_LETTERS[item.correctIndex] || item.correctIndex + 1}.
                    </>
                  )}
                </p>
                <p>{item.supportiveExplanation}</p>
              </div>
            )}
          </article>
        );
      })}

      {isComplete && (
        <section
          aria-live="polite"
          className={`rounded-2xl border p-6 text-center transition-colors sm:p-8 ${theme.impactAfterCard}`}
        >
          <div
            className={`mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl ${theme.impactAfterBadge}`}
          >
            <Award className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className={`text-xl font-bold sm:text-2xl ${theme.topicTitle}`}>
            Quiz Complete: {correctCount} / {totalQuestions} ({accuracyPercent}%)
          </h2>
          <p className={`mx-auto mt-2 max-w-lg text-sm leading-relaxed ${theme.uploadSubtitle}`}>
            {getEncouragement(correctCount, totalQuestions)}
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onRetakeQuiz}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 ${theme.themeFocusOutline} ${theme.toggleOff}`}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Retake Quiz
            </button>

            <button
              type="button"
              onClick={onViewImpact}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 ${theme.themeFocusOutline} ${theme.submitButton}`}
            >
              View Before vs. After Impact
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
