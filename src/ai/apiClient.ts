import { parseWorkoutApiSuccessSchema, sanitizeAudioMimeType } from '@/ai/audioUtils';
import type { Workout } from '@/types/domain';

export type ApiParseResult =
  | { ok: true; workout: Workout; transcript: string }
  | { ok: false; reason: 'unauthorized' | 'unavailable'; message: string };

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
      reason: 'unavailable',
      message: 'Sem internet agora — use o texto ou os exemplos abaixo.',
    };
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 35_000);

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

    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      return {
        ok: false,
        reason: 'unavailable',
        message: 'IA indisponível neste ambiente — use o modo texto.',
      };
    }

    const body = (await res.json()) as { error?: string; workout?: unknown; transcript?: string };

    if (res.status === 401) {
      return {
        ok: false,
        reason: 'unauthorized',
        message: body.error ?? 'PIN inválido ou ausente.',
      };
    }

    if (!res.ok) {
      return {
        ok: false,
        reason: 'unavailable',
        message: body.error ?? 'IA indisponível agora — use o modo texto.',
      };
    }

    const parsed = parseWorkoutApiSuccessSchema.safeParse(body);
    if (!parsed.success) {
      return {
        ok: false,
        reason: 'unavailable',
        message: 'Resposta da IA inválida — use o modo texto.',
      };
    }

    return {
      ok: true,
      workout: parsed.data.workout,
      transcript: parsed.data.transcript ?? parsed.data.workout.rawTranscript ?? '',
    };
  } catch {
    return {
      ok: false,
      reason: 'unavailable',
      message: 'Não foi possível conectar à IA — usando modo texto local.',
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
