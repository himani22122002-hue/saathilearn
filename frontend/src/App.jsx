import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, Loader2, Sparkles } from 'lucide-react';
import AccessibilityToolbar from './components/AccessibilityToolbar';
import ChunkCard from './components/ChunkCard';
import ThemeSwitcher from './components/ThemeSwitcher';
import UploadScreen from './components/UploadScreen';
import VoiceDoubt from './components/VoiceDoubt';
import {
  findWordIndexAtChar,
  isAllowedFile,
  tokenizeForSpeech,
} from './utils/textHelpers';
import { READER_THEMES } from './utils/themes';

const API_URL = 'http://localhost:5000/api/process-material';

const SAMPLE_CHAPTER = `Photosynthesis: How Plants Make Their Own Food

Unlike humans and animals, green plants do not eat food from outside—they cook their own food using sunlight, water, and carbon dioxide. This process is called photosynthesis and mainly happens inside tiny green factories in leaf cells called chloroplasts.

Inside each chloroplast is a green pigment called chlorophyll, which acts like a solar panel and traps energy from sunlight. At the same time, roots absorb water (H2O) from the soil, and tiny pores on the underside of leaves called stomata take in carbon dioxide (CO2) from the air.

Using the trapped sunlight energy, the plant converts water and carbon dioxide into glucose (a simple sugar that feeds the plant) and releases oxygen (O2) back into the air as a helpful byproduct. That oxygen is the exact air humans and animals need to breathe and survive.`;

export default function App() {
  const [selectedFile, setSelectedFile] = useState(null);
  const [rawText, setRawText] = useState('');
  const [language, setLanguage] = useState('Hinglish');
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const [themeId, setThemeId] = useState('white');
  const [wideSpacing, setWideSpacing] = useState(false);
  const [lineFocus, setLineFocus] = useState(false);
  const [focusedChunkIndex, setFocusedChunkIndex] = useState(0);

  const [speakingChunkIndex, setSpeakingChunkIndex] = useState(null);
  const [activeWordIndex, setActiveWordIndex] = useState(-1);

  const fileInputRef = useRef(null);
  const textAreaRef = useRef(null);
  const voiceDoubtRef = useRef(null);
  const speechSessionRef = useRef(0);
  const fallbackTimerRef = useRef(null);
  const utteranceRef = useRef(null);

  const speechSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  const clearFallbackTimer = useCallback(() => {
    if (fallbackTimerRef.current) {
      clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
  }, []);

  const stopSpeech = useCallback(() => {
    speechSessionRef.current += 1;
    clearFallbackTimer();
    utteranceRef.current = null;
    if (speechSupported) {
      window.speechSynthesis.cancel();
    }
    setSpeakingChunkIndex(null);
    setActiveWordIndex(-1);
  }, [clearFallbackTimer, speechSupported]);

  useEffect(() => () => stopSpeech(), [stopSpeech]);

  const handleToggleReadAloud = useCallback(
    (chunkIndex, text) => {
      if (!speechSupported || !text) return;

      const wasSpeakingSameChunk = speakingChunkIndex === chunkIndex;
      voiceDoubtRef.current?.stopSpeech();
      stopSpeech();

      if (wasSpeakingSameChunk) {
        return;
      }

      const tokens = tokenizeForSpeech(text);
      const wordTokens = tokens.filter((token) => token.isWord);
      if (wordTokens.length === 0) return;

      const sessionId = speechSessionRef.current;
      let boundarySeen = false;

      const scheduleFallbackWord = (wordIdx) => {
        if (speechSessionRef.current !== sessionId || boundarySeen) return;
        if (wordIdx >= wordTokens.length) return;

        setActiveWordIndex(wordIdx);
        const wordLength = wordTokens[wordIdx].text.length;
        const estimatedMs = Math.max(240, Math.min(680, wordLength * 58 + 140));
        fallbackTimerRef.current = setTimeout(() => {
          scheduleFallbackWord(wordIdx + 1);
        }, estimatedMs);
      };

      const startFallbackIfSilent = () => {
        clearFallbackTimer();
        fallbackTimerRef.current = setTimeout(() => {
          if (speechSessionRef.current === sessionId && !boundarySeen) {
            scheduleFallbackWord(1);
          }
        }, 550);
      };

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = 0.95;

      utterance.onstart = () => {
        if (speechSessionRef.current !== sessionId) return;
        startFallbackIfSilent();
      };

      utterance.onboundary = (event) => {
        if (speechSessionRef.current !== sessionId) return;
        if (event.name && event.name !== 'word') return;
        boundarySeen = true;
        clearFallbackTimer();
        const wordIdx = findWordIndexAtChar(tokens, event.charIndex);
        if (wordIdx >= 0) {
          setActiveWordIndex(wordIdx);
        }
      };

      utterance.onend = () => {
        if (speechSessionRef.current !== sessionId) return;
        clearFallbackTimer();
        utteranceRef.current = null;
        setSpeakingChunkIndex(null);
        setActiveWordIndex(-1);
      };

      utterance.onerror = () => {
        if (speechSessionRef.current !== sessionId) return;
        clearFallbackTimer();
        utteranceRef.current = null;
        setSpeakingChunkIndex(null);
        setActiveWordIndex(-1);
      };

      utteranceRef.current = utterance;
      setSpeakingChunkIndex(chunkIndex);
      setActiveWordIndex(0);
      startFallbackIfSilent();
      window.speechSynthesis.speak(utterance);
    },
    [clearFallbackTimer, speakingChunkIndex, speechSupported, stopSpeech],
  );

  const handleFileSelect = (file) => {
    if (!file) return;
    if (!isAllowedFile(file)) {
      setError('Unsupported file type. Please choose a PDF or an image (PNG, JPG, WebP).');
      return;
    }
    setError('');
    setSelectedFile(file);
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleLoadSample = () => {
    setError('');
    handleRemoveFile();
    setRawText(SAMPLE_CHAPTER);
    textAreaRef.current?.focus();
  };

  const handleResetToUpload = () => {
    voiceDoubtRef.current?.stopAll();
    stopSpeech();
    setResult(null);
    setError('');
    setFocusedChunkIndex(0);
  };

  const handleToggleLineFocus = () => {
    setLineFocus((prev) => {
      const next = !prev;
      if (next && result?.chunks?.length) {
        setFocusedChunkIndex((current) =>
          current >= 0 && current < result.chunks.length ? current : 0,
        );
      }
      return next;
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const trimmedText = rawText.trim();

    if (!selectedFile && !trimmedText) {
      setError('Please upload a PDF/image, paste some text, or load the sample chapter first.');
      return;
    }

    stopSpeech();
    setError('');
    setIsLoading(true);

    try {
      let response;
      if (selectedFile) {
        const formData = new FormData();
        formData.append('file', selectedFile);
        formData.append('language', language);
        if (trimmedText) {
          formData.append('rawText', trimmedText);
        }
        response = await fetch(API_URL, {
          method: 'POST',
          body: formData,
        });
      } else {
        response = await fetch(API_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rawText: trimmedText, language }),
        });
      }

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        const message =
          data?.error ||
          data?.details ||
          `Server responded with status ${response.status}. Please try again.`;
        throw new Error(message);
      }

      if (!data || !Array.isArray(data.chunks)) {
        throw new Error('Received an unexpected response format from the server.');
      }

      setFocusedChunkIndex(0);
      setResult(data);
    } catch (err) {
      setError(
        err?.message ||
          'Could not connect to the SaathiLearn backend at http://localhost:5000. Make sure the server is running.',
      );
    } finally {
      setIsLoading(false);
    }
  };

  const isReaderView = Boolean(result && !isLoading);
  const activeTheme = READER_THEMES[themeId] || READER_THEMES.white;
  const canSubmit = Boolean(selectedFile || rawText.trim()) && !isLoading;

  const chapterContext = useMemo(() => {
    if (!result) return null;
    return {
      topicTitle: result.topicTitle,
      chunks: (result.chunks || []).map((chunk) => ({
        heading: chunk.heading,
        summary: chunk.englishSimple,
      })),
    };
  }, [result]);

  return (
    <div className={`min-h-screen transition-colors duration-200 ${activeTheme.page}`}>
      <header
        className={`border-b backdrop-blur-sm transition-colors duration-200 ${activeTheme.header}`}
      >
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex flex-wrap items-center gap-3 sm:gap-5">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
                <BookOpen className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <span className={`block text-lg font-bold tracking-tight ${activeTheme.brandTitle}`}>
                  SaathiLearn
                </span>
                <span className={`block text-xs ${activeTheme.brandSubtitle}`}>
                  Bite-sized study companion
                </span>
              </div>
            </div>

            <ThemeSwitcher themeId={themeId} onThemeChange={setThemeId} theme={activeTheme} />
          </div>

          {isReaderView && (
            <button
              type="button"
              onClick={handleResetToUpload}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium shadow-2xs transition focus-visible:outline-2 focus-visible:outline-offset-2 ${activeTheme.backButton}`}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back / Upload New
            </button>
          )}
        </div>
      </header>

      <main
        className={`mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10 ${isReaderView ? 'pb-24 sm:pb-28' : ''}`}
      >
        {isLoading ? (
          <section
            aria-live="polite"
            className={`mx-auto max-w-2xl rounded-2xl border p-8 text-center transition-colors sm:p-10 ${activeTheme.loadingCard}`}
          >
            <div
              className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl ${activeTheme.loadingIconBg}`}
            >
              <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />
            </div>
            <h1 className={`text-xl font-semibold ${activeTheme.loadingHeading}`}>
              Breaking your notes into simple chunks...
            </h1>
            <p className={`mt-2 text-sm leading-relaxed ${activeTheme.loadingBody}`}>
              SaathiLearn is reading your material and creating clear explanations with everyday
              examples in <span className={`font-medium ${activeTheme.loadingAccent}`}>{language}</span>.
            </p>
            <div className="mt-6 space-y-3 text-left" aria-hidden="true">
              <div className={`h-4 w-3/4 animate-pulse rounded-md ${activeTheme.loadingSkeleton}`} />
              <div className={`h-4 w-full animate-pulse rounded-md ${activeTheme.loadingSkeleton}`} />
              <div className={`h-4 w-5/6 animate-pulse rounded-md ${activeTheme.loadingSkeleton}`} />
            </div>
          </section>
        ) : isReaderView ? (
          <div className="space-y-5">
            <div
              className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-6 shadow-xs transition-colors ${activeTheme.topicCard}`}
            >
              <div>
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${activeTheme.topicBadge}`}
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    {language}
                  </span>
                  <span className={`text-xs font-medium ${activeTheme.metaText}`}>
                    {result.chunks.length} micro-chunks
                  </span>
                </div>
                <h1
                  className={`text-2xl font-bold tracking-tight sm:text-3xl ${activeTheme.topicTitle}`}
                >
                  {result.topicTitle}
                </h1>
              </div>

              <button
                type="button"
                onClick={handleResetToUpload}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 sm:hidden ${activeTheme.backButton}`}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back / Upload New
              </button>
            </div>

            <AccessibilityToolbar
              wideSpacing={wideSpacing}
              onToggleWideSpacing={() => setWideSpacing((prev) => !prev)}
              lineFocus={lineFocus}
              onToggleLineFocus={handleToggleLineFocus}
              theme={activeTheme}
            />

            {lineFocus && (
              <p
                role="status"
                className={`rounded-xl border px-3.5 py-2 text-xs font-medium ${activeTheme.focusHint}`}
              >
                Line-Focus Mode is on — click any card to bring that idea into focus (showing chunk{' '}
                {focusedChunkIndex + 1} of {result.chunks.length}).
              </p>
            )}

            <div className="space-y-5">
              {result.chunks.map((chunk, index) => (
                <ChunkCard
                  key={chunk.id || index}
                  chunk={chunk}
                  index={index}
                  theme={activeTheme}
                  wideSpacing={wideSpacing}
                  lineFocus={lineFocus}
                  isFocused={focusedChunkIndex === index}
                  onSelectChunk={() => setFocusedChunkIndex(index)}
                  isSpeaking={speakingChunkIndex === index}
                  activeWordIndex={speakingChunkIndex === index ? activeWordIndex : -1}
                  speechSupported={speechSupported}
                  onToggleReadAloud={handleToggleReadAloud}
                />
              ))}
            </div>

            <VoiceDoubt
              ref={voiceDoubtRef}
              context={chapterContext}
              language={language}
              theme={activeTheme}
              onBeforeSpeak={stopSpeech}
            />
          </div>
        ) : (
          <UploadScreen
            theme={activeTheme}
            error={error}
            selectedFile={selectedFile}
            rawText={rawText}
            language={language}
            isDragging={isDragging}
            canSubmit={canSubmit}
            fileInputRef={fileInputRef}
            textAreaRef={textAreaRef}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFileSelect(e.dataTransfer.files?.[0]);
            }}
            onFileSelect={handleFileSelect}
            onRemoveFile={handleRemoveFile}
            onLoadSample={handleLoadSample}
            onRawTextChange={(val) => {
              setRawText(val);
              if (error) setError('');
            }}
            onLanguageChange={setLanguage}
            onSubmit={handleSubmit}
          />
        )}
      </main>
    </div>
  );
}
