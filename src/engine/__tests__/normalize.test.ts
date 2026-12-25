import { describe, expect, it } from 'vitest';
import {
  buildAvatarCssVariables,
  resolveDynamicColor,
} from '@/engine/contrast';
import {
  formatDisplayName,
  formatRepsList,
  getExerciseKey,
  normalizeText,
  parseRepsInput,
} from '@/engine/normalize';

describe('normalize & contrast', () => {
  it('normaliza acentos, caixa e pontuação', () => {
    expect(normalizeText('Supinão / Reto — Barra!')).toBe('supinao reto barra');
  });

  it('capitaliza nomes livres preservando preposições', () => {
    expect(formatDisplayName('full body costas')).toBe('Full Body Costas');
    expect(formatDisplayName('supino reto com barra')).toBe('Supino Reto com Barra');
    expect(formatDisplayName('rdl com halteres')).toBe('RDL com Halteres');
  });

  it('agrupa aliases conhecidos e preserva exercícios totalmente livres', () => {
    expect(getExerciseKey('supino')).toBe(getExerciseKey('Supino reto'));
    expect(getExerciseKey('bike')).toBe(getExerciseKey('Bicicleta ergométrica'));
    expect(getExerciseKey('Agacho livre')).toBe(getExerciseKey('agachamento'));
    expect(getExerciseKey('Elevação pélvica especial')).toBe('elevacao pelvica especial');
  });

  it('converte texto de repetições para lista numérica', () => {
    expect(parseRepsInput('10, 10, 9')).toEqual([10, 10, 9]);
    expect(parseRepsInput('3x12')).toEqual([12, 12, 12]);
    expect(parseRepsInput('8 7 6')).toEqual([8, 7, 6]);
    expect(formatRepsList([10, 9, 8])).toBe('10, 9, 8');
  });

  it('calcula contraste automático e exige borda escura para cores claras', () => {
    const white = resolveDynamicColor('#FFFFFF');
    expect(white.textColor).toBe('#111111');
    expect(white.needsDarkBorder).toBe(true);
    expect(white.borderColor).toBe('#111111');

    const yellow = resolveDynamicColor('#FEF08A');
    expect(yellow.textColor).toBe('#111111');
    expect(yellow.needsDarkBorder).toBe(true);

    const vars = buildAvatarCssVariables('#FFFFFF', '#18181B');
    expect(vars['--color-outfit-contrast']).toBe('#111111');
    expect(vars['--color-outfit-border']).toBe('#111111');
    expect(vars['--color-hair-contrast']).toBe('#FFFFFF');
  });
});
