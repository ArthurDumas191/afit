import { z } from 'zod';

/** String de data local YYYY-MM-DD (sem deslocamento por UTC). */
export const localDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data deve estar no formato YYYY-MM-DD');

export const hexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Cor deve estar no formato #RRGGBB');

export const avatarHairStyleSchema = z.enum(['bald', 'short', 'curly', 'bun', 'cap']);
export const avatarTopStyleSchema = z.enum(['tshirt', 'tank', 'hoodie']);
export const avatarBottomStyleSchema = z.enum(['shorts', 'pants']);
export const avatarShoeStyleSchema = z.enum(['minimal', 'runner', 'high']);

export const avatarConfigSchema = z.object({
  hairStyle: avatarHairStyleSchema,
  hairColor: hexColorSchema,
  topStyle: avatarTopStyleSchema,
  bottomStyle: avatarBottomStyleSchema,
  shoeStyle: avatarShoeStyleSchema,
  outfitColor: hexColorSchema,
  skinTone: hexColorSchema,
});

export const workoutCategorySchema = z.enum(['forca', 'cardio', 'mobilidade', 'misto']);

export const strengthExerciseSchema = z.object({
  id: z.string().min(1),
  kind: z.literal('strength'),
  name: z.string().trim().min(1),
  isBodyweight: z.boolean().default(false),
  /** Peso TOTAL único aplicado a todas as séries; 0 se peso corporal. */
  weightKg: z.number().min(0).max(600),
  /** Lista de repetições por série (ex.: [10, 10, 9]). */
  reps: z.array(z.number().int().min(1).max(300)).min(1),
  notes: z.string().max(300).optional(),
});

export const activityExerciseSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(['cardio', 'mobility']),
  name: z.string().trim().min(1),
  durationMin: z.number().min(1).max(600).optional(),
  distanceKm: z.number().min(0).max(300).optional(),
  intensity: z.string().max(60).optional(),
  notes: z.string().max(300).optional(),
});

export const workoutExerciseSchema = z.discriminatedUnion('kind', [
  strengthExerciseSchema,
  activityExerciseSchema,
]);

export const workoutSchema = z.object({
  id: z.string().min(1),
  date: localDateSchema,
  title: z.string().trim().min(1),
  category: workoutCategorySchema,
  rawTranscript: z.string().optional(),
  exercises: z.array(workoutExerciseSchema),
});

export const MVP_SCHEMA_VERSION = 4;

export const persistedStateSchema = z.object({
  schemaVersion: z.literal(MVP_SCHEMA_VERSION),
  userName: z.string().trim().min(1).max(40),
  avatar: avatarConfigSchema,
  workouts: z.array(workoutSchema),
  isDemoData: z.boolean().default(false),
});

export const backupPayloadSchema = z.object({
  schemaVersion: z.literal(MVP_SCHEMA_VERSION),
  exportedAt: localDateSchema,
  userName: z.string().trim().min(1).max(40),
  avatar: avatarConfigSchema,
  workouts: z.array(workoutSchema),
});
