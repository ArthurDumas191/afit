import { z } from 'zod';
import {
  localDateSchema,
  workoutCategorySchema,
  workoutExerciseSchema,
} from '../schemas/domain';
import type { Workout, WorkoutExercise } from '../types/domain';

/** Limite de tamanho do áudio em base64 (~3.75 MB binário, folga grande para 120s leve). */
export const MAX_AUDIO_BASE64_LENGTH = 5 * 1024 * 1024;

export const ALLOWED_AUDIO_MIME_TYPES = [
  'audio/mp4',
  'audio/webm',
  'audio/ogg',
  'audio/aac',
  'audio/wav',
  'audio/mpeg',
  'audio/flac',
] as const;

export type AllowedAudioMimeType = (typeof ALLOWED_AUDIO_MIME_TYPES)[number];

/**
 * Remove sufixos como `;codecs=opus` ou `;codecs=mp4a.40.2` para compatibilidade
 * com `inlineData.mimeType` da API do Gemini.
 */
export function sanitizeAudioMimeType(raw?: string | null): AllowedAudioMimeType {
  if (!raw) return 'audio/mp4';
  const base = raw.split(';')[0]?.trim().toLowerCase() ?? '';
  if (base === 'audio/x-m4a' || base === 'audio/m4a') return 'audio/mp4';
  if (base === 'audio/mp3') return 'audio/mpeg';
  if ((ALLOWED_AUDIO_MIME_TYPES as readonly string[]).includes(base)) {
    return base as AllowedAudioMimeType;
  }
  return 'audio/mp4';
}

/**
 * Escolhe o primeiro mimeType suportado pelo navegador atual.
 * Prioriza `audio/mp4` no iPhone Safari e `audio/webm` no Chrome/Android.
 */
export function chooseSupportedMimeType(
  isSupported: (mime: string) => boolean,
): string | undefined {
  const candidates = [
    'audio/mp4',
    'audio/mp4;codecs=mp4a.40.2',
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/aac',
  ];
  for (const candidate of candidates) {
    if (isSupported(candidate)) return candidate;
  }
  return undefined;
}

export const parseWorkoutRequestSchema = z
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

const geminiStrengthExerciseSchema = z.object({
  kind: z.literal('strength'),
  name: z.string().trim().min(1).max(100),
  isBodyweight: z.boolean().optional().default(false),
  weightKg: z.number().min(0).max(600),
  reps: z.array(z.number().int().min(1).max(300)).min(1),
  notes: z.string().max(300).optional(),
});

const geminiActivityExerciseSchema = z.object({
  kind: z.enum(['cardio', 'mobility']),
  name: z.string().trim().min(1).max(100),
  durationMin: z.number().min(1).max(600).optional(),
  distanceKm: z.number().min(0).max(300).optional(),
  intensity: z.string().max(60).optional(),
  notes: z.string().max(300).optional(),
});

export const geminiWorkoutResponseSchema = z.object({
  title: z.string().trim().min(1).max(80),
  category: workoutCategorySchema,
  transcript: z.string().max(4000).optional().default(''),
  exercises: z
    .array(z.discriminatedUnion('kind', [geminiStrengthExerciseSchema, geminiActivityExerciseSchema]))
    .min(1),
});

export const parseWorkoutApiSuccessSchema = z.object({
  workout: z.object({
    id: z.string().min(1),
    date: localDateSchema,
    title: z.string().trim().min(1),
    category: workoutCategorySchema,
    rawTranscript: z.string().optional(),
    exercises: z.array(workoutExerciseSchema).min(1),
  }),
  transcript: z.string().optional(),
  modelUsed: z.string().optional(),
});

export function buildWorkoutFromGemini(
  aiData: z.infer<typeof geminiWorkoutResponseSchema>,
  localDate: string,
  fallbackTranscript = '',
): Workout {
  const stamp = Date.now();
  const exercises: WorkoutExercise[] = aiData.exercises.map((ex, idx) => {
    const id = `ex-${stamp}-${idx}`;
    if (ex.kind === 'strength') {
      return {
        id,
        kind: 'strength',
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

  return {
    id: `w-${stamp}`,
    date: localDate,
    title: aiData.title,
    category: aiData.category,
    rawTranscript: aiData.transcript || fallbackTranscript || undefined,
    exercises,
  };
}
