import { useMemo, useState } from 'react';
import { Lightbulb, Square, Volume2 } from 'lucide-react';
import {
  escapeRegex,
  parseKeyTerm,
  resolveTermMeaning,
  tokenizeForSpeech,
} from '../utils/textHelpers';

function HighlightedTermText({ text, activeTerm, highlightClass }) {
  if (!text) return null;
  const cleanTerm = activeTerm?.trim();
  if (!cleanTerm) return text;

  const regex = new RegExp(`(${escapeRegex(cleanTerm)})`, 'gi');
  const parts = text.split(regex);

  return parts.map((part, index) =>
    index % 2 === 1 ? (
      <mark key={`${part}-${index}`} className={`rounded px-1 py-0.5 font-medium ${highlightClass}`}>
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

function SimpleEnglishText({
  text,
  activeTerm,
  isSpeaking,
  activeWordIndex,
  theme,
}) {
  const tokens = useMemo(() => tokenizeForSpeech(text), [text]);

  const termRanges = useMemo(() => {
    const cleanTerm = activeTerm?.trim();
    if (!text || !cleanTerm) return [];
    const regex = new RegExp(escapeRegex(cleanTerm), 'gi');
    const ranges = [];
    let match;
    while ((match = regex.exec(text)) !== null) {
      ranges.push([match.index, match.index + match[0].length]);
      if (match[0].length === 0) break;
    }
    return ranges;
  }, [text, activeTerm]);

  if (!text) return null;

  if (!isSpeaking && termRanges.length === 0) {
    return text;
  }

  return tokens.map((token, idx) => {
    if (!token.isWord) {
      return token.text;
    }

    if (isSpeaking && token.wordIndex === activeWordIndex) {
      return (
        <mark
          key={`word-${token.start}-${idx}`}
          className={`rounded px-1 py-0.5 font-semibold shadow-2xs transition-colors duration-75 ${theme.spokenHighlight}`}
        >
          {token.text}
        </mark>
      );
    }

    const overlapsTerm = termRanges.some(
      ([start, end]) => token.start < end && token.end > start,
    );

    if (overlapsTerm) {
      return (
        <mark
          key={`term-${token.start}-${idx}`}
          className={`rounded px-0.5 py-0.5 font-medium ${theme.termHighlight}`}
        >
          {token.text}
        </mark>
      );
    }

    return token.text;
  });
}

export default function ChunkCard({
  chunk,
  index,
  theme,
  wideSpacing,
  lineFocus,
  isFocused,
  onSelectChunk,
  isSpeaking,
  activeWordIndex,
  speechSupported,
  onToggleReadAloud,
}) {
  const [selectedTermIndex, setSelectedTermIndex] = useState(null);
  const keyTerms = Array.isArray(chunk.keyTerms) ? chunk.keyTerms.map(parseKeyTerm) : [];
  const activeParsedTerm =
    selectedTermIndex !== null && keyTerms[selectedTermIndex]
      ? keyTerms[selectedTermIndex]
      : null;

  const wideSpacingStyle = wideSpacing
    ? { letterSpacing: '0.08em', wordSpacing: '0.16em', lineHeight: 2.0 }
    : undefined;

  const textLineClass = wideSpacing ? '' : 'leading-relaxed';

  const focusClass = lineFocus
    ? isFocused
      ? `opacity-100 ${theme.cardFocused}`
      : 'opacity-35 hover:opacity-75 focus-within:opacity-100'
    : '';

  const handleTermClick = (event, termIndex) => {
    event.stopPropagation();
    onSelectChunk();
    setSelectedTermIndex((prev) => (prev === termIndex ? null : termIndex));
  };

  const handleReadAloudClick = (event) => {
    event.stopPropagation();
    onSelectChunk();
    onToggleReadAloud(index, chunk.englishSimple);
  };

  return (
    <article
      onClick={onSelectChunk}
      className={`rounded-2xl border p-6 transition-all duration-200 sm:p-7 ${theme.card} ${focusClass} ${
        lineFocus ? 'cursor-pointer' : ''
      }`}
      aria-labelledby={`chunk-heading-${chunk.id || index}`}
      aria-current={lineFocus && isFocused ? 'true' : undefined}
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span
            aria-hidden="true"
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-semibold ${theme.chunkBadge}`}
          >
            {String(index + 1).padStart(2, '0')}
          </span>
          <h2
            id={`chunk-heading-${chunk.id || index}`}
            style={wideSpacingStyle}
            className={`text-xl font-semibold tracking-tight ${theme.chunkHeading}`}
          >
            {chunk.heading}
          </h2>
        </div>

        <button
          type="button"
          onClick={handleReadAloudClick}
          disabled={!speechSupported || !chunk.englishSimple}
          aria-pressed={isSpeaking}
          aria-label={
            isSpeaking
              ? `Stop reading ${chunk.heading}`
              : `Read aloud ${chunk.heading}`
          }
          title={
            speechSupported
              ? isSpeaking
                ? 'Stop reading aloud'
                : 'Read simple explanation aloud'
              : 'Read aloud is not supported in this browser'
          }
          className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
            isSpeaking ? theme.speakButtonActive : theme.speakButtonIdle
          }`}
        >
          {isSpeaking ? (
            <>
              <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              Stop
            </>
          ) : (
            <>
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              Read Aloud
            </>
          )}
        </button>
      </div>

      <div className="space-y-4" style={wideSpacingStyle}>
        <section className={`rounded-xl p-4 ${theme.englishBox}`}>
          <p className={`mb-1 text-xs font-semibold tracking-wide uppercase ${theme.englishLabel}`}>
            Simple English
          </p>
          <p className={`text-base ${textLineClass}`} style={wideSpacingStyle}>
            <SimpleEnglishText
              text={chunk.englishSimple}
              activeTerm={activeParsedTerm?.term}
              isSpeaking={isSpeaking}
              activeWordIndex={activeWordIndex}
              theme={theme}
            />
          </p>
        </section>

        <section className={`rounded-xl p-4 ${theme.hinglishBox}`}>
          <p className={`mb-1 text-xs font-semibold tracking-wide uppercase ${theme.hinglishLabel}`}>
            Hindi / Hinglish
          </p>
          <p className={`text-base ${textLineClass}`} style={wideSpacingStyle}>
            <HighlightedTermText
              text={chunk.hindiHinglish}
              activeTerm={activeParsedTerm?.term}
              highlightClass={theme.termHighlight}
            />
          </p>
        </section>

        <section className={`rounded-xl p-4 ${theme.exampleBox}`}>
          <div className={`mb-1.5 flex items-center gap-2 ${theme.exampleHeading}`}>
            <Lightbulb className={`h-4 w-4 shrink-0 ${theme.exampleIcon}`} aria-hidden="true" />
            <p className="text-xs font-semibold tracking-wide uppercase">Everyday Example</p>
          </div>
          <p className={`text-base ${textLineClass}`} style={wideSpacingStyle}>
            <HighlightedTermText
              text={chunk.everydayExample}
              activeTerm={activeParsedTerm?.term}
              highlightClass={theme.termHighlight}
            />
          </p>
        </section>

        {keyTerms.length > 0 && (
          <section className="pt-1" aria-label="Key terms">
            <p className={`mb-2 text-xs font-semibold tracking-wide uppercase ${theme.keyTermLabel}`}>
              Key Terms <span className="font-normal normal-case">(click a term to see its meaning)</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {keyTerms.map((item, termIndex) => {
                const isSelected = selectedTermIndex === termIndex;
                return (
                  <button
                    key={`${item.term}-${termIndex}`}
                    type="button"
                    onClick={(event) => handleTermClick(event, termIndex)}
                    aria-pressed={isSelected}
                    className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                      isSelected ? theme.keyTermBtnActive : theme.keyTermBtnInactive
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
                style={wideSpacingStyle}
                className={`mt-3 rounded-xl border px-4 py-3 text-sm ${textLineClass} ${theme.keyTermMeaningBox}`}
              >
                <span className={`font-semibold ${theme.keyTermMeaningTitle}`}>
                  {activeParsedTerm.term}:{' '}
                </span>
                <span>{resolveTermMeaning(chunk, activeParsedTerm)}</span>
              </div>
            )}
          </section>
        )}
      </div>
    </article>
  );
}
