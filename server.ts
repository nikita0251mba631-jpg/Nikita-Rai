import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, type Schema } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_MODELS = new Set(['gemini-2.5-flash', 'gemini-2.5-pro']);
const REQUEST_TIMEOUT_MS = 110_000;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const ADVISOR_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    datasetOverview: {
      type: Type.OBJECT,
      properties: {
        summary: { type: Type.STRING },
        likelyDomain: { type: Type.STRING },
        granularity: { type: Type.STRING },
        keyObservations: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: ['summary', 'likelyDomain', 'granularity', 'keyObservations'],
    },
    dataQuality: {
      type: Type.OBJECT,
      properties: {
        missingValueIssues: { type: Type.ARRAY, items: { type: Type.STRING } },
        otherIssues: { type: Type.ARRAY, items: { type: Type.STRING } },
        preprocessingSteps: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              step: { type: Type.STRING },
              columns: { type: Type.ARRAY, items: { type: Type.STRING } },
              reason: { type: Type.STRING },
              suggestedMethod: { type: Type.STRING },
            },
            required: ['step', 'columns', 'reason', 'suggestedMethod'],
          },
        },
      },
      required: ['missingValueIssues', 'otherIssues', 'preprocessingSteps'],
    },
    featureEngineering: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          idea: { type: Type.STRING },
          columns: { type: Type.ARRAY, items: { type: Type.STRING } },
          benefit: { type: Type.STRING },
        },
        required: ['idea', 'columns', 'benefit'],
      },
    },
    analyticalObjectives: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          objective: { type: Type.STRING },
          problemType: { type: Type.STRING },
          targetVariable: { type: Type.STRING, nullable: true },
          inputVariables: { type: Type.ARRAY, items: { type: Type.STRING } },
          businessValue: { type: Type.STRING },
          algorithmRankings: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                rank: { type: Type.INTEGER },
                algorithm: { type: Type.STRING },
                suitabilityScore: { type: Type.NUMBER },
                whyItFits: { type: Type.STRING },
                strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
                weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
                keyHyperparameters: { type: Type.ARRAY, items: { type: Type.STRING } },
                complexity: { type: Type.STRING },
              },
              required: [
                'rank',
                'algorithm',
                'suitabilityScore',
                'whyItFits',
                'strengths',
                'weaknesses',
                'keyHyperparameters',
                'complexity',
              ],
            },
          },
          bestAlgorithm: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              justification: { type: Type.STRING },
            },
            required: ['name', 'justification'],
          },
          evaluationMetrics: { type: Type.ARRAY, items: { type: Type.STRING } },
          validationStrategy: { type: Type.STRING },
        },
        required: [
          'objective',
          'problemType',
          'targetVariable',
          'inputVariables',
          'businessValue',
          'algorithmRankings',
          'bestAlgorithm',
          'evaluationMetrics',
          'validationStrategy',
        ],
      },
    },
    statisticalTechniques: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          technique: { type: Type.STRING },
          purpose: { type: Type.STRING },
          columnsInvolved: { type: Type.ARRAY, items: { type: Type.STRING } },
          interpretation: { type: Type.STRING },
        },
        required: ['technique', 'purpose', 'columnsInvolved', 'interpretation'],
      },
    },
    businessApplications: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          application: { type: Type.STRING },
          expectedOutcome: { type: Type.STRING },
          stakeholder: { type: Type.STRING },
        },
        required: ['application', 'expectedOutcome', 'stakeholder'],
      },
    },
    limitations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          limitation: { type: Type.STRING },
          impact: { type: Type.STRING },
          mitigation: { type: Type.STRING },
        },
        required: ['limitation', 'impact', 'mitigation'],
      },
    },
    risksAndEthics: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    nextSteps: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: [
    'datasetOverview',
    'dataQuality',
    'featureEngineering',
    'analyticalObjectives',
    'statisticalTechniques',
    'businessApplications',
    'limitations',
    'risksAndEthics',
    'nextSteps',
  ],
};

function stripCodeFences(raw: string): string {
  let cleaned = raw.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '');
    cleaned = cleaned.replace(/\s*```$/, '');
  }
  return cleaned.trim();
}

function normalizeParsedReport(parsed: Record<string, unknown>): Record<string, unknown> {
  const objectives = Array.isArray(parsed.analyticalObjectives)
    ? parsed.analyticalObjectives
    : [];

  parsed.analyticalObjectives = objectives.map((obj: Record<string, unknown>) => {
    const rawTarget = obj.targetVariable;
    const normalizedTarget =
      rawTarget === null ||
      rawTarget === undefined ||
      rawTarget === 'null' ||
      rawTarget === ''
        ? null
        : String(rawTarget);

    const rankings = Array.isArray(obj.algorithmRankings) ? obj.algorithmRankings : [];
    const sortedRankings = [...rankings]
      .map((item: Record<string, unknown>, idx: number) => ({
        ...item,
        rank: typeof item.rank === 'number' ? item.rank : idx + 1,
        suitabilityScore: Math.max(
          0,
          Math.min(100, Math.round(Number(item.suitabilityScore) || 0))
        ),
      }))
      .sort((a, b) => a.rank - b.rank);

    return {
      ...obj,
      targetVariable: normalizedTarget,
      algorithmRankings: sortedRankings,
    };
  });

  return parsed;
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new Error(`${label} timed out after ${Math.round(ms / 1000)}s. Please try again.`));
    }, ms);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

function formatGeminiError(err: unknown): { status: number; message: string; code: string } {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403') || lower.includes('not configured')) {
    return {
      status: 403,
      code: 'AUTH_ERROR',
      message: 'Gemini API key is missing or invalid. Please check your GEMINI_API_KEY configuration in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota') || lower.includes('rate limit')) {
    return {
      status: 429,
      code: 'RATE_LIMIT',
      message: 'Gemini API rate limit or quota exceeded. Wait a moment and retry, or switch to Gemini 2.5 Flash.',
    };
  }
  if (lower.includes('timed out') || lower.includes('timeout')) {
    return {
      status: 504,
      code: 'TIMEOUT',
      message: msg,
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message: 'The selected Gemini model is unavailable right now. Please try Gemini 2.5 Flash.',
    };
  }
  return {
    status: 500,
    code: 'GEMINI_ERROR',
    message: msg || 'Failed to generate analysis from Gemini.',
  };
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', hasKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post('/api/analyze', async (req: Request, res: Response) => {
    try {
      const { profileSummary, sampleRows, businessContext, model } = req.body ?? {};

      if (!profileSummary || typeof profileSummary !== 'object') {
        res.status(400).json({ error: 'Missing dataset profile summary.', code: 'BAD_REQUEST' });
        return;
      }

      const selectedModel = ALLOWED_MODELS.has(model) ? String(model) : 'gemini-2.5-flash';
      const trimmedSampleRows = Array.isArray(sampleRows) ? sampleRows.slice(0, 25) : [];
      const userContext =
        typeof businessContext === 'string' && businessContext.trim().length > 0
          ? businessContext.trim().slice(0, 1500)
          : '';

      const systemInstruction = [
        'You are a senior data scientist and ML consultant.',
        'Base every recommendation strictly on the dataset summary and sample rows provided.',
        'You are not limited to any predefined list of algorithms; recommend whichever algorithms and techniques are genuinely best for this exact dataset, including modern, gradient-boosted, neural, probabilistic, time-series, NLP, or specialised ones.',
        'Every recommendation must reference actual column names, distributions, missingness, skewness, cardinality, correlations, or sample patterns observed in the summary.',
        'Return 2 to 5 distinct analytical objectives tailored to this dataset, and at least 4 to 5 ranked algorithms per objective ordered by rank (1 = best), with suitabilityScore (0-100) and a clearly justified bestAlgorithm.',
        'For unsupervised objectives (clustering, anomaly detection, dimensionality reduction, association), set targetVariable to null.',
        'Respond ONLY with valid JSON matching the schema.',
      ].join(' ');

      const promptParts = [
        'Analyze this dataset profile and sample rows to produce a tailored data science & machine learning advisory report.',
        userContext ? `Business Context / User Goal:\n${userContext}` : 'Business Context / User Goal: Not specified — infer realistic high-value objectives from the dataset structure.',
        `Dataset Profile Summary (JSON):\n${JSON.stringify(profileSummary)}`,
        `Sample Rows (${trimmedSampleRows.length} rows):\n${JSON.stringify(trimmedSampleRows)}`,
      ];

      const ai = getGeminiClient();

      const invokeGemini = async (extraInstruction?: string): Promise<string> => {
        const contents = extraInstruction
          ? `${promptParts.join('\n\n')}\n\nIMPORTANT: ${extraInstruction}`
          : promptParts.join('\n\n');

        const response = await withTimeout(
          ai.models.generateContent({
            model: selectedModel,
            contents,
            config: {
              systemInstruction,
              responseMimeType: 'application/json',
              responseSchema: ADVISOR_RESPONSE_SCHEMA,
            },
          }),
          REQUEST_TIMEOUT_MS,
          'Gemini analysis'
        );

        return response.text ?? '';
      };

      let rawText = await invokeGemini();
      let parsed: Record<string, unknown> | null = null;

      try {
        parsed = JSON.parse(stripCodeFences(rawText));
      } catch {
        // Retry once if JSON parsing fails
        rawText = await invokeGemini(
          'Your previous response was not valid JSON. Output strictly valid JSON matching the schema without markdown code fences or extra prose.'
        );
        parsed = JSON.parse(stripCodeFences(rawText));
      }

      if (!parsed || typeof parsed !== 'object') {
        throw new Error('Gemini returned an empty or malformed response.');
      }

      const normalized = normalizeParsedReport(parsed);
      res.json({ report: normalized, model: selectedModel });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({
        error: formatted.message,
        code: formatted.code,
      });
    }
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    try {
      const { profileSummary, analysisResult, messages, question, model } = req.body ?? {};

      if (typeof question !== 'string' || question.trim().length === 0) {
        res.status(400).json({ error: 'Please enter a question.', code: 'BAD_REQUEST' });
        return;
      }

      const selectedModel = ALLOWED_MODELS.has(model) ? String(model) : 'gemini-2.5-flash';
      const history = Array.isArray(messages) ? messages.slice(-12) : [];

      const systemInstruction = [
        'You are a senior data scientist and ML consultant answering follow-up questions about a user dataset.',
        'Ground every answer specifically in the dataset profile summary and previous advisory report provided below.',
        'Be practical, concrete, and concise. Reference exact column names, metrics, and recommended models when helpful.',
      ].join(' ');

      const contextPreamble = [
        `Dataset Profile Summary:\n${JSON.stringify(profileSummary ?? {})}`,
        `Previous Advisory Report:\n${JSON.stringify(analysisResult ?? {})}`,
      ].join('\n\n');

      const transcript = history
        .map((m: { role?: string; content?: string }) => {
          const speaker = m.role === 'assistant' ? 'Advisor' : 'User';
          return `${speaker}: ${String(m.content ?? '').slice(0, 2000)}`;
        })
        .join('\n\n');

      const prompt = [
        contextPreamble,
        transcript ? `Conversation so far:\n${transcript}` : '',
        `User's new question:\n${question.trim().slice(0, 2000)}`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const ai = getGeminiClient();
      const response = await withTimeout(
        ai.models.generateContent({
          model: selectedModel,
          contents: prompt,
          config: {
            systemInstruction,
          },
        }),
        60_000,
        'Advisor chat'
      );

      const reply = (response.text ?? '').trim();
      if (!reply) {
        throw new Error('Empty response received from Gemini.');
      }

      res.json({ reply });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({
        error: formatted.message,
        code: formatted.code,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*path}', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`AI-Powered Data Analytics Advisor listening on http://0.0.0.0:${port}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
