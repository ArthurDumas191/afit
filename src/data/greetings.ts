/**
 * Palavras sorteadas UMA única vez por sessão na saudação inicial:
 * "olá, {nome}"
 * "bora {palavra}"
 */
export const GREETING_ACTION_WORDS: readonly string[] = [
  'correr',
  'treinar',
  'malhar',
  'pedalar',
  'detonar',
  'amassar',
  'arrepiar',
  'esmagar',
] as const;

export function pickRandomGreetingWord(): string {
  const idx = Math.floor(Math.random() * GREETING_ACTION_WORDS.length);
  return GREETING_ACTION_WORDS[idx] ?? 'treinar';
}
