import { useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  FileText,
  Image as ImageIcon,
  Lightbulb,
  Loader2,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';

const API_URL = 'http://localhost:5000/api/process-material';

const LANGUAGE_OPTIONS = [
  {
    value: 'Hinglish',
    label: 'Hinglish',
    hint: 'Simple English + conversational Hindi',
  },
  {
    value: 'Hindi',
    label: 'Hindi',
    hint: 'सरल और आसान हिंदी में',
  },
  {
    value: 'English',
    label: 'English',
    hint: 'Clear, beginner-friendly English',
  },
];

const SAMPLE_CHAPTER = `Photosynthesis: How Plants Make Their Own Food

Unlike humans and animals, green plants do not eat food from outside—they cook their own food using sunlight, water, and carbon dioxide. This process is called photosynthesis and mainly happens inside tiny green factories in leaf cells called chloroplasts.

Inside each chloroplast is a green pigment called chlorophyll, which acts like a solar panel and traps energy from sunlight. At the same time, roots absorb water (H2O) from the soil, and tiny pores on the underside of leaves called stomata take in carbon dioxide (CO2) from the air.

Using the trapped sunlight energy, the plant converts water and carbon dioxide into glucose (a simple sugar that feeds the plant) and releases oxygen (O2) back into the air as a helpful byproduct. That oxygen is the exact air humans and animals need to breathe and survive.`;

const formatFileSize = (bytes) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const isAllowedFile = (file) =>
  Boolean(file && (file.type === 'application/pdf' || file.type.startsWith('image/')));

const parseKeyTerm = (item) => {
  if (item && typeof item === 'object') {
    const term = String(item.term || item.name || item.title || '').trim();
    const meaning = String(item.meaning || item.definition || item.explanation || '').trim();
    return { term, meaning };
  }

  const raw = String(item || '').trim();
  const separatorMatch = raw.match(/^([^:—-]+?)\s*(?:—|:|-)\s+(.+)$/);
  if (separatorMatch) {
    return {
      term: separatorMatch[1].trim(),
      meaning: separatorMatch[2].trim(),
    };
  }

  return { term: raw, meaning: '' };
};

const findSentenceWithTerm = (text, term) => {
  if (!text || !term) return '';
  const sentences = text.split(/(?<=[.!?।])\s+/);
  const lowerTerm = term.toLowerCase();
  const exactMatch = sentences.find((sentence) => sentence.toLowerCase().includes(lowerTerm));
  if (exactMatch) return exactMatch.trim();

  const words = lowerTerm.split(/\s+/).filter((w) => w.length > 3);
  if (words.length === 0) return '';
  const partialMatch = sentences.find((sentence) =>
    words.some((word) => sentence.toLowerCase().includes(word)),
  );
  return partialMatch ? partialMatch.trim() : '';
};

const resolveTermMeaning = (chunk, parsedTerm) => {
  if (parsedTerm.meaning) return parsedTerm.meaning;

  const fromEnglish = findSentenceWithTerm(chunk.englishSimple, parsedTerm.term);
  if (fromEnglish) return fromEnglish;

  const fromExample = findSentenceWithTerm(chunk.everydayExample, parsedTerm.term);
  if (fromExample) return fromExample;

  const fromHindi = findSentenceWithTerm(chunk.hindiHinglish, parsedTerm.term);
  if (fromHindi) return fromHindi;

  return `"${parsedTerm.term}" is a core concept introduced in "${chunk.heading}".`;
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function HighlightedText({ text, activeTerm }) {
  if (!text) return null;
  const cleanTerm = activeTerm?.trim();
  if (!cleanTerm) return text;

  const regex = new RegExp(`(${escapeRegex(cleanTerm)})`, 'gi');
  const parts = text.split(regex);

  return parts.map((part, index) =>
    index % 2 === 1 ? (
      <mark
        key={`${part}-${index}`}
        className="rounded bg-amber-200/80 px-1 py-0.5 font-medium text-slate-900"
      >
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

function ChunkCard({ chunk, index }) {
  const [selectedTermIndex, setSelectedTermIndex] = useState(null);
  const keyTerms = Array.isArray(chunk.keyTerms) ? chunk.keyTerms.map(parseKeyTerm) : [];
  const activeParsedTerm =
    selectedTermIndex !== null && keyTerms[selectedTermIndex]
      ? keyTerms[selectedTermIndex]
      : null;

  const handleTermClick = (termIndex) => {
    setSelectedTermIndex((prev) => (prev === termIndex ? null : termIndex));
  };

  return (
    <article
      className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-7"
      aria-labelledby={`chunk-heading-${chunk.id || index}`}
    >
      <div className="mb-4 flex items-start gap-3">
        <span
          aria-hidden="true"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-sm font-semibold text-indigo-700"
        >
          {String(index + 1).padStart(2, '0')}
        </span>
        <h2
          id={`chunk-heading-${chunk.id || index}`}
          className="text-xl font-semibold tracking-tight text-slate-900"
        >
          {chunk.heading}
        </h2>
      </div>

      <div className="space-y-4">
        <section className="rounded-xl bg-slate-50 p-4">
          <p className="mb-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Simple English
          </p>
          <p className="text-base leading-relaxed text-slate-800">
            <HighlightedText text={chunk.englishSimple} activeTerm={activeParsedTerm?.term} />
          </p>
        </section>

        <section className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
          <p className="mb-1 text-xs font-semibold tracking-wide text-indigo-700 uppercase">
            Hindi / Hinglish
          </p>
          <p className="text-base leading-relaxed text-slate-800">
            <HighlightedText text={chunk.hindiHinglish} activeTerm={activeParsedTerm?.term} />
          </p>
        </section>

        <section className="rounded-xl border border-amber-200/80 bg-amber-50/80 p-4">
          <div className="mb-1.5 flex items-center gap-2 text-amber-900">
            <Lightbulb className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <p className="text-xs font-semibold tracking-wide uppercase">Everyday Example</p>
          </div>
          <p className="text-base leading-relaxed text-amber-950">
            <HighlightedText text={chunk.everydayExample} activeTerm={activeParsedTerm?.term} />
          </p>
        </section>

        {keyTerms.length > 0 && (
          <section className="pt-1" aria-label="Key terms">
            <p className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Key Terms <span className="font-normal normal-case">(click a term to see its meaning)</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {keyTerms.map((item, termIndex) => {
                const isSelected = selectedTermIndex === termIndex;
                return (
                  <button
                    key={`${item.term}-${termIndex}`}
                    type="button"
                    onClick={() => handleTermClick(termIndex)}
                    aria-pressed={isSelected}
                    className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-600 text-white shadow-xs'
                        : 'border-indigo-200 bg-indigo-50/70 text-indigo-800 hover:border-indigo-300 hover:bg-indigo-100/80'
                    }`}
                  >
                    {item.term}
                  </button>
                );
              })}
            </div>

            {activeParsedTerm && (
              <div
                role="status"
                className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-sm text-slate-800"
              >
                <span className="font-semibold text-indigo-900">{activeParsedTerm.term}: </span>
                <span>{resolveTermMeaning(chunk, activeParsedTerm)}</span>
              </div>
            )}
          </section>
        )}
      </div>
    </article>
  );
}

export default function App() {
  const [selectedFile, setSelectedFile] = useState(null);
  const [rawText, setRawText] = useState('');
  const [language, setLanguage] = useState('Hinglish');
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const fileInputRef = useRef(null);
  const textAreaRef = useRef(null);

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
    setResult(null);
    setError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const trimmedText = rawText.trim();

    if (!selectedFile && !trimmedText) {
      setError('Please upload a PDF/image, paste some text, or load the sample chapter first.');
      return;
    }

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

  const canSubmit = Boolean(selectedFile || rawText.trim()) && !isLoading;

  return (
    <div className="min-h-screen bg-[#faf9f5] text-slate-800">
      <header className="border-b border-slate-200/80 bg-white/85 backdrop-blur-sm">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <span className="block text-lg font-bold tracking-tight text-slate-900">
                SaathiLearn
              </span>
              <span className="block text-xs text-slate-500">
                Bite-sized study companion
              </span>
            </div>
          </div>

          {result && !isLoading && (
            <button
              type="button"
              onClick={handleResetToUpload}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back / Upload New
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
        {isLoading ? (
          <section
            aria-live="polite"
            className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm sm:p-10"
          >
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-semibold text-slate-900">
              Breaking your notes into simple chunks...
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              SaathiLearn is reading your material and creating clear explanations with everyday
              examples in <span className="font-medium text-indigo-700">{language}</span>.
            </p>
            <div className="mt-6 space-y-3 text-left" aria-hidden="true">
              <div className="h-4 w-3/4 animate-pulse rounded-md bg-slate-100" />
              <div className="h-4 w-full animate-pulse rounded-md bg-slate-100" />
              <div className="h-4 w-5/6 animate-pulse rounded-md bg-slate-100" />
            </div>
          </section>
        ) : result ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-100 bg-white p-6 shadow-xs">
              <div>
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    {language}
                  </span>
                  <span className="text-xs font-medium text-slate-500">
                    {result.chunks.length} micro-chunks
                  </span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  {result.topicTitle}
                </h1>
              </div>

              <button
                type="button"
                onClick={handleResetToUpload}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 sm:hidden"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back / Upload New
              </button>
            </div>

            <div className="space-y-5">
              {result.chunks.map((chunk, index) => (
                <ChunkCard key={chunk.id || index} chunk={chunk} index={index} />
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-2xl">
            <div className="mb-6 text-center sm:text-left">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Turn tough chapters into easy chunks
              </h1>
              <p className="mt-2 text-base text-slate-600">
                Upload a PDF or photo of your notes, paste text below, or try a quick sample chapter.
              </p>
            </div>

            <form
              onSubmit={handleSubmit}
              className="space-y-6 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-8"
            >
              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
                >
                  {error}
                </div>
              )}

              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <label
                    htmlFor="material-upload"
                    className="text-sm font-semibold text-slate-800"
                  >
                    Upload PDF or Image
                  </label>
                  <span className="text-xs text-slate-500">PDF, PNG, JPG, WebP (max 20 MB)</span>
                </div>

                <div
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
                  className={`relative rounded-xl border-2 border-dashed p-5 text-center transition ${
                    isDragging
                      ? 'border-indigo-500 bg-indigo-50/60'
                      : 'border-slate-300 bg-slate-50/60 hover:border-slate-400'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    id="material-upload"
                    type="file"
                    accept="application/pdf,image/*"
                    onChange={(e) => handleFileSelect(e.target.files?.[0])}
                    className="sr-only"
                  />

                  {selectedFile ? (
                    <div className="flex items-center justify-between gap-3 rounded-lg border border-indigo-200 bg-white px-4 py-3 text-left">
                      <div className="flex min-w-0 items-center gap-3">
                        {selectedFile.type === 'application/pdf' ? (
                          <FileText
                            className="h-5 w-5 shrink-0 text-indigo-600"
                            aria-hidden="true"
                          />
                        ) : (
                          <ImageIcon
                            className="h-5 w-5 shrink-0 text-indigo-600"
                            aria-hidden="true"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">
                            {selectedFile.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {formatFileSize(selectedFile.size)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleRemoveFile}
                        aria-label="Remove selected file"
                        className="cursor-pointer rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2 py-2">
                      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-2xs">
                        <Upload className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <p className="text-sm text-slate-700">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="cursor-pointer font-semibold text-indigo-600 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                        >
                          Choose a file
                        </button>{' '}
                        or drag and drop it here
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="raw-text-input" className="text-sm font-semibold text-slate-800">
                    Or Paste Your Study Notes
                  </label>
                  <button
                    type="button"
                    onClick={handleLoadSample}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Load Sample Chapter
                  </button>
                </div>

                <textarea
                  ref={textAreaRef}
                  id="raw-text-input"
                  rows={6}
                  value={rawText}
                  onChange={(e) => {
                    setRawText(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Paste a paragraph, textbook excerpt, or class notes here..."
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
              </div>

              <fieldset>
                <legend className="mb-2.5 text-sm font-semibold text-slate-800">
                  Preferred Language
                </legend>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {LANGUAGE_OPTIONS.map((option) => {
                    const checked = language === option.value;
                    return (
                      <label
                        key={option.value}
                        className={`flex cursor-pointer flex-col rounded-xl border p-3.5 transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-indigo-600 ${
                          checked
                            ? 'border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                        }`}
                      >
                        <input
                          type="radio"
                          name="language"
                          value={option.value}
                          checked={checked}
                          onChange={() => setLanguage(option.value)}
                          className="sr-only"
                        />
                        <span className="text-sm font-semibold text-slate-900">{option.label}</span>
                        <span className="mt-0.5 text-xs text-slate-500">{option.hint}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <button
                type="submit"
                disabled={!canSubmit}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3.5 text-base font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
              >
                <Sparkles className="h-5 w-5" aria-hidden="true" />
                Simplify Into Micro-Chunks
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
