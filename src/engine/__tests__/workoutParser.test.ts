import { describe, expect, it } from 'vitest';
import {
  convertPortugueseNumbers,
  extractTotalWeightKg,
  parseWorkoutTranscript,
} from '@/engine/workoutParser';

const DATE = '2026-12-25';

describe('workoutParser', () => {
  it('1) peso TOTAL por padrão: "supino com 80 kg"', () => {
    const w = parseWorkoutTranscript('supino com 80 kg, 3x10', DATE);
    expect(w.exercises).toHaveLength(1);
    const ex = w.exercises[0];
    expect(ex.kind).toBe('strength');
    if (ex.kind === 'strength') {
      expect(ex.weightKg).toBe(80);
      expect(ex.reps).toEqual([10, 10, 10]);
    }
  });

  it('2) soma explícita barra + anilhas: "20 da barra mais 30 de cada lado"', () => {
    const w = parseWorkoutTranscript(
      'Fiz um supino com 80 kg, significa 20 da barra mais 30 de cada lado, 3x10',
      DATE,
    );
    const ex = w.exercises[0];
    expect(ex.kind).toBe('strength');
    if (ex.kind === 'strength') {
      expect(ex.weightKg).toBe(80);
      expect(ex.reps).toEqual([10, 10, 10]);
      expect(ex.notes).toContain('20 kg barra + 30 kg/lado');
    }
  });

  it('3) soma invertida: "30 de cada lado com barra de 20"', () => {
    expect(extractTotalWeightKg('30 de cada lado com barra de 20').weightKg).toBe(80);
  });

  it('4) título falado + peso depois + peso corporal: "Hoje fiz full body costas, puxada frontal 3 de 10 com 65 kg e barra fixa 8, 7 e 6"', () => {
    const w = parseWorkoutTranscript(
      'Hoje fiz full body costas, puxada frontal 3 de 10 com 65 kg e barra fixa 8, 7 e 6',
      DATE,
    );
    expect(w.title).toBe('Full Body Costas');
    expect(w.category).toBe('forca');
    expect(w.exercises).toHaveLength(2);
    expect(w.exercises[0]).toMatchObject({
      kind: 'strength',
      name: 'Puxada Frontal',
      weightKg: 65,
      reps: [10, 10, 10],
    });
    expect(w.exercises[1]).toMatchObject({
      kind: 'strength',
      name: 'Barra Fixa',
      isBodyweight: true,
      weightKg: 0,
      reps: [8, 7, 6],
    });
  });

  it('5) título falado + peso antes + cardio misto: "Hoje fiz full body peito, supino 80 kg, 10, 9 e 8, e 20 min de bike leve"', () => {
    const w = parseWorkoutTranscript(
      'Hoje fiz full body peito, supino 80 kg, 10, 9 e 8, e 20 min de bike leve',
      DATE,
    );
    expect(w.title).toBe('Full Body Peito');
    expect(w.category).toBe('misto');
    expect(w.exercises[0]).toMatchObject({
      kind: 'strength',
      name: 'Supino',
      weightKg: 80,
      reps: [10, 9, 8],
    });
    expect(w.exercises[1]).toMatchObject({
      kind: 'cardio',
      name: 'Bike',
      durationMin: 20,
      intensity: 'Leve',
    });
  });

  it('6) números por extenso em português', () => {
    expect(convertPortugueseNumbers('tres de doze com oitenta e cinco quilos')).toContain('85');
    const w = parseWorkoutTranscript(
      'supino reto tres de doze com oitenta e cinco quilos',
      DATE,
    );
    expect(w.exercises[0]).toMatchObject({
      kind: 'strength',
      weightKg: 85,
      reps: [12, 12, 12],
    });
  });

  it('7) corrida com distância e duração: "corrida 5 km em 28 min"', () => {
    const w = parseWorkoutTranscript('corrida 5 km em 28 min', DATE);
    expect(w.category).toBe('cardio');
    expect(w.exercises[0]).toMatchObject({
      kind: 'cardio',
      name: 'Corrida',
      distanceKm: 5,
      durationMin: 28,
    });
  });

  it('8) bike indoor leve: "20 min de bike leve em casa"', () => {
    const w = parseWorkoutTranscript('20 min de bike leve em casa', DATE);
    expect(w.category).toBe('cardio');
    expect(w.exercises[0]).toMatchObject({
      kind: 'cardio',
      name: 'Bike indoor',
      durationMin: 20,
      intensity: 'Leve',
    });
  });

  it('9) mobilidade: "10 min alongamento"', () => {
    const w = parseWorkoutTranscript('10 min alongamento', DATE);
    expect(w.category).toBe('mobilidade');
    expect(w.exercises[0]).toMatchObject({
      kind: 'mobility',
      name: 'Alongamento',
      durationMin: 10,
    });
  });

  it('10) aceita qualquer nome livre de exercício sem descartar', () => {
    const w = parseWorkoutTranscript('supino pegada ninja 3x10 com 60 kg', DATE);
    expect(w.exercises).toHaveLength(1);
    expect(w.exercises[0]).toMatchObject({
      kind: 'strength',
      name: 'Supino Pegada Ninja',
      weightKg: 60,
      reps: [10, 10, 10],
    });
  });

  it('11) autocorreção simples de peso e falha na última série', () => {
    const w = parseWorkoutTranscript(
      'agachamento 3x8 com 100 kg, na verdade 105 kg. rosca direta 3x10 com 14 kg, falhei na 7',
      DATE,
    );
    expect(w.exercises[0]).toMatchObject({ weightKg: 105, reps: [8, 8, 8] });
    expect(w.exercises[1]).toMatchObject({ weightKg: 14, reps: [10, 10, 7] });
  });
});
