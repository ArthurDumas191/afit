# Camada de IA (`src/ai/`)

Esta pasta isola **toda** a futura integração com APIs de transcrição de áudio e extração via LLM.

## Regra de Ouro

- **Nunca** coloque fórmulas matemáticas ou regras de negócio de treinamento em prompts (e1RM, tonelagem, volume semanal fracionado, progressão dupla, detecção de platô, deload ou interferência cardio/pernas).
- A IA atua apenas como **tradutor** de fala/texto natural para um JSON estruturado validado por `src/schemas/audioDraft.ts`.
- O mapeamento de nomes coloquiais para `exerciseId` reutiliza `src/engine/normalize.ts`.
- Todos os dados extraídos passam por **revisão humana obrigatória** antes de serem gravados no IndexedDB.

## Estado atual (Ciclo 1)

- `contracts.ts`: interfaces `AudioTranscriptionProvider` e `WorkoutExtractionProvider`.
- `mockPipeline.ts`: implementação determinística local para testar o fluxo visual com as 3 transcrições simuladas do Modo Demo, sem chamadas externas.
