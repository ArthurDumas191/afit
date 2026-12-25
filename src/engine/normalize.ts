/**
 * Normalização simples de texto e aliases leves apenas para agrupar e comparar
 * exercícios equivalentes (ex.: "supino" e "Supino reto", "bike" e "Bicicleta ergométrica").
 * Nunca bloqueia nem descarta nomes livres digitados ou falados pelo usuário.
 */

export function normalizeText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const LOWERCASE_WORDS = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'em', 'na', 'no', 'com']);

/** Capitaliza nomes livres mantendo preposições curtas em minúsculo. */
export function formatDisplayName(raw: string): string {
  const clean = raw.replace(/\s+/g, ' ').trim();
  if (!clean) return '';

  return clean
    .split(' ')
    .map((word, idx) => {
      const lower = word.toLowerCase();
      if (lower === 'rdl' || lower === 'hiit' || lower === 'ohp') return lower.toUpperCase();
      if (idx > 0 && LOWERCASE_WORDS.has(lower)) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

interface AliasGroup {
  canonicalKey: string;
  aliases: string[];
}

const ALIAS_GROUPS: readonly AliasGroup[] = [
  {
    canonicalKey: 'supino reto',
    aliases: ['supino', 'supino reto', 'supino barra', 'supino reto com barra', 'supinao', 'bench press'],
  },
  {
    canonicalKey: 'supino inclinado',
    aliases: ['supino inclinado', 'supino inclinado halter', 'supino inclinado com halteres', 'incline press'],
  },
  {
    canonicalKey: 'agachamento',
    aliases: ['agachamento', 'agachamento livre', 'agachamento com barra', 'agacho', 'agacho livre', 'squat', 'back squat'],
  },
  {
    canonicalKey: 'puxada frontal',
    aliases: ['puxada', 'puxada frontal', 'puxada alta', 'puxada na polia', 'pulldown', 'lat pulldown'],
  },
  {
    canonicalKey: 'remada curvada',
    aliases: ['remada curvada', 'remada com barra', 'remada barra', 'barbell row'],
  },
  {
    canonicalKey: 'remada baixa',
    aliases: ['remada baixa', 'remada cabo', 'remada na polia', 'remada sentada', 'cable row'],
  },
  {
    canonicalKey: 'barra fixa',
    aliases: ['barra fixa', 'barra fixa pronada', 'barra', 'pull up', 'pullup'],
  },
  {
    canonicalKey: 'rdl',
    aliases: ['rdl', 'terra romeno', 'levantamento terra romeno', 'stiff', 'romeno'],
  },
  {
    canonicalKey: 'leg press',
    aliases: ['leg press', 'leg press 45', 'leg 45', 'leg'],
  },
  {
    canonicalKey: 'mesa flexora',
    aliases: ['mesa flexora', 'cadeira flexora', 'flexora', 'leg curl'],
  },
  {
    canonicalKey: 'cadeira extensora',
    aliases: ['cadeira extensora', 'extensora', 'leg extension'],
  },
  {
    canonicalKey: 'elevacao lateral',
    aliases: ['elevacao lateral', 'elevacao lateral halteres', 'elevacao lateral com halteres', 'lateral raise'],
  },
  {
    canonicalKey: 'desenvolvimento',
    aliases: ['desenvolvimento', 'desenvolvimento barra', 'desenvolvimento com barra', 'desenvolvimento halteres', 'ohp', 'press militar'],
  },
  {
    canonicalKey: 'rosca direta',
    aliases: ['rosca', 'rosca direta', 'rosca barra', 'rosca barra w', 'biceps'],
  },
  {
    canonicalKey: 'triceps corda',
    aliases: ['triceps corda', 'triceps polia', 'triceps pulley', 'pushdown'],
  },
  {
    canonicalKey: 'flexao',
    aliases: ['flexao', 'flexao de bracos', 'flexao de braco', 'apoio', 'push up', 'pushup'],
  },
  {
    canonicalKey: 'bike',
    aliases: ['bike', 'bike leve', 'bike indoor', 'bike outdoor', 'bicicleta', 'bicicleta ergometrica', 'ergometrica', 'spinning', 'pedal', 'ciclismo'],
  },
  {
    canonicalKey: 'corrida',
    aliases: ['corrida', 'correr', 'trote', 'esteira'],
  },
  {
    canonicalKey: 'caminhada',
    aliases: ['caminhada', 'caminhada inclinada'],
  },
  {
    canonicalKey: 'alongamento',
    aliases: ['alongamento', 'alongamentos', 'alongamento estatico', 'mobilidade', 'soltura'],
  },
];

const ALIAS_LOOKUP = new Map<string, string>();
for (const group of ALIAS_GROUPS) {
  ALIAS_LOOKUP.set(normalizeText(group.canonicalKey), group.canonicalKey);
  for (const alias of group.aliases) {
    ALIAS_LOOKUP.set(normalizeText(alias), group.canonicalKey);
  }
}

/**
 * Gera uma chave estável para comparar exercícios entre treinos de títulos diferentes.
 * Se o nome casar com um alias conhecido, usa a chave canônica; caso contrário, usa
 * o próprio texto normalizado (aceitando qualquer exercício livre).
 */
export function getExerciseKey(name: string): string {
  const norm = normalizeText(name);
  if (!norm) return '';
  return ALIAS_LOOKUP.get(norm) ?? norm;
}

/** Converte texto de repetições (ex.: "10, 10, 9" ou "10 9 8" ou "3x10") em number[]. */
export function parseRepsInput(raw: string): number[] {
  const clean = raw.trim().toLowerCase();
  const setsX = clean.match(/^(\d+)\s*[x×]\s*(\d+)$/);
  if (setsX) {
    const count = Math.min(20, Math.max(1, Number(setsX[1])));
    const reps = Math.min(300, Math.max(1, Number(setsX[2])));
    return Array.from({ length: count }, () => reps);
  }

  const nums = (clean.match(/\d+/g) ?? [])
    .map(Number)
    .filter((n) => Number.isFinite(n) && n >= 1 && n <= 300);

  return nums.length > 0 ? nums : [10];
}

export function formatRepsList(reps: readonly number[]): string {
  return reps.join(', ');
}
