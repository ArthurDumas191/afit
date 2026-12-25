import { getExerciseKey } from '@/engine/normalize';
import type { StrengthExercise, Workout, WorkoutExercise } from '@/types/domain';

export type ComparisonStatus = 'up' | 'down' | 'same' | 'first' | 'bodyweight';

export interface ExerciseComparison {
  exerciseKey: string;
  status: ComparisonStatus;
  deltaKg: number;
  /** Ex.: "▲ +5 kg" ou "▼ -5 kg". Nulo para igual, primeira vez ou peso corporal (0 kg). */
  badgeText: string | null;
  previousDate: string | null;
  previousTitle: string | null;
  previousWeightKg: number | null;
  previousReps: number[] | null;
  /** Resumo curto da última vez (ex.: "80 kg · 10, 10, 9 · 20/12"). */
  previousSummary: string | null;
}

function shortDate(dateStr: string): string {
  const [, m, d] = dateStr.split('-');
  return `${d}/${m}`;
}

function sortWorkoutsDesc(workouts: readonly Workout[]): Workout[] {
  return [...workouts].sort((a, b) => {
    const byDate = b.date.localeCompare(a.date);
    if (byDate !== 0) return byDate;
    return b.id.localeCompare(a.id);
  });
}

function findPreviousStrengthEntry(
  exerciseName: string,
  workouts: readonly Workout[],
  options?: { excludeWorkoutId?: string; beforeWorkout?: Pick<Workout, 'id' | 'date'> },
): { workout: Workout; exercise: StrengthExercise } | null {
  const targetKey = getExerciseKey(exerciseName);
  if (!targetKey) return null;

  const sorted = sortWorkoutsDesc(workouts);

  for (const w of sorted) {
    if (options?.excludeWorkoutId && w.id === options.excludeWorkoutId) continue;
    if (options?.beforeWorkout) {
      const isBefore =
        w.date < options.beforeWorkout.date ||
        (w.date === options.beforeWorkout.date && w.id < options.beforeWorkout.id);
      if (!isBefore) continue;
    }

    const match = w.exercises.find(
      (ex): ex is StrengthExercise =>
        ex.kind === 'strength' && getExerciseKey(ex.name) === targetKey,
    );
    if (match) {
      return { workout: w, exercise: match };
    }
  }

  return null;
}

/**
 * Compara o peso total único atual de um exercício contra a última vez que
 * aquele mesmo exercício apareceu em QUALQUER treino (independente do título).
 *
 * Regras visuais estritas:
 * - subiu (`up`): verde (#15803D / #DCFCE7) -> "▲ +X kg"
 * - desceu (`down`): âmbar escuro (#B45309 / #FEF3C7) -> "▼ -X kg"
 * - igual (`same`), primeira vez (`first`) ou peso corporal 0 kg (`bodyweight`): sem badge
 */
export function compareStrengthExercise(
  current: Pick<StrengthExercise, 'name' | 'weightKg' | 'isBodyweight'>,
  workouts: readonly Workout[],
  options?: { excludeWorkoutId?: string; beforeWorkout?: Pick<Workout, 'id' | 'date'> },
): ExerciseComparison {
  const exerciseKey = getExerciseKey(current.name);
  const prev = findPreviousStrengthEntry(current.name, workouts, options);

  if (!prev) {
    return {
      exerciseKey,
      status: current.isBodyweight || current.weightKg === 0 ? 'bodyweight' : 'first',
      deltaKg: 0,
      badgeText: null,
      previousDate: null,
      previousTitle: null,
      previousWeightKg: null,
      previousReps: null,
      previousSummary: null,
    };
  }

  const prevRepsText = prev.exercise.reps.join(', ');
  const prevDateText = shortDate(prev.workout.date);

  if (current.isBodyweight || current.weightKg === 0) {
    return {
      exerciseKey,
      status: 'bodyweight',
      deltaKg: 0,
      badgeText: null,
      previousDate: prev.workout.date,
      previousTitle: prev.workout.title,
      previousWeightKg: prev.exercise.weightKg,
      previousReps: prev.exercise.reps,
      previousSummary: `${prevRepsText} · ${prevDateText}`,
    };
  }

  const prevWeight = prev.exercise.weightKg;
  const previousSummary = `${prevWeight} kg · ${prevRepsText} · ${prevDateText}`;

  if (prevWeight === 0) {
    return {
      exerciseKey,
      status: 'first',
      deltaKg: 0,
      badgeText: null,
      previousDate: prev.workout.date,
      previousTitle: prev.workout.title,
      previousWeightKg: prevWeight,
      previousReps: prev.exercise.reps,
      previousSummary,
    };
  }

  const deltaKg = Number((current.weightKg - prevWeight).toFixed(1));

  if (Math.abs(deltaKg) < 0.05) {
    return {
      exerciseKey,
      status: 'same',
      deltaKg: 0,
      badgeText: null,
      previousDate: prev.workout.date,
      previousTitle: prev.workout.title,
      previousWeightKg: prevWeight,
      previousReps: prev.exercise.reps,
      previousSummary,
    };
  }

  if (deltaKg > 0) {
    return {
      exerciseKey,
      status: 'up',
      deltaKg,
      badgeText: `▲ +${deltaKg} kg`,
      previousDate: prev.workout.date,
      previousTitle: prev.workout.title,
      previousWeightKg: prevWeight,
      previousReps: prev.exercise.reps,
      previousSummary,
    };
  }

  return {
    exerciseKey,
    status: 'down',
    deltaKg,
    badgeText: `▼ ${deltaKg} kg`,
    previousDate: prev.workout.date,
    previousTitle: prev.workout.title,
    previousWeightKg: prevWeight,
    previousReps: prev.exercise.reps,
    previousSummary,
  };
}

export function getComparisonBadgeStyle(status: ComparisonStatus): {
  color: string;
  backgroundColor: string;
} | null {
  if (status === 'up') {
    return { color: '#15803D', backgroundColor: '#DCFCE7' };
  }
  if (status === 'down') {
    return { color: '#B45309', backgroundColor: '#FEF3C7' };
  }
  return null;
}

export interface ExerciseTimelineEntry {
  workoutId: string;
  date: string;
  title: string;
  exercise: WorkoutExercise;
  comparison: ExerciseComparison | null;
}

/**
 * Linha do tempo completa de um exercício através de TODOS os treinos
 * (independente do título), do mais recente para o mais antigo.
 */
export function buildExerciseTimeline(
  exerciseName: string,
  workouts: readonly Workout[],
): ExerciseTimelineEntry[] {
  const targetKey = getExerciseKey(exerciseName);
  if (!targetKey) return [];

  const desc = sortWorkoutsDesc(workouts);
  const entries: ExerciseTimelineEntry[] = [];

  for (const w of desc) {
    const match = w.exercises.find((ex) => getExerciseKey(ex.name) === targetKey);
    if (!match) continue;

    const comparison =
      match.kind === 'strength'
        ? compareStrengthExercise(match, workouts, {
            excludeWorkoutId: w.id,
            beforeWorkout: { id: w.id, date: w.date },
          })
        : null;

    entries.push({
      workoutId: w.id,
      date: w.date,
      title: w.title,
      exercise: match,
      comparison,
    });
  }

  return entries;
}

/** Lista única de exercícios já registrados para busca rápida em "Comparar". */
export function listUniqueExercises(
  workouts: readonly Workout[],
): Array<{ key: string; name: string; kind: WorkoutExercise['kind']; count: number; lastDate: string }> {
  const map = new Map<
    string,
    { key: string; name: string; kind: WorkoutExercise['kind']; count: number; lastDate: string }
  >();

  for (const w of sortWorkoutsDesc(workouts)) {
    for (const ex of w.exercises) {
      const key = getExerciseKey(ex.name);
      if (!key) continue;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, {
          key,
          name: ex.name,
          kind: ex.kind,
          count: 1,
          lastDate: w.date,
        });
      }
    }
  }

  return [...map.values()].sort((a, b) => b.lastDate.localeCompare(a.lastDate));
}

export function buildTitleSuggestions(workouts: readonly Workout[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];

  const push = (title: string) => {
    const clean = title.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(clean);
  };

  for (const w of sortWorkoutsDesc(workouts)) {
    push(w.title);
  }
  for (const starter of ['Full Body Costas', 'Full Body Peito', 'Full Body Pernas', 'Corrida', 'Bike', 'Mobilidade']) {
    push(starter);
  }
  return out.slice(0, 8);
}

export function inferWorkoutCategory(exercises: readonly WorkoutExercise[]): Workout['category'] {
  if (exercises.length === 0) return 'forca';
  const hasStrength = exercises.some((e) => e.kind === 'strength');
  const hasCardio = exercises.some((e) => e.kind === 'cardio');
  const hasMobility = exercises.some((e) => e.kind === 'mobility');

  const kinds = (hasStrength ? 1 : 0) + (hasCardio ? 1 : 0) + (hasMobility ? 1 : 0);
  if (kinds > 1) return 'misto';
  if (hasCardio) return 'cardio';
  if (hasMobility) return 'mobilidade';
  return 'forca';
}
