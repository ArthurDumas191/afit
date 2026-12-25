import { timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  buildWorkoutFromGemini,
  geminiWorkoutResponseSchema,
  parseWorkoutRequestSchema,
  sanitizeAudioMimeType,
} from '../src/ai/audioUtils';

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

export default async function handler(req: VercelLikeRequest, res: VercelLikeResponse) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Método não permitido. Use POST.' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim();
  const expectedPin = process.env.APP_PIN?.trim();

  if (!apiKey || !model || !expectedPin) {
    sendJson(res, 503, {
      error: 'Servidor de IA não configurado (defina GEMINI_API_KEY, GEMINI_MODEL e APP_PIN).',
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

  const parsedReq = parseWorkoutRequestSchema.safeParse(rawBody);
  if (!parsedReq.success) {
    sendJson(res, 400, {
      error: parsedReq.error.issues[0]?.message ?? 'Dados de entrada inválidos.',
    });
    return;
  }

  const { audioBase64, mimeType, text, localDate, knownExercises } = parsedReq.data;
  const parts: Array<Record<string, unknown>> = [
    { text: buildSystemPrompt(knownExercises) },
  ];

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

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const geminiRes = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!geminiRes.ok) {
      const status = geminiRes.status === 429 ? 429 : 502;
      sendJson(res, status, {
        error:
          geminiRes.status === 429
            ? 'Limite da IA atingido agora. Tente de novo em instantes ou use o modo texto.'
            : 'Falha ao processar o áudio na IA.',
      });
      return;
    }

    const geminiJson = (await geminiRes.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };

    const rawText = geminiJson.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    if (!rawText) {
      sendJson(res, 502, { error: 'A IA não retornou conteúdo estruturado.' });
      return;
    }

    const cleanedJsonText = rawText
      .replace(/^```json\s*/i, '')
      .replace(/```$/i, '')
      .trim();

    let candidateObj: unknown;
    try {
      candidateObj = JSON.parse(cleanedJsonText);
    } catch {
      sendJson(res, 502, { error: 'A IA retornou um formato inesperado.' });
      return;
    }

    const validatedAi = geminiWorkoutResponseSchema.safeParse(candidateObj);
    if (!validatedAi.success) {
      sendJson(res, 502, { error: 'A resposta da IA não passou na validação do treino.' });
      return;
    }

    const workout = buildWorkoutFromGemini(validatedAi.data, localDate, text ?? '');
    sendJson(res, 200, {
      workout,
      transcript: validatedAi.data.transcript || text || '',
    });
  } catch {
    sendJson(res, 502, { error: 'Erro de conexão ao consultar a IA.' });
  }
}
