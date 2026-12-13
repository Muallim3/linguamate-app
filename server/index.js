import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { GoogleGenAI } from '@google/genai';

dotenv.config({
  path: path.resolve(process.cwd(), '.env'),
});

const app = express();
const PORT = process.env.PORT || 3001;

const GEMINI_MODEL =
  process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';

const apiKey =
  process.env.GEMINI_API_KEY ||
  process.env.GOOGLE_API_KEY;

const gemini = apiKey
  ? new GoogleGenAI({ apiKey })
  : null;

// ================================================
// SUPPORTED LANGUAGES
// ================================================

const supportedLanguages = [
  'German',
  'Arabic',
  'French',
  'Spanish',
  'Portuguese',
  'Italian',
  'Dutch',
  'Norwegian',
  'Maltese',
  'English',
];

// ================================================
// CEFR LEVELS
// ================================================

const cefrProfiles = {
  A1: `
    Beginner level.
    Use very simple vocabulary and short sentences.
    Explain basic grammar.
    Use everyday expressions.
    Be patient and encouraging.
  `,

  A2: `
    Elementary level.
    Use simple but varied sentences.
    Introduce common expressions and useful vocabulary.
    Explain grammar clearly.
  `,

  B1: `
    Intermediate level.
    Use natural everyday conversations.
    Introduce more complex sentence structures.
    Explain mistakes and corrections.
  `,

  B2: `
    Upper-intermediate level.
    Use varied vocabulary and natural expressions.
    Include complex sentences and useful idioms.
    Explain differences in meaning and grammar.
  `,

  C1: `
    Advanced level.
    Use sophisticated vocabulary and natural expressions.
    Include idioms, nuances and complex grammar.
  `,

  C2: `
    Proficiency level.
    Use fluent, precise and highly natural language.
    Include advanced idioms, cultural references and nuances.
  `,
};

// ================================================
// LANGUAGE INSTRUCTIONS
// ================================================

const languageInstructions = {
  German: `
    Use standard German (Hochdeutsch).
    Include correct articles and grammatical gender.
    Use natural German expressions.
  `,

  Arabic: `
    Use Modern Standard Arabic unless a dialect is requested.
    Write Arabic in proper Arabic script.
    Preserve right-to-left text.
    Include vowel marks where helpful.
  `,

  French: `
    Use standard French.
    Include correct accents and natural expressions.
  `,

  Spanish: `
    Use standard Spanish.
    Include correct accents and natural expressions.
  `,

  Portuguese: `
    Use European Portuguese, not Brazilian Portuguese.
    Use European vocabulary and expressions.
  `,

  Italian: `
    Use standard Italian.
    Include correct accents and natural expressions.
  `,

  Dutch: `
    Use standard Netherlands Dutch.
    Explain pronunciation and word order where useful.
  `,

  Norwegian: `
    Use Norwegian Bokmål.
    Use natural everyday expressions.
  `,

  Maltese: `
    Use standard Maltese.
    Preserve the characters ċ, ġ, ħ and ż.
    Use authentic everyday Maltese expressions.
  `,

  English: `
    Use clear and natural English.
    Explain vocabulary and grammar appropriately.
  `,
};

// ================================================
// CORS AND MIDDLEWARE
// ================================================

const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:5174',
];

if (process.env.FRONTEND_URL) {
  const extraOrigins = process.env.FRONTEND_URL
    .split(',')
    .map((url) => url.trim())
    .filter(Boolean);

  allowedOrigins.push(...extraOrigins);
}

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(
        new Error('CORS origin not allowed.')
      );
    },
  })
);

app.use(express.json({ limit: '1mb' }));

// ================================================
// HOME
// ================================================

app.get('/', (req, res) => {
  res.json({
    app: 'LinguaMate',
    status: 'running',
    message: 'Welcome to LinguaMate!',
  });
});

// ================================================
// HEALTH CHECK
// ================================================

app.get('/api/health', (req, res) => {
  res.json({
    status: 'success',
    message: 'LinguaMate AI server is running!',
    apiConfigured: Boolean(gemini),
    provider: 'Google Gemini',
    model: GEMINI_MODEL,
  });
});

// ================================================
// AI CHAT
// ================================================

app.post('/api/chat', async (req, res) => {
  try {
    if (!gemini) {
      return res.status(500).json({
        error:
          'Gemini API key is missing. Check GEMINI_API_KEY in your .env file.',
      });
    }

    const {
      message,
      language,
      mode = 'conversation',
      level = 'A1',
    } = req.body;

    // Validate message

    if (
      typeof message !== 'string' ||
      !message.trim()
    ) {
      return res.status(400).json({
        error: 'Please enter a message.',
      });
    }

    if (message.length > 5000) {
      return res.status(400).json({
        error: 'Message cannot exceed 5,000 characters.',
      });
    }

    // Validate language

    if (!supportedLanguages.includes(language)) {
      return res.status(400).json({
        error: 'Unsupported language.',
      });
    }

    // Validate level

    if (!cefrProfiles[level]) {
      return res.status(400).json({
        error: 'Invalid CEFR level.',
      });
    }

    // Validate mode

    if (
      !['conversation', 'learning'].includes(mode)
    ) {
      return res.status(400).json({
        error: 'Invalid learning mode.',
      });
    }

    const systemInstruction = `
      You are LinguaMate, an intelligent multilingual
      language-learning assistant.

      TARGET LANGUAGE:
      ${language}

      LEARNER LEVEL:
      ${level}

      LANGUAGE LEVEL INSTRUCTIONS:
      ${cefrProfiles[level]}

      LANGUAGE-SPECIFIC INSTRUCTIONS:
      ${languageInstructions[language]}

      LEARNING MODE:
      ${mode === 'learning' ? `
        Act as a professional language teacher.
        Explain vocabulary, grammar and sentence structure.
        Give useful examples.
        Correct mistakes gently.
        Help the learner understand why something is correct.
      ` : `
        Act as a friendly native-speaking conversation partner.
        Keep conversations natural and engaging.
        Respond directly to the learner.
        Ask relevant follow-up questions.
        Correct important mistakes gently.
      `}

      IMPORTANT REQUIREMENTS:

      1. Respond in the selected target language.
      2. Translate your response into English.
      3. Provide transliteration where appropriate.
      4. Provide an easy pronunciation guide.
      5. Identify the language used by the learner.
      6. Translate the learner's input into the target language.
      7. Provide transliteration of the translated input.
      8. Provide pronunciation of the translated input.
      9. Use the correct writing system for every language.
      10. Be accurate, natural and supportive.
      11. Use European Portuguese.
      12. Use Norwegian Bokmål.
      13. Use Modern Standard Arabic unless another dialect
          is specifically requested.

      RETURN ONLY VALID JSON.

      Use exactly these nine fields:

      {
        "inputDetectedLanguage": "",
        "inputTranslation": "",
        "inputTranslationLanguage": "",
        "inputTransliteration": "",
        "inputPronunciation": "",
        "reply": "",
        "translation": "",
        "transliteration": "",
        "pronunciation": ""
      }

      Every field must contain a string.
      Do not include markdown or code fences.
    `;

    // Send request to Gemini

    const response = await gemini.models.generateContent({
      model: GEMINI_MODEL,

      contents: [
        {
          role: 'user',
          parts: [
            {
              text: message.trim(),
            },
          ],
        },
      ],

      config: {
        systemInstruction,
        temperature: 0.7,
        responseMimeType: 'application/json',
      },
    });

    const responseText = response.text;

    if (!responseText) {
      throw new Error('Gemini returned an empty response.');
    }

    let result;

    try {
      result = JSON.parse(responseText);
    } catch {
      console.error(
        'Gemini returned invalid JSON:',
        responseText
      );

      throw new Error(
        'The AI returned an invalid response. Please try again.'
      );
    }

    const requiredFields = [
      'inputDetectedLanguage',
      'inputTranslation',
      'inputTranslationLanguage',
      'inputTransliteration',
      'inputPronunciation',
      'reply',
      'translation',
      'transliteration',
      'pronunciation',
    ];

    for (const field of requiredFields) {
      if (typeof result[field] !== 'string') {
        result[field] = '';
      }
    }

    return res.json(result);

  } catch (error) {
    console.error('LinguaMate AI error:', error);

    return res.status(500).json({
      error:
        error.message ||
        'Something went wrong. Please try again.',
    });
  }
});

// ================================================
// 404 HANDLER
// ================================================

app.use((req, res) => {
  res.status(404).json({
    error: 'API endpoint not found.',
  });
});

// ================================================
// GLOBAL ERROR HANDLER
// ================================================

app.use((error, req, res, next) => {
  console.error('Server error:', error);

  if (error.message?.includes('CORS')) {
    return res.status(403).json({
      error: 'Access denied from this website.',
    });
  }

  return res.status(500).json({
    error: 'An unexpected server error occurred.',
  });
});

// ================================================
// START SERVER
// ================================================

app.listen(PORT, '0.0.0.0', () => {
  console.log('===================================');
  console.log('          LINGUAMATE API           ');
  console.log('===================================');
  console.log(`Server running on port ${PORT}`);
  console.log(`Gemini configured: ${Boolean(gemini)}`);
  console.log(`Model: ${GEMINI_MODEL}`);
  console.log('===================================');
});