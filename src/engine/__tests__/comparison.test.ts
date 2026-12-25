import { describe, expect, it } from 'vitest';
import {
  buildExerciseTimeline,
  buildTitleSuggestions,
  compareStrengthExercise,
  getComparisonBadgeStyle,
  listUniqueExercises,
} from '@/engine/comparison';
import type { Workout } from '@/types/domain';

const sampleWorkouts: Workout[] = [
  {
    id: 'w1',
    date: '2026-12-10',
    title: 'Full Body Costas',
    category: 'forca',
    exercises: [
      {
        id: 'e1',
        kind: 'strength',
        name: 'Remada curvada',
        isBodyweight: false,
        weightKg: 60,
        reps: [10, 10, 9],
      },
      {
        id: 'e2',
        kind: 'strength',
        name: 'Barra fixa',
        isBodyweight: true,
        weightKg: 0,
        reps: [7, 7, 6],
      },
    ],
  },
  {
    id: 'w2',
    date: '2026-12-18',
    title: 'Full Body Peito',
    category: 'forca',
    exercises: [
      {
        id: 'e3',
        kind: 'strength',
        name: 'Supino reto',
        isBodyweight: false,
        weightKg: 80,
        reps: [10, 9, 8],
      },
      {
        id: 'e4',
        kind: 'strength',
        name: 'Remada curvada',
        isBodyweight: false,
        weightKg: 65,
        reps: [10, 10, 8],
      },
    ],
  },
];

describe('comparison', () => {
  it('compara exercício entre títulos livres diferentes (Full Body Costas vs Full Body Peito)', () => {
    const up = compareStrengthExercise(
      { name: 'Remada curvada', weightKg: 65, isBodyweight: false },
      sampleWorkouts,
      { excludeWorkoutId: 'w2', beforeWorkout: { id: 'w2', date: '2026-12-18' } },
    );
    expect(up.status).toBe('up');
    expect(up.badgeText).toBe('▲ +5 kg');
    expect(up.previousTitle).toBe('Full Body Costas');
    expect(getComparisonBadgeStyle('up')).toEqual({
      color: '#15803D',
      backgroundColor: '#DCFCE7',
    });

    const down = compareStrengthExercise(
      { name: 'Supino', weightKg: 75, isBodyweight: false }, // alias casa com "Supino reto"
      sampleWorkouts,
    );
    expect(down.status).toBe('down');
    expect(down.badgeText).toBe('▼ -5 kg');
    expect(getComparisonBadgeStyle('down')).toEqual({
      color: '#B45309',
      backgroundColor: '#FEF3C7',
    });
  });

  it('não exibe badge para peso igual, primeira vez ou peso corporal (0 kg)', () => {
    const same = compareStrengthExercise(
      { name: 'Supino reto', weightKg: 80, isBodyweight: false },
      sampleWorkouts,
    );
    expect(same.status).toBe('same');
    expect(same.badgeText).toBeNull();
    expect(getComparisonBadgeStyle('same')).toBeNull();

    const first = compareStrengthExercise(
      { name: 'Rosca martelo especial', weightKg: 14, isBodyweight: false },
      sampleWorkouts,
    );
    expect(first.status).toBe('first');
    expect(first.badgeText).toBeNull();

    const bw = compareStrengthExercise(
      { name: 'Barra fixa', weightKg: 0, isBodyweight: true },
      sampleWorkouts,
    );
    expect(bw.status).toBe('bodyweight');
    expect(bw.badgeText).toBeNull();
    expect(bw.previousSummary).toContain('7, 7, 6');
  });

  it('constrói linha do tempo única cruzando aliases e títulos', () => {
    const timeline = buildExerciseTimeline('remada curvada', sampleWorkouts);
    expect(timeline).toHaveLength(2);
    expect(timeline[0].title).toBe('Full Body Peito');
    expect(timeline[0].comparison?.badgeText).toBe('▲ +5 kg');
    expect(timeline[1].title).toBe('Full Body Costas');
    expect(timeline[1].comparison?.badgeText).toBeNull();

    const unique = listUniqueExercises(sampleWorkouts);
    expect(unique.some((u) => u.key === 'remada curvada' && u.count === 2)).toBe(true);

    const titles = buildTitleSuggestions(sampleWorkouts);
    expect(titles[0]).toBe('Full Body Peito');
    expect(titles).toContain('Full Body Costas');
  });
});
