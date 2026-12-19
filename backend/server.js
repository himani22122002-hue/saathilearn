import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { GoogleGenAI, Type } from '@google/genai';

const app = express();
const PORT = process.env.PORT || 5000;
const MODEL_NAME = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
const FALLBACK_MODELS = ['gemini-2.5-flash-lite', 'gemini-2.5-flash'];
const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB
const RETRY_MAX_RETRIES = 1;
const RETRY_DELAY_MS = 1500;

const SUPPORTED_LANGUAGES = new Map([
  ['hinglish', 'Hinglish'],
  ['hindi', 'Hindi'],
  ['english', 'English'],
]);

const LANGUAGE_GUIDANCE = {
  Hinglish:
    'Use friendly, conversational Hinglish (mix of simple English and Hindi in Roman script) for topicTitle, heading, everydayExample, quiz questions, options, and supportiveExplanation. Keep englishSimple in very simple plain English, and hindiHinglish in natural Hinglish (Roman script).',
  Hindi:
    'Use clear, simple Hindi (Devanagari script, keeping unavoidable technical terms easy to understand) for topicTitle, heading, everydayExample, quiz questions, options, and supportiveExplanation. Keep englishSimple in very simple plain English, and hindiHinglish in clear simple Hindi (Devanagari script).',
  English:
    'Use very simple, beginner-friendly English for topicTitle, heading, everydayExample, quiz questions, options, and supportiveExplanation. Keep englishSimple in plain simple English, and still provide a friendly Hinglish (Roman script) explanation in hindiHinglish for bilingual learners.',
};

const MATERIAL_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    topicTitle: {
      type: Type.STRING,
      description: 'Clear, student-friendly title summarizing the study material.',
    },
    chunks: {
      type: Type.ARRAY,
      minItems: '3',
      maxItems: '5',
      description: '3 to 5 short, digestible micro-learning chunks covering the material.',
      items: {
        type: Type.OBJECT,
        properties: {
          id: {
            type: Type.STRING,
            description: 'Unique identifier such as "chunk-1", "chunk-2".',
          },
          heading: {
            type: Type.STRING,
            description: 'Short, clear heading for this chunk.',
          },
          englishSimple: {
            type: Type.STRING,
            description: 'Short, beginner-friendly explanation in simple English.',
          },
          hindiHinglish: {
            type: Type.STRING,
            description: 'Short explanation in natural Hindi or Hinglish matching the language setting.',
          },
          everydayExample: {
            type: Type.STRING,
            description: 'Relatable everyday real-life example or analogy.',
          },
          keyTerms: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '2 to 4 key terms or concepts from this chunk.',
          },
        },
        required: [
          'id',
          'heading',
          'englishSimple',
          'hindiHinglish',
          'everydayExample',
          'keyTerms',
        ],
        propertyOrdering: [
          'id',
          'heading',
          'englishSimple',
          'hindiHinglish',
          'everydayExample',
          'keyTerms',
        ],
      },
    },
    quiz: {
      type: Type.ARRAY,
      minItems: '3',
      maxItems: '3',
      description: 'Exactly 3 multiple-choice quiz questions based on the material.',
      items: {
        type: Type.OBJECT,
        properties: {
          question: {
            type: Type.STRING,
            description: 'Clear multiple-choice question testing comprehension.',
          },
          options: {
            type: Type.ARRAY,
            minItems: '4',
            maxItems: '4',
            items: { type: Type.STRING },
            description: 'Exactly 4 answer choices.',
          },
          correctIndex: {
            type: Type.INTEGER,
            minimum: 0,
            maximum: 3,
            description: 'Zero-based index (0 to 3) of the correct option.',
          },
          supportiveExplanation: {
            type: Type.STRING,
            description: 'Warm, encouraging explanation of why the correct option is right.',
          },
        },
        required: ['question', 'options', 'correctIndex', 'supportiveExplanation'],
        propertyOrdering: ['question', 'options', 'correctIndex', 'supportiveExplanation'],
      },
    },
  },
  required: ['topicTitle', 'chunks', 'quiz'],
  propertyOrdering: ['topicTitle', 'chunks', 'quiz'],
};

const DOUBT_LANGUAGE_GUIDANCE = {
  Hinglish:
    'Reply in warm, conversational Hinglish (simple English mixed with Hindi in Roman script). Keep every word easy to read aloud.',
  Hindi:
    'Reply in warm, simple Hindi (Devanagari script). Keep unavoidable technical words easy to understand and natural to read aloud.',
  English:
    'Reply in warm, very simple beginner-friendly English. Keep sentences short and natural to read aloud.',
};

const DOUBT_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    answer: {
      type: Type.STRING,
      description:
        'A warm, friendly answer in exactly 3 short, easy-to-understand plain-text sentences suitable for reading aloud.',
    },
  },
  required: ['answer'],
  propertyOrdering: ['answer'],
};

const isSupportedMimeType = (mimeType) =>
  mimeType === 'application/pdf' || mimeType.startsWith('image/');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!isSupportedMimeType(file.mimetype)) {
      cb(new Error('Unsupported file type. Please upload a PDF or an image file.'));
      return;
    }
    cb(null, true);
  },
});

const parseOptionalUpload = (req, res, next) => {
  upload.any()(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Invalid file upload.' });
    }
    next();
  });
};

const normalizeLanguage = (rawLanguage) => {
  if (rawLanguage === undefined || rawLanguage === null || String(rawLanguage).trim() === '') {
    return 'Hinglish';
  }
  return SUPPORTED_LANGUAGES.get(String(rawLanguage).trim().toLowerCase()) || null;
};

const buildPromptParts = ({ language, rawText, file }) => {
  const instructions = [
    'You are SaathiLearn, a warm, encouraging study buddy helping students understand tricky study material.',
    'Analyze the provided study material (text, PDF, or image) and break it down into:',
    '1. topicTitle: a clear, concise title for the topic.',
    '2. chunks: 3 to 5 short, digestible learning chunks (each with id, heading, englishSimple, hindiHinglish, everydayExample, and keyTerms).',
    '3. quiz: exactly 3 multiple-choice questions (each with question, 4 options, correctIndex 0-3, and a warm supportiveExplanation).',
    `Language preference selected by the student: ${language}.`,
    LANGUAGE_GUIDANCE[language],
    'Keep each chunk focused, jargon-free, and accurate to the source material.',
  ].join('\n');

  const parts = [{ text: instructions }];

  if (rawText) {
    parts.push({ text: `Study material text:\n${rawText}` });
  }

  if (file) {
    parts.push({
      inlineData: {
        mimeType: file.mimetype,
        data: file.buffer.toString('base64'),
      },
    });
  }

  return parts;
};

const formatDoubtContext = (rawContext) => {
  if (!rawContext) return '';
  if (typeof rawContext === 'string') return rawContext.trim();
  if (typeof rawContext !== 'object') return '';

  const lines = [];
  if (typeof rawContext.topicTitle === 'string' && rawContext.topicTitle.trim()) {
    lines.push(`Topic: ${rawContext.topicTitle.trim()}`);
  }

  if (Array.isArray(rawContext.chunks) && rawContext.chunks.length > 0) {
    lines.push('Chapter chunks:');
    rawContext.chunks.forEach((chunk, index) => {
      if (typeof chunk === 'string' && chunk.trim()) {
        lines.push(`${index + 1}. ${chunk.trim()}`);
        return;
      }
      if (!chunk || typeof chunk !== 'object') return;
      const parts = [];
      if (chunk.heading) parts.push(String(chunk.heading).trim());
      if (chunk.summary) parts.push(String(chunk.summary).trim());
      else if (chunk.englishSimple) parts.push(String(chunk.englishSimple).trim());
      if (parts.length > 0) {
        lines.push(`${index + 1}. ${parts.join(' — ')}`);
      }
    });
  }

  return lines.join('\n');
};

const buildDoubtPrompt = ({ doubt, context, language }) => {
  const formattedContext = formatDoubtContext(context);
  const sections = [
    'You are SaathiLearn, a warm, encouraging study buddy answering a student doubt aloud.',
    'Answer the student question using EXACTLY 3 short, friendly, easy-to-understand sentences.',
    'Write plain spoken prose with NO markdown, NO bullet points, NO numbering, NO asterisks, and NO emojis.',
    `Language preference selected by the student: ${language}.`,
    DOUBT_LANGUAGE_GUIDANCE[language],
    'Base your answer on the chapter context below when relevant. If the doubt goes slightly beyond the notes, give a gentle, accurate simple answer related to the topic.',
  ];

  if (formattedContext) {
    sections.push(`Chapter context:\n${formattedContext}`);
  }

  sections.push(`Student doubt:\n${doubt}`);
  return sections.join('\n\n');
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const isTransient503Error = (error) => {
  if (!error) return false;
  if (error.status === 503 || error.code === 503 || error.statusCode === 503) {
    return true;
  }

  const message = typeof error.message === 'string' ? error.message : '';
  if (!message) return false;

  try {
    const parsed = JSON.parse(message);
    if (parsed?.error?.code === 503 || parsed?.error?.status === 'UNAVAILABLE') {
      return true;
    }
  } catch {
    // Message is plain text rather than JSON; fall through to substring check.
  }

  return message.includes('"code":503') || message.includes('UNAVAILABLE') || /503\b/.test(message);
};

const generateContentWithRetry = async (ai, request, maxRetries = RETRY_MAX_RETRIES) => {
  let lastError;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return await ai.models.generateContent(request);
    } catch (error) {
      lastError = error;
      if (!isTransient503Error(error)) {
        throw error;
      }

      if (attempt < maxRetries) {
        const nextRetry = attempt + 1;
        console.warn(
          `Model "${request.model}" returned 503 (high demand). Retrying in ${RETRY_DELAY_MS}ms (attempt ${nextRetry}/${maxRetries})...`,
        );
        await sleep(RETRY_DELAY_MS);
      }
    }
  }

  const fallbacks = FALLBACK_MODELS.filter((model) => model !== request.model);
  for (const fallbackModel of fallbacks) {
    console.warn(
      `Model "${request.model}" still returned 503 after ${maxRetries} retry. Falling back to "${fallbackModel}"...`,
    );
    try {
      return await ai.models.generateContent({ ...request, model: fallbackModel });
    } catch (error) {
      lastError = error;
      if (!isTransient503Error(error)) {
        throw error;
      }
    }
  }

  throw lastError;
};

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.post('/api/process-material', parseOptionalUpload, async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
  }

  const language = normalizeLanguage(req.body?.language);
  if (!language) {
    return res.status(400).json({
      error: 'Invalid language option. Supported options are Hinglish, Hindi, and English.',
    });
  }

  const file = req.file || (Array.isArray(req.files) ? req.files[0] : undefined);
  const rawText = typeof req.body?.rawText === 'string' ? req.body.rawText.trim() : '';

  if (!file && !rawText) {
    return res.status(400).json({
      error: 'Please provide a PDF, an image, or pasted text (rawText).',
    });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await generateContentWithRetry(ai, {
      model: MODEL_NAME,
      contents: buildPromptParts({ language, rawText, file }),
      config: {
        responseMimeType: 'application/json',
        responseSchema: MATERIAL_RESPONSE_SCHEMA,
      },
    });

    const responseText = response.text;
    if (!responseText) {
      return res.status(502).json({ error: 'Model returned an empty response.' });
    }

    const parsed = JSON.parse(responseText);
    return res.json(parsed);
  } catch (error) {
    console.error('Error processing material:', error);
    const statusCode = error instanceof SyntaxError ? 502 : 500;
    return res.status(statusCode).json({
      error: 'Failed to process study material.',
      details: error?.message || 'Unexpected server error.',
    });
  }
});

app.post('/api/ask-doubt', async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
  }

  const language = normalizeLanguage(req.body?.language);
  if (!language) {
    return res.status(400).json({
      error: 'Invalid language option. Supported options are Hinglish, Hindi, and English.',
    });
  }

  const doubt = typeof req.body?.doubt === 'string' ? req.body.doubt.trim() : '';
  if (!doubt) {
    return res.status(400).json({ error: 'Please provide a doubt question to answer.' });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await generateContentWithRetry(ai, {
      model: MODEL_NAME,
      contents: [{ text: buildDoubtPrompt({ doubt, context: req.body?.context, language }) }],
      config: {
        responseMimeType: 'application/json',
        responseSchema: DOUBT_RESPONSE_SCHEMA,
      },
    });

    const responseText = response.text;
    if (!responseText) {
      return res.status(502).json({ error: 'Model returned an empty response.' });
    }

    const parsed = JSON.parse(responseText);
    const answer = typeof parsed?.answer === 'string' ? parsed.answer.trim() : '';
    if (!answer) {
      return res.status(502).json({ error: 'Model did not return a valid answer.' });
    }

    return res.json({ answer });
  } catch (error) {
    console.error('Error answering doubt:', error);
    const statusCode = error instanceof SyntaxError ? 502 : 500;
    return res.status(statusCode).json({
      error: 'Failed to answer your doubt.',
      details: error?.message || 'Unexpected server error.',
    });
  }
});

app.listen(PORT, () => {
  console.log(`SaathiLearn backend listening on http://localhost:${PORT}`);
});
