import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import {
  Loader2,
  MessageCircleQuestion,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Square,
  X,
} from 'lucide-react';

const ASK_DOUBT_API_URL = 'http://localhost:5000/api/ask-doubt';

const SPEECH_LANG_MAP = {
  Hindi: 'hi-IN',
  Hinglish: 'en-IN',
  English: 'en-US',
};

const getSpeechLang = (language) => SPEECH_LANG_MAP[language] || 'en-IN';

const getSpeechRecognitionConstructor = () => {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
};

const pickBestVoice = (targetLang) => {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices?.() || [];
  if (voices.length === 0) return null;

  const lowerTarget = targetLang.toLowerCase();
  const baseLang = lowerTarget.split('-')[0];

  return (
    voices.find((voice) => voice.lang?.toLowerCase() === lowerTarget) ||
    voices.find((voice) => voice.lang?.toLowerCase().startsWith(baseLang)) ||
    null
  );
};

const formatRecognitionError = (code) => {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone access was blocked. Please allow mic permission or type your doubt below.';
    case 'no-speech':
      return "Didn't catch your question. Tap the mic to try again, or type it below.";
    case 'audio-capture':
      return 'No microphone was found on this device. You can type your doubt instead.';
    case 'network':
      return 'Voice recognition needs an internet connection. Please type your doubt below.';
    default:
      return 'Could not hear clearly. Please try again or type your doubt below.';
  }
};

const VoiceDoubt = forwardRef(function VoiceDoubt(
  { context, language, theme, onBeforeSpeak },
  ref,
) {
  const [isOpen, setIsOpen] = useState(false);
  const [questionInput, setQuestionInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [lastQuestion, setLastQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);

  const recognitionRef = useRef(null);
  const utteranceRef = useRef(null);
  const speechSessionRef = useRef(0);
  const shouldAutoSubmitRef = useRef(false);
  const finalTranscriptRef = useRef('');
  const latestTranscriptRef = useRef('');
  const inputRef = useRef(null);

  const recognitionSupported = Boolean(getSpeechRecognitionConstructor());
  const speechSynthesisSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  const stopReplySpeech = useCallback(() => {
    speechSessionRef.current += 1;
    utteranceRef.current = null;
    if (speechSynthesisSupported) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, [speechSynthesisSupported]);

  const stopListening = useCallback(({ autoSubmit = false } = {}) => {
    shouldAutoSubmitRef.current = autoSubmit;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        recognitionRef.current = null;
        setIsListening(false);
      }
    } else {
      setIsListening(false);
    }
  }, []);

  const abortListening = useCallback(() => {
    shouldAutoSubmitRef.current = false;
    finalTranscriptRef.current = '';
    latestTranscriptRef.current = '';
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore abort errors when recognition already ended.
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      stopSpeech: stopReplySpeech,
      stopAll: () => {
        abortListening();
        stopReplySpeech();
      },
    }),
    [abortListening, stopReplySpeech],
  );

  useEffect(
    () => () => {
      shouldAutoSubmitRef.current = false;
      speechSessionRef.current += 1;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors.
        }
        recognitionRef.current = null;
      }
      utteranceRef.current = null;
    },
    [],
  );

  const speakAnswer = useCallback(
    (text) => {
      if (!speechSynthesisSupported || !text) return;

      onBeforeSpeak?.();
      stopReplySpeech();

      const sessionId = speechSessionRef.current;
      const targetLang = getSpeechLang(language);
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = targetLang;
      utterance.rate = 0.95;

      const matchedVoice = pickBestVoice(targetLang);
      if (matchedVoice) {
        utterance.voice = matchedVoice;
      }

      utterance.onend = () => {
        if (speechSessionRef.current !== sessionId) return;
        utteranceRef.current = null;
        setIsSpeaking(false);
      };

      utterance.onerror = () => {
        if (speechSessionRef.current !== sessionId) return;
        utteranceRef.current = null;
        setIsSpeaking(false);
      };

      utteranceRef.current = utterance;
      setIsSpeaking(true);
      window.speechSynthesis.speak(utterance);
    },
    [language, onBeforeSpeak, speechSynthesisSupported, stopReplySpeech],
  );

  const submitDoubt = useCallback(
    async (rawQuestion) => {
      const trimmed = rawQuestion.trim();
      if (!trimmed) {
        setError('Please ask or type a question first.');
        return;
      }

      onBeforeSpeak?.();
      stopReplySpeech();
      setError('');
      setIsSubmitting(true);
      setLastQuestion(trimmed);
      setQuestionInput(trimmed);

      try {
        const response = await fetch(ASK_DOUBT_API_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            doubt: trimmed,
            context,
            language,
          }),
        });

        const data = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(
            data?.error ||
              data?.details ||
              `Server responded with status ${response.status}. Please try again.`,
          );
        }

        const reply = typeof data?.answer === 'string' ? data.answer.trim() : '';
        if (!reply) {
          throw new Error('Received an empty answer from the server. Please try again.');
        }

        setAnswer(reply);
        setQuestionInput('');
        speakAnswer(reply);
      } catch (err) {
        setError(
          err?.message ||
            'Could not reach the SaathiLearn backend at http://localhost:5000. Make sure the server is running.',
        );
      } finally {
        setIsSubmitting(false);
      }
    },
    [context, language, onBeforeSpeak, speakAnswer, stopReplySpeech],
  );

  const handleToggleMic = () => {
    if (!recognitionSupported || isSubmitting) return;

    if (isListening) {
      stopListening({ autoSubmit: true });
      return;
    }

    const RecognitionCtor = getSpeechRecognitionConstructor();
    if (!RecognitionCtor) return;

    onBeforeSpeak?.();
    stopReplySpeech();
    setError('');
    finalTranscriptRef.current = '';
    latestTranscriptRef.current = '';
    shouldAutoSubmitRef.current = true;

    const recognition = new RecognitionCtor();
    recognition.lang = getSpeechLang(language);
    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event) => {
      let finals = '';
      let interims = '';
      for (let i = 0; i < event.results.length; i += 1) {
        const transcript = event.results[i][0]?.transcript || '';
        if (event.results[i].isFinal) {
          finals += transcript;
        } else {
          interims += transcript;
        }
      }
      finalTranscriptRef.current = finals.trim();
      const combined = `${finals} ${interims}`.trim();
      latestTranscriptRef.current = combined;
      if (combined) {
        setQuestionInput(combined);
      }
    };

    recognition.onerror = (event) => {
      if (event.error === 'aborted') {
        shouldAutoSubmitRef.current = false;
        return;
      }
      shouldAutoSubmitRef.current = false;
      setError(formatRecognitionError(event.error));
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      setIsListening(false);
      const captured = (finalTranscriptRef.current || latestTranscriptRef.current).trim();
      const autoSubmit = shouldAutoSubmitRef.current;
      shouldAutoSubmitRef.current = false;
      finalTranscriptRef.current = '';
      latestTranscriptRef.current = '';

      if (autoSubmit && captured) {
        submitDoubt(captured);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      shouldAutoSubmitRef.current = false;
      setIsListening(false);
      setError('Could not start voice input. Please try again or type your doubt below.');
    }
  };

  const handleOpenPanel = () => {
    setIsOpen(true);
    setTimeout(() => {
      inputRef.current?.focus();
    }, 0);
  };

  const handleClosePanel = () => {
    abortListening();
    stopReplySpeech();
    setIsOpen(false);
  };

  const handleFormSubmit = (event) => {
    event.preventDefault();
    if (isListening) {
      abortListening();
    }
    submitDoubt(questionInput);
  };

  const handleReplayOrStop = () => {
    if (isSpeaking) {
      stopReplySpeech();
    } else if (answer) {
      speakAnswer(answer);
    }
  };

  return (
    <div className="fixed right-4 bottom-4 z-30 flex flex-col items-end gap-3 sm:right-6 sm:bottom-6">
      {isOpen && (
        <section
          role="dialog"
          aria-modal="false"
          aria-label="Ask a Doubt"
          className={`flex max-h-[80vh] w-[min(calc(100vw-2rem),26rem)] flex-col overflow-hidden rounded-2xl border transition-colors ${theme.doubtPanel}`}
        >
          <div
            className={`flex items-start justify-between gap-3 border-b px-4 py-3 ${theme.doubtHeaderBorder}`}
          >
            <div className="flex items-center gap-2.5">
              <span
                className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${theme.chunkBadge}`}
              >
                <MessageCircleQuestion className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className={`text-sm font-semibold ${theme.doubtHeading}`}>Ask a Doubt</h2>
                <p className={`text-xs ${theme.doubtSubtitle}`}>
                  Speak or type in {language}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleClosePanel}
              aria-label="Close Ask a Doubt panel"
              className={`cursor-pointer rounded-lg p-1.5 transition focus-visible:outline-2 focus-visible:outline-offset-2 ${theme.doubtCloseBtn}`}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-3 overflow-y-auto p-4">
            {isListening && (
              <div
                role="status"
                aria-live="polite"
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium ${theme.doubtListeningBanner}`}
              >
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-rose-500"
                />
                <span>Listening in {language}... tap the mic when done.</span>
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleToggleMic}
                disabled={!recognitionSupported || isSubmitting}
                aria-pressed={isListening}
                aria-label={
                  !recognitionSupported
                    ? 'Voice input is not supported in this browser'
                    : isListening
                      ? 'Stop listening and ask'
                      : `Speak your doubt in ${language}`
                }
                title={
                  !recognitionSupported
                    ? 'Voice input is not supported in this browser — type your doubt instead.'
                    : isListening
                      ? 'Stop listening'
                      : `Speak your doubt (${language})`
                }
                className={`inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
                  isListening ? theme.doubtMicListening : theme.doubtMicIdle
                }`}
              >
                {isListening ? (
                  <MicOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Mic className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              <input
                ref={inputRef}
                type="text"
                value={questionInput}
                onChange={(e) => {
                  setQuestionInput(e.target.value);
                  if (error) setError('');
                }}
                placeholder={
                  isListening ? 'Listening...' : `Ask a question about this topic...`
                }
                disabled={isSubmitting}
                aria-label="Type your doubt"
                className={`h-10 min-w-0 flex-1 rounded-xl border px-3 text-sm transition-colors focus:ring-2 focus:outline-none disabled:opacity-60 ${theme.doubtInput}`}
              />

              <button
                type="submit"
                disabled={isSubmitting || !questionInput.trim()}
                className={`inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed ${theme.doubtAskBtn}`}
              >
                {isSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Ask</span>
              </button>
            </form>

            {!recognitionSupported && (
              <p className={`text-xs ${theme.doubtSubtitle}`}>
                Voice input isn&apos;t available in this browser, so you can type your doubt above.
              </p>
            )}

            {error && (
              <div
                role="alert"
                className={`rounded-xl border px-3 py-2.5 text-xs font-medium ${theme.uploadError}`}
              >
                {error}
              </div>
            )}

            {isSubmitting && (
              <div
                role="status"
                aria-live="polite"
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-3 text-xs font-medium ${theme.doubtAnswerCard}`}
              >
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                <span>Thinking of a simple explanation...</span>
              </div>
            )}

            {!isSubmitting && answer && (
              <article
                aria-live="polite"
                className={`space-y-2.5 rounded-xl border p-3.5 ${theme.doubtAnswerCard}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-semibold tracking-wide uppercase ${theme.doubtAnswerLabel}`}
                  >
                    Saathi&apos;s Answer
                  </span>
                  <button
                    type="button"
                    onClick={handleReplayOrStop}
                    disabled={!speechSynthesisSupported}
                    aria-pressed={isSpeaking}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
                      isSpeaking ? theme.speakButtonActive : theme.speakButtonIdle
                    }`}
                  >
                    {isSpeaking ? (
                      <>
                        <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                        Stop
                      </>
                    ) : (
                      <>
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        Replay
                      </>
                    )}
                  </button>
                </div>

                {lastQuestion && (
                  <p className={`text-xs italic ${theme.doubtQuestionEcho}`}>
                    &ldquo;{lastQuestion}&rdquo;
                  </p>
                )}

                <p className="text-sm leading-relaxed">{answer}</p>
              </article>
            )}
          </div>
        </section>
      )}

      <button
        type="button"
        onClick={isOpen ? handleClosePanel : handleOpenPanel}
        aria-expanded={isOpen}
        className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 ${theme.doubtFab}`}
      >
        {isOpen ? (
          <>
            <X className="h-4 w-4" aria-hidden="true" />
            Close Doubt Solver
          </>
        ) : (
          <>
            <MessageCircleQuestion className="h-5 w-5" aria-hidden="true" />
            Ask a Doubt
          </>
        )}
      </button>
    </div>
  );
});

export default VoiceDoubt;
