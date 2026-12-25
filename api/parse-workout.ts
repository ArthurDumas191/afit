import { timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { z } from 'zod';

/**
 * Função serverless 100% autocontida (zero imports relativos para ../src/)
 * para evitar ERR_MODULE_NOT_FOUND no runtime ESM da Vercel.
 */

const MAX_AUDIO_BASE64_LENGTH = 5 * 1024 * 1024;
const PER_MODEL_TIMEOUT_MS = 11_000;
const FALLBACK_RETRY_DELAY_MS = 600;
const FALLBACK_MODELS = ['gemini-3.1-flash-lite', 'gemini-3.6-flash'] as const;

const HIGH_DEMAND_ERROR_MESSAGE =
  'A IA está temporariamente com demanda alta. Toque em tentar novamente em alguns segundos ou use o modo texto.';

const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/mp4',
  'audio/webm',
  'audio/ogg',
  'audio/aac',
  'audio/wav',
  'audio/mpeg',
  'audio/flac',
]);

function sanitizeAudioMimeType(raw?: string | null): string {
  if (!raw) return 'audio/mp4';
  const base = raw.split(';')[0]?.trim().toLowerCase() ?? '';
  if (base === 'audio/x-m4a' || base === 'audio/m4a') return 'audio/mp4';
  if (base === 'audio/mp3') return 'audio/mpeg';
  return ALLOWED_AUDIO_MIME_TYPES.has(base) ? base : 'audio/mp4';
}

function buildModelQueue(primaryModel: string): string[] {
  const seen = new Set<string>();
  const queue: string[] = [];
  for (const candidate of [primaryModel, ...FALLBACK_MODELS]) {
    const clean = candidate.trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    queue.push(clean);
  }
  return queue;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isPermanentGeminiError(status: number, detail: string): boolean {
  if (status === 400 || status === 401 || status === 403) return true;
  if (/api[_\s]?key|invalid key|unauthorized|permission denied/i.test(detail)) {
    return true;
  }
  return false;
}

function isTransientGeminiError(status: number, detail: string): boolean {
  if (status === 503 || status === 429 || status === 500) return true;
  if (/overloaded|high demand|quota|unavailable|try again|resource exhausted/i.test(detail)) {
    return true;
  }
  return false;
}

const localDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data deve estar no formato YYYY-MM-DD');

const requestSchema = z
  .object({
    audioBase64: z.string().min(1).max(MAX_AUDIO_BASE64_LENGTH).optional(),
    mimeType: z.string().max(120).optional(),
    text: z.string().trim().min(1).max(4000).optional(),
    localDate: localDateSchema,
    knownExercises: z.array(z.string().trim().min(1).max(80)).max(200).default([]),
  })
  .refine((data) => Boolean(data.audioBase64 || data.text), {
    message: 'Envie um áudio ou um texto de treino.',
  });

const geminiStrengthSchema = z.object({
  kind: z.literal('strength'),
  name: z.string().trim().min(1).max(100),
  isBodyweight: z.boolean().optional().default(false),
  weightKg: z.number().min(0).max(600),
  reps: z.array(z.number().int().min(1).max(300)).min(1),
  notes: z.string().max(300).optional(),
});

const geminiActivitySchema = z.object({
  kind: z.enum(['cardio', 'mobility']),
  name: z.string().trim().min(1).max(100),
  durationMin: z.number().min(1).max(600).optional(),
  distanceKm: z.number().min(0).max(300).optional(),
  intensity: z.string().max(60).optional(),
  notes: z.string().max(300).optional(),
});

const geminiResponseSchema = z.object({
  title: z.string().trim().min(1).max(80),
  category: z.enum(['forca', 'cardio', 'mobilidade', 'misto']),
  transcript: z.string().max(4000).optional().default(''),
  exercises: z
    .array(z.discriminatedUnion('kind', [geminiStrengthSchema, geminiActivitySchema]))
    .min(1),
});

interface VercelLikeRequest extends IncomingMessage {
  body?: unknown;
  method?: string;
  headers: IncomingMessage['headers'];
}

interface VercelLikeResponse extends ServerResponse {
  status?: (code: number) => VercelLikeResponse;
  json?: (payload: unknown) => void;
}

function sendJson(res: VercelLikeResponse, status: number, payload: unknown): void {
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    const next = res.status(status);
    if (typeof next.json === 'function') {
      next.json(payload);
      return;
    }
  }
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function isPinValid(provided: string | undefined, expected: string): boolean {
  if (!provided || !expected) return false;
  const bufA = Buffer.from(provided.trim(), 'utf8');
  const bufB = Buffer.from(expected.trim(), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

async function readJsonBody(req: VercelLikeRequest): Promise<unknown> {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') return JSON.parse(req.body);
    return req.body;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

function buildSystemPrompt(knownExercises: string[]): string {
  const knownList =
    knownExercises.length > 0
      ? knownExercises.join(', ')
      : '(nenhum exercício registrado ainda)';

  return [
    'Você é um assistente especialista em registrar treinos de academia em português do Brasil.',
    'Ouça o áudio (ou leia o texto) e retorne APENAS um JSON válido seguindo exatamente o formato:',
    '{',
    '  "title": string,',
    '  "category": "forca" | "cardio" | "mobilidade" | "misto",',
    '  "transcript": string,',
    '  "exercises": [',
    '    { "kind": "strength", "name": string, "isBodyweight": boolean, "weightKg": number, "reps": number[], "notes"?: string },',
    '    { "kind": "cardio" | "mobility", "name": string, "durationMin"?: number, "distanceKm"?: number, "intensity"?: string, "notes"?: string }',
    '  ]',
    '}',
    '',
    'Regras obrigatórias:',
    '- Entenda fala natural, pausas, gírias de academia e autocorreções (ex.: "fiz 3... não, foram 4").',
    '- Título 100% livre (ex.: "hoje fiz full body costas" -> "Full Body Costas"). Se não for citado, escolha um título curto coerente.',
    '- PESO ÚNICO TOTAL por exercício em séries retas: "supino 80 kg, 10, 9 e 8" -> weightKg: 80, reps: [10, 9, 8].',
    '- Se houver conta explícita (ex.: "20 da barra mais 30 de cada lado"), some automaticamente (weightKg: 80) e coloque a conta em "notes".',
    '- Peso corporal / calistenia ("barra fixa 8, 7 e 6") -> isBodyweight: true, weightKg: 0, reps: [8, 7, 6].',
    '- Cardio, bike e mobilidade: use kind "cardio" ou "mobility", preenchendo durationMin, distanceKm e intensity quando falados.',
    `- Padronize nomes de exercícios que já existem na lista do usuário: ${knownList}. (Ex.: se "Supino reto" estiver na lista e a pessoa falar "supino", use "Supino reto".) Para exercícios novos, aceite livremente com boa capitalização.`,
    '- Preencha "transcript" com uma transcrição limpa e fiel do que foi dito.',
    '- Não invente exercícios não mencionados. Retorne somente o JSON.',
  ].join('\n');
}

function scrubSecret(message: string, apiKey: string): string {
  return apiKey ? message.replaceAll(apiKey, '[REDACTED]') : message;
}

export default async function handler(req: VercelLikeRequest, res: VercelLikeResponse) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Método não permitido. Use POST.' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const primaryModel = process.env.GEMINI_MODEL?.trim();
  const expectedPin = process.env.APP_PIN?.trim();

  if (!apiKey || !primaryModel || !expectedPin) {
    const missing: string[] = [];
    if (!apiKey) missing.push('GEMINI_API_KEY');
    if (!primaryModel) missing.push('GEMINI_MODEL');
    if (!expectedPin) missing.push('APP_PIN');
    sendJson(res, 500, {
      error: `Variável(is) ausente(s) no servidor: ${missing.join(', ')}.`,
    });
    return;
  }

  const pinHeader = req.headers['x-app-pin'];
  const providedPin = Array.isArray(pinHeader) ? pinHeader[0] : pinHeader;
  if (!isPinValid(providedPin, expectedPin)) {
    sendJson(res, 401, { error: 'PIN inválido ou ausente. Confira seu PIN de acesso da IA.' });
    return;
  }

  let rawBody: unknown;
  try {
    rawBody = await readJsonBody(req);
  } catch {
    sendJson(res, 400, { error: 'Corpo JSON inválido.' });
    return;
  }

  const parsedReq = requestSchema.safeParse(rawBody);
  if (!parsedReq.success) {
    sendJson(res, 400, {
      error: parsedReq.error.issues[0]?.message ?? 'Dados de entrada inválidos.',
    });
    return;
  }

  const { audioBase64, mimeType, text, localDate, knownExercises } = parsedReq.data;
  const parts: Array<Record<string, unknown>> = [{ text: buildSystemPrompt(knownExercises) }];

  if (audioBase64) {
    parts.push({
      inlineData: {
        mimeType: sanitizeAudioMimeType(mimeType),
        data: audioBase64,
      },
    });
  } else if (text) {
    parts.push({ text: `Relato do treino:\n${text}` });
  }

  const requestPayload = JSON.stringify({
    contents: [{ role: 'user', parts }],
    generationConfig: {
      temperature: 0.1,
      responseMimeType: 'application/json',
    },
  });

  const modelQueue = buildModelQueue(primaryModel);
  let lastTransientFailure = false;
  let lastErrorStatus = 502;
  let lastErrorMessage = 'Falha ao processar o áudio na IA.';

  for (let i = 0; i < modelQueue.length; i += 1) {
    const model = modelQueue[i];
    const hasNext = i < modelQueue.length - 1;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), PER_MODEL_TIMEOUT_MS);

    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const geminiRes = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: requestPayload,
        signal: controller.signal,
      });

      if (!geminiRes.ok) {
        let detail = '';
        try {
          const errBody = (await geminiRes.json()) as { error?: { message?: string } };
          if (errBody.error?.message) {
            detail = scrubSecret(errBody.error.message, apiKey).slice(0, 180);
          }
        } catch {
          // ignora erro ao ler payload de erro
        }

        // Erro permanente: NÃO faz fallback
        if (isPermanentGeminiError(geminiRes.status, detail)) {
          sendJson(res, geminiRes.status === 400 ? 400 : 502, {
            error: detail
              ? `Erro do Gemini (${geminiRes.status}): ${detail}`
              : `Falha ao processar o áudio no Gemini (HTTP ${geminiRes.status}).`,
          });
          return;
        }

        // Erro temporário (503, 429, 500, demanda alta): tenta próximo modelo
        if (isTransientGeminiError(geminiRes.status, detail)) {
          lastTransientFailure = true;
          lastErrorStatus = 503;
          lastErrorMessage = HIGH_DEMAND_ERROR_MESSAGE;
          if (hasNext) {
            await delay(FALLBACK_RETRY_DELAY_MS);
            continue;
          }
          break;
        }

        lastErrorStatus = 502;
        lastErrorMessage = detail
          ? `Erro do Gemini (${geminiRes.status}): ${detail}`
          : `Falha ao processar o áudio no Gemini (HTTP ${geminiRes.status}).`;
        break;
      }

      const geminiJson = (await geminiRes.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };

      const rawText = geminiJson.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
      if (!rawText) {
        lastErrorStatus = 502;
        lastErrorMessage = 'A IA não retornou conteúdo estruturado.';
        break;
      }

      const cleanedJsonText = rawText
        .replace(/^```json\s*/i, '')
        .replace(/```$/i, '')
        .trim();

      let candidateObj: unknown;
      try {
        candidateObj = JSON.parse(cleanedJsonText);
      } catch {
        lastErrorStatus = 502;
        lastErrorMessage = 'A IA retornou JSON inválido.';
        break;
      }

      const validatedAi = geminiResponseSchema.safeParse(candidateObj);
      if (!validatedAi.success) {
        lastErrorStatus = 502;
        lastErrorMessage = `Resposta da IA fora do esquema esperado: ${validatedAi.error.issues[0]?.message ?? 'inválido'}.`;
        break;
      }

      const stamp = Date.now();
      const exercises = validatedAi.data.exercises.map((ex, idx) => {
        const id = `ex-${stamp}-${idx}`;
        if (ex.kind === 'strength') {
          return {
            id,
            kind: 'strength' as const,
            name: ex.name,
            isBodyweight: ex.isBodyweight || ex.weightKg === 0,
            weightKg: ex.isBodyweight ? 0 : ex.weightKg,
            reps: ex.reps,
            notes: ex.notes,
          };
        }
        return {
          id,
          kind: ex.kind,
          name: ex.name,
          durationMin: ex.durationMin,
          distanceKm: ex.distanceKm,
          intensity: ex.intensity,
          notes: ex.notes,
        };
      });

      const workout = {
        id: `w-${stamp}`,
        date: localDate,
        title: validatedAi.data.title,
        category: validatedAi.data.category,
        rawTranscript: validatedAi.data.transcript || text || undefined,
        exercises,
      };

      sendJson(res, 200, {
        workout,
        transcript: validatedAi.data.transcript || text || '',
        modelUsed: model,
      });
      return;
    } catch (err) {
      const isTimeout = err instanceof Error && err.name === 'AbortError';
      lastTransientFailure = true;
      lastErrorStatus = 503;
      lastErrorMessage = isTimeout ? HIGH_DEMAND_ERROR_MESSAGE : HIGH_DEMAND_ERROR_MESSAGE;
      if (hasNext) {
        await delay(FALLBACK_RETRY_DELAY_MS);
        continue;
      }
      break;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  sendJson(res, lastTransientFailure ? 503 : lastErrorStatus, {
    error: lastTransientFailure ? HIGH_DEMAND_ERROR_MESSAGE : lastErrorMessage,
  });
}
