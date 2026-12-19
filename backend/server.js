import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { GoogleGenAI, Type } from '@google/genai';

const app = express();
const PORT = process.env.PORT || 5000;
const MODEL_NAME = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB
const RETRY_MAX_RETRIES = 2;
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
      if (!isTransient503Error(error) || attempt >= maxRetries) {
        throw error;
      }

      const nextRetry = attempt + 1;
      console.warn(
        `Gemini returned 503 (high demand). Retrying in ${RETRY_DELAY_MS}ms (attempt ${nextRetry}/${maxRetries})...`,
      );
      await sleep(RETRY_DELAY_MS);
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

app.listen(PORT, () => {
  console.log(`SaathiLearn backend listening on http://localhost:${PORT}`);
});
