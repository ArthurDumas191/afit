import type { z } from 'zod';
import type {
  activityExerciseSchema,
  avatarBottomStyleSchema,
  avatarConfigSchema,
  avatarHairStyleSchema,
  avatarShoeStyleSchema,
  avatarTopStyleSchema,
  backupPayloadSchema,
  persistedStateSchema,
  strengthExerciseSchema,
  workoutCategorySchema,
  workoutExerciseSchema,
  workoutSchema,
} from '../schemas/domain';

export type AvatarHairStyle = z.infer<typeof avatarHairStyleSchema>;
export type AvatarTopStyle = z.infer<typeof avatarTopStyleSchema>;
export type AvatarBottomStyle = z.infer<typeof avatarBottomStyleSchema>;
export type AvatarShoeStyle = z.infer<typeof avatarShoeStyleSchema>;
export type AvatarConfig = z.infer<typeof avatarConfigSchema>;

export type WorkoutCategory = z.infer<typeof workoutCategorySchema>;
export type StrengthExercise = z.infer<typeof strengthExerciseSchema>;
export type ActivityExercise = z.infer<typeof activityExerciseSchema>;
export type WorkoutExercise = z.infer<typeof workoutExerciseSchema>;
export type Workout = z.infer<typeof workoutSchema>;

export type PersistedState = z.infer<typeof persistedStateSchema>;
export type BackupPayload = z.infer<typeof backupPayloadSchema>;
