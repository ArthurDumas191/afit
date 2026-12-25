import { inferWorkoutCategory } from '@/engine/comparison';
import { formatDisplayName, normalizeText } from '@/engine/normalize';
import type { Workout, WorkoutExercise } from '@/types/domain';

const PT_UNITS: Record<string, number> = {
  zero: 0,
  um: 1,
  uma: 1,
  dois: 2,
  duas: 2,
  tres: 3,
  quatro: 4,
  cinco: 5,
  seis: 6,
  sete: 7,
  oito: 8,
  nove: 9,
  dez: 10,
  onze: 11,
  doze: 12,
  treze: 13,
  quatorze: 14,
  catorze: 14,
  quinze: 15,
  dezesseis: 16,
  dezessete: 17,
  dezoito: 18,
  dezenove: 19,
};

const PT_TENS: Record<string, number> = {
  vinte: 20,
  trinta: 30,
  quarenta: 40,
  cinquenta: 50,
  sessenta: 60,
  setenta: 70,
  oitenta: 80,
  noventa: 90,
  cem: 100,
  cento: 100,
};

export function convertPortugueseNumbers(text: string): string {
  let s = text
    .replace(/(\d),(\d)/g, '$1.$2')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  const tensKeys = Object.keys(PT_TENS).join('|');
  const unitKeys = Object.keys(PT_UNITS).join('|');

  s = s.replace(
    new RegExp(`\\b(${tensKeys})\\s+e\\s+(${unitKeys})\\b`, 'g'),
    (_, t: string, u: string) => String((PT_TENS[t] ?? 0) + (PT_UNITS[u] ?? 0)),
  );
  s = s.replace(new RegExp(`\\b(${tensKeys})\\b`, 'g'), (_, t: string) => String(PT_TENS[t]));
  s = s.replace(new RegExp(`\\b(${unitKeys})\\b`, 'g'), (word, _g, offset, full: string) => {
    if (word === 'um' || word === 'uma') {
      const rest = full.slice(offset + word.length).trimStart();
      if (/^(?:de|x|kg|quilo|min|km)/.test(rest)) return '1';
      return word;
    }
    return String(PT_UNITS[word]);
  });

  return s.replace(/\s+/g, ' ').trim();
}

export function extractLeadingTitle(rawTranscript: string): {
  title: string | null;
  remainingText: string;
} {
  const trimmed = rawTranscript.trim();

  // Ex.: "Full Body Peito: supino 80 kg..."
  const colonMatch = trimmed.match(
    /^(?:hoje\s+(?:eu\s+)?fiz\s+(?:o\s+)?)?([A-Za-zÀ-ÿ0-9\s]{3,36}?):\s+(.+)$/i,
  );
  if (colonMatch && !/\b(?:kg|quilos?|\dx\d|\d+\s+de\s+\d+)\b/i.test(colonMatch[1])) {
    return {
      title: formatDisplayName(colonMatch[1].replace(/^treino\s+de\s+/i, '')),
      remainingText: colonMatch[2].trim(),
    };
  }

  // Ex.: "Hoje fiz full body costas, ..." / "Hoje fiz o treino X, ..." / "Treino de corrida"
  const prefixMatch = trimmed.match(
    /^(?:hoje\s+(?:eu\s+)?fiz\s+(?:o\s+)?|fiz\s+(?:o\s+)?|treino\s+de\s+)(.+?)(?:,\s+(.+)|[.!]\s+(.+)|$)/i,
  );
  if (prefixMatch) {
    const candidate = prefixMatch[1].trim();
    const rest = (prefixMatch[2] ?? prefixMatch[3] ?? '').trim();
    const hasMetrics =
      /\b(?:\d+(?:[.,]\d+)?\s*(?:kg|quilos?|min|minutos?|km)|\d+\s*(?:x|de)\s*\d+)\b/i.test(
        candidate,
      );
    const startsWithExerciseVerb =
      /^(?:um\s+|uma\s+)?(?:supino|agachamento|agacho|remada|puxada|barra\s+fixa|rosca|triceps|flexao|rdl|stiff|leg\s+press|elevacao|desenvolvimento|mesa\s+flexora|cadeira)/i.test(
        normalizeText(candidate),
      );

    if (!hasMetrics && !startsWithExerciseVerb && candidate.length >= 3 && candidate.length <= 42) {
      return {
        title: formatDisplayName(candidate.replace(/^o\s+/i, '')),
        remainingText: rest,
      };
    }
  }

  return { title: null, remainingText: trimmed };
}

/**
 * Extrai peso TOTAL por padrão ou soma explícita ("20 da barra mais 30 de cada lado" -> 80 kg).
 */
export function extractTotalWeightKg(clause: string): {
  weightKg: number | null;
  note?: string;
} {
  const barPlusSide = clause.match(
    /(\d+(?:\.\d+)?)\s*(?:kg|quilos?)?\s*(?:da\s*barra|de\s*barra)[^0-9]{0,20}(?:mais|\+|com|e)?\s*(\d+(?:\.\d+)?)\s*(?:kg|quilos?)?\s*(?:de\s*)?cada\s*lado/,
  );
  if (barPlusSide) {
    const bar = Number(barPlusSide[1]);
    const side = Number(barPlusSide[2]);
    return {
      weightKg: Number((bar + side * 2).toFixed(2)),
      note: `${bar} kg barra + ${side} kg/lado`,
    };
  }

  const sidePlusBar = clause.match(
    /(\d+(?:\.\d+)?)\s*(?:kg|quilos?)?\s*(?:de\s*)?cada\s*lado[^0-9]{0,25}(?:barra(?:\s*de)?|mais|\+|com)?\s*(\d+(?:\.\d+)?)(?:\s*(?:kg|quilos?))?(?:\s*da\s*barra|\s*de\s*barra)?/,
  );
  if (sidePlusBar && /barra/.test(clause)) {
    const side = Number(sidePlusBar[1]);
    const bar = Number(sidePlusBar[2]);
    return {
      weightKg: Number((bar + side * 2).toFixed(2)),
      note: `${bar} kg barra + ${side} kg/lado`,
    };
  }

  const sideOnly = clause.match(/(\d+(?:\.\d+)?)\s*(?:kg|quilos?)?\s*(?:de\s*)?cada\s*lado/);
  if (sideOnly) {
    const side = Number(sideOnly[1]);
    return {
      weightKg: Number((side * 2).toFixed(2)),
      note: `2 × ${side} kg/lado`,
    };
  }

  if (/peso\s*(?:do\s*)?corpo|peso\s*corporal|sem\s*(?:peso|carga|lastro)|calistenia/.test(clause)) {
    return { weightKg: 0, note: 'Peso corporal' };
  }

  const explicitKg = clause.match(/(\d+(?:\.\d+)?)\s*(?:kg|quilos?)\b/);
  if (explicitKg) {
    return { weightKg: Number(explicitKg[1]) };
  }

  const withNumber = clause.match(/\bcom\s*(\d+(?:\.\d+)?)\b/);
  if (withNumber) {
    return { weightKg: Number(withNumber[1]) };
  }

  return { weightKg: null };
}

function cleanExerciseName(raw: string): string {
  return formatDisplayName(
    raw
      .replace(
        /^(?:hoje\s+|depois\s+|tambem\s+|fiz\s+|fazer\s+|fechei\s+com\s+|terminei\s+com\s+|e\s+|um\s+|uma\s+|o\s+|a\s+|uns\s+|umas\s+)+/gi,
        '',
      )
      .replace(/\b(?:no|na|com|peso|total|significa|por|em)\s*$/gi, '')
      .replace(/\s+/g, ' ')
      .trim(),
  );
}

function isBodyweightHint(name: string, clause: string): boolean {
  const n = normalizeText(name);
  if (/peso\s*(?:do\s*)?corpo|peso\s*corporal|sem\s*(?:peso|carga|lastro)/.test(clause)) {
    return true;
  }
  return /^(?:barra fixa|flexao|paralelas|prancha|abdominal|hollow|dead bug)/.test(n);
}

function splitClauses(text: string): string[] {
  const base = text
    .split(
      /(?:[.!?]+(?:\s+|$)|\n+|\s+(?:depois|e\s+depois|ai\s+fiz|ai\s+fui\s+pra|fechei\s+com|terminei\s+com)\s+|;\s*|,\s*e\s+(?=[a-z0-9]))/i,
    )
    .map((p) => p.trim())
    .filter(Boolean);

  const out: string[] = [];
  for (const rc of base) {
    const subParts = rc.split(
      /\s+e\s+(?=(?:\d+\s*(?:min|minutos?|km)\b|[a-z]{3,}(?:\s+[a-z]{2,})*\s+\d+\s*(?:x|de|series?|kg|quilos?|,)))/i,
    );
    for (const sp of subParts) {
      const clean = sp.trim();
      if (clean) out.push(clean);
    }
  }
  return out;
}

function parseCardioOrMobilityClause(clause: string, idx: number): WorkoutExercise | null {
  const hasStrengthKg = /\b\d+(?:\.\d+)?\s*(?:kg|quilos?)\b/.test(clause);
  if (hasStrengthKg) return null;

  const isMobility = /\b(?:alongamento|alongamentos|mobilidade|soltura|yoga|respiracao)\b/.test(clause);
  const isCardio = /\b(?:bike|bicicleta|ergometrica|spinning|pedal|corrida|corri|caminhada|esteira|escada|eliptico|remo\s*ergometro|hiit|tiros?)\b/.test(
    clause,
  );

  if (!isMobility && !isCardio) return null;

  const minMatch = clause.match(/(\d+(?:\.\d+)?)\s*(?:min|minutos?)\b/);
  const kmMatch = clause.match(/(\d+(?:\.\d+)?)\s*km\b/);

  const intensity = /hiit|tiros?|intervalado|forte|intenso/.test(clause)
    ? 'Intenso'
    : /leve|zona\s*2|regenerativo|tranquilo/.test(clause)
      ? 'Leve'
      : /moderado/.test(clause)
        ? 'Moderado'
        : undefined;

  let name = 'Cardio';
  if (isMobility) {
    name = 'Alongamento';
  } else if (/bike|bicicleta|ergometrica|spinning|pedal/.test(clause)) {
    name = /ergometrica|indoor|em\s*casa|spinning/.test(clause)
      ? 'Bike indoor'
      : 'Bike';
  } else if (/corrida|corri|esteira|tiros?/.test(clause)) {
    name = 'Corrida';
  } else if (/caminhada/.test(clause)) {
    name = 'Caminhada';
  } else if (/escada/.test(clause)) {
    name = 'Escada';
  } else if (/eliptico/.test(clause)) {
    name = 'Elíptico';
  }

  return {
    id: `ex-${Date.now()}-${idx}`,
    kind: isMobility ? 'mobility' : 'cardio',
    name,
    durationMin: minMatch ? Math.max(1, Math.round(Number(minMatch[1]))) : undefined,
    distanceKm: kmMatch ? Number(kmMatch[1]) : undefined,
    intensity,
  };
}

/**
 * Parser determinístico previsível em português:
 * - Aceita QUALQUER nome livre de exercício (não descarta por não estar em lista fixa).
 * - Peso é TOTAL por padrão (soma barra + anilhas só quando explícito).
 * - Aceita peso antes ou depois das séries/reps.
 * - Extrai título livre falado no início, números por extenso, peso corporal, cardio/bike e mobilidade.
 */
export function parseWorkoutTranscript(
  transcript: string,
  referenceDate: string,
): Workout {
  const { title: extractedTitle, remainingText } = extractLeadingTitle(transcript);
  const effectiveText = remainingText || transcript;
  const converted = convertPortugueseNumbers(effectiveText);
  const clauses = splitClauses(converted);

  const exercises: WorkoutExercise[] = [];

  clauses.forEach((clause, idx) => {
    // 1) Explicação de soma pertencente ao exercício anterior ("significa 20 da barra mais 30 de cada lado")
    if (/^(?:significa|ou seja|isto e|isso da|que da)\b/.test(clause) && exercises.length > 0) {
      const last = exercises[exercises.length - 1];
      if (last.kind === 'strength') {
        const w = extractTotalWeightKg(clause);
        if (w.weightKg !== null) {
          last.weightKg = w.weightKg;
          last.isBodyweight = w.weightKg === 0;
          if (w.note) last.notes = w.note;
        }
      }
      return;
    }

    // 2) Autocorreção simples de peso ("na verdade 85 kg")
    const weightCorr = clause.match(
      /^(?:nao,?\s*)?(?:na\s*verdade|quer\s*dizer|corrige\s*para)\s*(?:com\s*)?(\d+(?:\.\d+)?)\s*(?:kg|quilos?)?$/,
    );
    if (weightCorr && exercises.length > 0) {
      const last = exercises[exercises.length - 1];
      if (last.kind === 'strength') {
        last.weightKg = Number(weightCorr[1]);
        last.isBodyweight = last.weightKg === 0;
      }
      return;
    }

    // 3) Autocorreção simples de séries ("não, foram 4")
    const countCorr = clause.match(/^(?:nao,?\s*)?foram\s*(\d+)\s*(?:series?)?$/);
    if (countCorr && exercises.length > 0) {
      const last = exercises[exercises.length - 1];
      if (last.kind === 'strength' && last.reps.length > 0) {
        const target = Math.min(15, Math.max(1, Number(countCorr[1])));
        const base = last.reps[0];
        last.reps = Array.from({ length: target }, () => base);
      }
      return;
    }

    // 4) Cardio / Bike / Mobilidade
    const activity = parseCardioOrMobilityClause(clause, idx);
    if (activity) {
      exercises.push(activity);
      return;
    }

    // 5) Exercícios de força (qualquer nome livre!)
    // Padrão A: peso ANTES ("supino 80 kg, 10, 9 e 8" ou "supino com 80 kg, 3x10")
    const weightFirstSetsReps = clause.match(
      /^([a-z\s]+?)\s+(?:com\s*)?\d+(?:\.\d+)?\s*(?:kg|quilos?)\s*,?\s*(\d+)\s*(?:series?\s*)?(?:de|x)\s*(\d+)\b/,
    );
    const weightFirstList = clause.match(
      /^([a-z\s]+?)\s+(?:com\s*)?\d+(?:\.\d+)?\s*(?:kg|quilos?)\s*,?\s*(\d+(?:\s*,\s*\d+)+(?:\s*e\s*\d+)?)\b/,
    );
    // Padrão B: séries/reps ANTES ("supino 3 de 10 com 80 kg" / "puxada frontal 3x10 65 kg")
    const setsRepsMatch = clause.match(
      /^([a-z\s]+?)\s+(\d+)\s*(?:series?\s*)?(?:de|x)\s*(\d+)\b/,
    );
    // Padrão C: lista de reps ("barra fixa 8, 7 e 6")
    const listRepsMatch = clause.match(
      /^([a-z\s]+?)\s+(\d+(?:\s*,\s*\d+)+(?:\s*e\s*\d+)?)\b/,
    );
    // Padrão D: apenas exercício + peso ("fiz um supino com 80 kg, significa ..., 3x10")
    const weightOnlyMatch =
      !weightFirstSetsReps && !weightFirstList && !setsRepsMatch && !listRepsMatch
        ? clause.match(/^([a-z\s]+?)\s+com\s*(\d+(?:\.\d+)?)\s*(?:kg|quilos?)?\b/)
        : null;

    let rawName = '';
    let reps: number[] = [];

    if (weightFirstSetsReps) {
      rawName = weightFirstSetsReps[1];
      const count = Math.min(15, Math.max(1, Number(weightFirstSetsReps[2])));
      const r = Math.min(300, Math.max(1, Number(weightFirstSetsReps[3])));
      reps = Array.from({ length: count }, () => r);
    } else if (weightFirstList) {
      rawName = weightFirstList[1];
      reps = (weightFirstList[2].match(/\d+/g) ?? [])
        .map(Number)
        .filter((n) => n >= 1 && n <= 300);
    } else if (setsRepsMatch) {
      rawName = setsRepsMatch[1];
      const count = Math.min(15, Math.max(1, Number(setsRepsMatch[2])));
      const r = Math.min(300, Math.max(1, Number(setsRepsMatch[3])));
      reps = Array.from({ length: count }, () => r);
    } else if (listRepsMatch) {
      rawName = listRepsMatch[1];
      reps = (listRepsMatch[2].match(/\d+/g) ?? [])
        .map(Number)
        .filter((n) => n >= 1 && n <= 300);
    } else if (weightOnlyMatch) {
      rawName = weightOnlyMatch[1];
      const trailingSetsReps = clause.match(/\b(\d+)\s*(?:series?\s*)?(?:de|x)\s*(\d+)\b/);
      const trailingList = clause.match(/,\s*(\d+(?:\s*,\s*\d+)+(?:\s*e\s*\d+)?)\b/);
      if (trailingSetsReps) {
        const count = Math.min(15, Math.max(1, Number(trailingSetsReps[1])));
        const r = Math.min(300, Math.max(1, Number(trailingSetsReps[2])));
        reps = Array.from({ length: count }, () => r);
      } else if (trailingList) {
        reps = (trailingList[1].match(/\d+/g) ?? [])
          .map(Number)
          .filter((n) => n >= 1 && n <= 300);
      } else {
        reps = [10];
      }
    } else {
      return;
    }

    const name = cleanExerciseName(rawName.replace(/\s+com\s*\d.*$/, ''));
    if (name.length < 2 || /^(Hoje|Treino|Significa|Depois|Foram)$/i.test(name)) {
      return;
    }

    const weightSource = /significa|cada\s*lado/.test(clause)
      ? clause.slice(
          clause.search(/significa|\d+(?:\.\d+)?\s*(?:kg|quilos?)?\s*(?:da\s*barra|de\s*barra|de\s*cada|cada)/),
        )
      : clause;
    const weightInfo = extractTotalWeightKg(weightSource);

    // Autocorreção inline ("na verdade 85 kg")
    const inlineWeightCorr = clause.match(
      /na\s*verdade\s*(?:com\s*)?(\d+(?:\.\d+)?)\s*(?:kg|quilos?)?\b/,
    );
    const weightKg = inlineWeightCorr
      ? Number(inlineWeightCorr[1])
      : weightInfo.weightKg ?? 0;

    // Falha explícita ("falhei na 7")
    const failMatch = clause.match(/falhei\s*(?:na|em|com)\s*(\d+)\b/);
    if (failMatch && reps.length > 0) {
      reps[reps.length - 1] = Math.max(1, Number(failMatch[1]));
    }

    const isBodyweight = weightKg === 0 && isBodyweightHint(name, clause);

    exercises.push({
      id: `ex-${Date.now()}-${idx}`,
      kind: 'strength',
      name,
      isBodyweight,
      weightKg: isBodyweight ? 0 : weightKg,
      reps: reps.length > 0 ? reps : [10],
      notes: inlineWeightCorr ? 'Corrigido na fala' : weightInfo.note,
    });
  });

  const category = inferWorkoutCategory(exercises);
  const fallbackTitle =
    category === 'cardio'
      ? exercises[0]?.name ?? 'Cardio'
      : category === 'mobilidade'
        ? exercises[0]?.name ?? 'Mobilidade'
        : 'Treino';

  return {
    id: `w-${Date.now()}`,
    date: referenceDate,
    title: extractedTitle ?? fallbackTitle,
    category,
    rawTranscript: transcript.trim(),
    exercises,
  };
}
