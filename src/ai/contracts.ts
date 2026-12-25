import type { Workout } from '@/types/domain';

export interface TranscriptionResult {
  transcript: string;
  language: string;
}

/**
 * Contrato desacoplado para plugar futuramente MediaRecorder + API de transcrição
 * (via .env.local) sem alterar telas nem o parser determinístico.
 */
export interface AudioTranscriptionProvider {
  readonly name: string;
  transcribe(audio: Blob): Promise<TranscriptionResult>;
}

/**
 * Contrato opcional para extração assistida por LLM no futuro.
 * A comparação numérica e a persistência permanecem sempre determinísticas.
 */
export interface WorkoutExtractionProvider {
  readonly name: string;
  extractWorkout(transcript: string, referenceDate: string): Promise<Workout>;
}
