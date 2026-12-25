import { describe, expect, it } from 'vitest';
import {
  buildWorkoutFromGemini,
  chooseSupportedMimeType,
  geminiWorkoutResponseSchema,
  MAX_AUDIO_BASE64_LENGTH,
  parseWorkoutRequestSchema,
  sanitizeAudioMimeType,
} from '@/ai/audioUtils';

describe('audioUtils & serverless schemas', () => {
  it('sanitiza mimeType removendo codecs e tratando aliases de Safari/MP4', () => {
    expect(sanitizeAudioMimeType('audio/webm;codecs=opus')).toBe('audio/webm');
    expect(sanitizeAudioMimeType('audio/mp4;codecs=mp4a.40.2')).toBe('audio/mp4');
    expect(sanitizeAudioMimeType('audio/x-m4a')).toBe('audio/mp4');
    expect(sanitizeAudioMimeType('audio/mp3')).toBe('audio/mpeg');
    expect(sanitizeAudioMimeType('application/octet-stream')).toBe('audio/mp4');
    expect(sanitizeAudioMimeType(undefined)).toBe('audio/mp4');
  });

  it('escolhe mimeType suportado dinamicamente (iPhone Safari mp4 vs Chrome webm)', () => {
    expect(chooseSupportedMimeType((m) => m === 'audio/mp4')).toBe('audio/mp4');
    expect(chooseSupportedMimeType((m) => m === 'audio/webm;codecs=opus')).toBe(
      'audio/webm;codecs=opus',
    );
    expect(chooseSupportedMimeType(() => false)).toBeUndefined();
  });

  it('valida entrada da rota api/parse-workout e impõe limite de tamanho de áudio', () => {
    expect(
      parseWorkoutRequestSchema.safeParse({
        localDate: '2026-12-25',
        knownExercises: ['Supino reto'],
      }).success,
    ).toBe(false);

    expect(
      parseWorkoutRequestSchema.safeParse({
        audioBase64: 'AAA=',
        mimeType: 'audio/mp4;codecs=mp4a.40.2',
        localDate: '2026-12-25',
        knownExercises: ['Supino reto'],
      }).success,
    ).toBe(true);

    expect(
      parseWorkoutRequestSchema.safeParse({
        audioBase64: 'A'.repeat(MAX_AUDIO_BASE64_LENGTH + 1),
        localDate: '2026-12-25',
      }).success,
    ).toBe(false);
  });

  it('valida saída estruturada do Gemini e converte para Workout', () => {
    const raw = {
      title: 'Full Body Costas',
      category: 'misto',
      transcript: 'Hoje fiz full body costas, puxada 3x10 com 65 kg e 20 min de bike leve.',
      exercises: [
        { kind: 'strength', name: 'Puxada frontal', isBodyweight: false, weightKg: 65, reps: [10, 10, 10] },
        { kind: 'cardio', name: 'Bike', durationMin: 20, intensity: 'Leve' },
      ],
    };
    const parsed = geminiWorkoutResponseSchema.safeParse(raw);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const workout = buildWorkoutFromGemini(parsed.data, '2026-12-25');
    expect(workout.date).toBe('2026-12-25');
    expect(workout.title).toBe('Full Body Costas');
    expect(workout.rawTranscript).toContain('puxada 3x10');
    expect(workout.exercises).toHaveLength(2);
  });
});
