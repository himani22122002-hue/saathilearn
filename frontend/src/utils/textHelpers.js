export const formatFileSize = (bytes) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const formatDuration = (totalSeconds) => {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
};

export const isAllowedFile = (file) =>
  Boolean(file && (file.type === 'application/pdf' || file.type.startsWith('image/')));

export const parseKeyTerm = (item) => {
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

export const resolveTermMeaning = (chunk, parsedTerm) => {
  if (parsedTerm.meaning) return parsedTerm.meaning;

  const fromEnglish = findSentenceWithTerm(chunk.englishSimple, parsedTerm.term);
  if (fromEnglish) return fromEnglish;

  const fromExample = findSentenceWithTerm(chunk.everydayExample, parsedTerm.term);
  if (fromExample) return fromExample;

  const fromHindi = findSentenceWithTerm(chunk.hindiHinglish, parsedTerm.term);
  if (fromHindi) return fromHindi;

  return `"${parsedTerm.term}" is a core concept introduced in "${chunk.heading}".`;
};

export const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Splits text into whitespace and word tokens with exact character offsets
 * so speechSynthesis.onboundary charIndex values map directly to rendered words.
 */
export const tokenizeForSpeech = (text) => {
  if (!text) return [];
  const tokens = [];
  const regex = /(\S+|\s+)/g;
  let wordIndex = 0;
  let match;

  while ((match = regex.exec(text)) !== null) {
    const tokenText = match[0];
    const isWord = /\S/.test(tokenText);
    tokens.push({
      text: tokenText,
      isWord,
      start: match.index,
      end: match.index + tokenText.length,
      wordIndex: isWord ? wordIndex++ : -1,
    });
  }

  return tokens;
};

export const findWordIndexAtChar = (tokens, charIndex) => {
  if (!Array.isArray(tokens) || tokens.length === 0) return -1;

  for (const token of tokens) {
    if (!token.isWord) continue;
    if (charIndex >= token.start && charIndex < token.end) {
      return token.wordIndex;
    }
    if (token.start > charIndex) {
      return token.wordIndex;
    }
  }

  return -1;
};
