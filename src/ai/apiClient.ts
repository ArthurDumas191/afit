import { parseWorkoutApiSuccessSchema, sanitizeAudioMimeType } from '@/ai/audioUtils';
import type { Workout } from '@/types/domain';

export type ApiParseResult =
  | { ok: true; workout: Workout; transcript: string; modelUsed?: string }
  | { ok: false; reason: 'unauthorized' | 'retryable' | 'unavailable'; message: string };

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Falha ao ler áudio gravado.'));
    reader.readAsDataURL(blob);
  });
}

export async function parseWorkoutViaApi(input: {
  audioBase64?: string;
  mimeType?: string;
  text?: string;
  localDate: string;
  knownExercises: string[];
  pin: string;
}): Promise<ApiParseResult> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      ok: false,
      reason: 'retryable',
      message: 'Sem internet agora — tente novamente ou use o modo texto.',
    };
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 38_000);

  try {
    const res = await fetch('/api/parse-workout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(input.pin.trim() ? { 'x-app-pin': input.pin.trim() } : {}),
      },
      body: JSON.stringify({
        audioBase64: input.audioBase64,
        mimeType: input.mimeType ? sanitizeAudioMimeType(input.mimeType) : undefined,
        text: input.text,
        localDate: input.localDate,
        knownExercises: input.knownExercises.slice(0, 150),
      }),
      signal: controller.signal,
    });

    const contentType = (res.headers.get('content-type') ?? '').toLowerCase();

    // Rota ausente no Vite dev local (404 ou SPA fallback devolvendo text/html)
    if (res.status === 404 || (contentType.includes('text/html') && res.status < 500)) {
      return {
        ok: false,
        reason: 'unavailable',
        message: 'IA indisponível neste ambiente — abra pelo link da Vercel ou use o modo texto abaixo.',
      };
    }

    if (!contentType.includes('application/json')) {
      return {
        ok: false,
        reason: res.status === 503 || res.status === 429 ? 'retryable' : 'unavailable',
        message: `Erro no servidor da IA (HTTP ${res.status}). Use o modo texto abaixo.`,
      };
    }

    const body = (await res.json()) as {
      error?: string;
      workout?: unknown;
      transcript?: string;
      modelUsed?: string;
    };

    if (res.status === 401) {
      return {
        ok: false,
        reason: 'unauthorized',
        message: body.error ?? 'PIN inválido ou ausente.',
      };
    }

    if (res.status === 503 || res.status === 429) {
      return {
        ok: false,
        reason: 'retryable',
        message:
          body.error ??
          'A IA está temporariamente com demanda alta. Toque em tentar novamente em alguns segundos ou use o modo texto.',
      };
    }

    if (!res.ok) {
      return {
        ok: false,
        reason: 'unavailable',
        message: body.error ?? `Erro da IA (HTTP ${res.status}).`,
      };
    }

    const parsed = parseWorkoutApiSuccessSchema.safeParse(body);
    if (!parsed.success) {
      return {
        ok: false,
        reason: 'unavailable',
        message: 'Resposta da IA inválida — use o modo texto abaixo.',
      };
    }

    return {
      ok: true,
      workout: parsed.data.workout,
      transcript: parsed.data.transcript ?? parsed.data.workout.rawTranscript ?? '',
      modelUsed: parsed.data.modelUsed,
    };
  } catch {
    return {
      ok: false,
      reason: 'retryable',
      message: 'Erro de conexão com a IA — toque em tentar novamente ou use o modo texto.',
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
