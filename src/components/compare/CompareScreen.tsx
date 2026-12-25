import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import {
  buildExerciseTimeline,
  getComparisonBadgeStyle,
  listUniqueExercises,
} from '@/engine/comparison';
import { formatShortPtBr } from '@/engine/date';
import { normalizeText } from '@/engine/normalize';
import { useAfit } from '@/state/AfitContext';
import { Card } from '@/components/ui/Card';

interface CompareScreenProps {
  initialExercise?: string | null;
}

export function CompareScreen({ initialExercise }: CompareScreenProps) {
  const { workouts } = useAfit();
  const [query, setQuery] = useState('');
  const [selectedName, setSelectedName] = useState<string | null>(initialExercise ?? null);

  const uniqueExercises = useMemo(() => listUniqueExercises(workouts), [workouts]);

  const filtered = useMemo(() => {
    const q = normalizeText(query);
    if (!q) return uniqueExercises;
    return uniqueExercises.filter((item) => normalizeText(item.name).includes(q) || item.key.includes(q));
  }, [uniqueExercises, query]);

  const timeline = useMemo(
    () => (selectedName ? buildExerciseTimeline(selectedName, workouts) : []),
    [selectedName, workouts],
  );

  if (selectedName) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#111111]">{selectedName}</h2>
            <p className="text-xs font-medium text-[#737373]">
              {timeline.length} {timeline.length === 1 ? 'registro' : 'registros'} em todos os treinos
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSelectedName(null)}
            className="cursor-pointer rounded-full border border-[#EAEAEA] px-3 py-1.5 text-xs font-bold text-[#111111] hover:border-[#111111]"
          >
            trocar
          </button>
        </div>

        <div className="space-y-2">
          {timeline.map((entry) => {
            const ex = entry.exercise;
            const comp = entry.comparison;
            const style = comp ? getComparisonBadgeStyle(comp.status) : null;

            return (
              <Card key={`${entry.workoutId}-${ex.id}`} className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#737373] tabular-nums">
                      {formatShortPtBr(entry.date)}
                    </span>
                    <span className="truncate text-xs font-bold text-[#111111]">
                      {entry.title}
                    </span>
                  </div>

                  {ex.kind === 'strength' ? (
                    <div className="mt-1">
                      <p className="text-sm font-extrabold text-[#111111] tabular-nums">
                        {ex.isBodyweight || ex.weightKg === 0
                          ? `Peso corporal · ${ex.reps.join(', ')}`
                          : `${ex.weightKg} kg · ${ex.reps.join(', ')}`}
                      </p>
                      {(ex.isBodyweight || ex.weightKg === 0) && comp?.previousSummary ? (
                        <p className="text-[11px] font-medium text-[#737373] tabular-nums">
                          anterior: {comp.previousSummary}
                        </p>
                      ) : null}
                    </div>
                  ) : (
                    <p className="mt-1 text-sm font-extrabold text-[#111111] tabular-nums">
                      {[
                        ex.durationMin ? `${ex.durationMin} min` : null,
                        ex.distanceKm ? `${ex.distanceKm} km` : null,
                        ex.intensity ?? null,
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'concluído'}
                    </p>
                  )}
                </div>

                {comp?.badgeText && style ? (
                  <span
                    className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold tabular-nums"
                    style={style}
                  >
                    {comp.badgeText}
                  </span>
                ) : null}
              </Card>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#737373]" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar exercício..."
          className="w-full rounded-2xl border border-[#EAEAEA] bg-white py-2.5 pr-4 pl-10 text-sm font-bold text-[#111111] focus:border-[#111111] focus:outline-none"
        />
      </div>

      {filtered.length === 0 ? (
        <Card className="py-8 text-center">
          <p className="text-sm font-bold text-[#737373]">Nenhum exercício encontrado.</p>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setSelectedName(item.name)}
              className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[#EAEAEA] bg-white px-4 py-3 text-left transition-colors hover:border-[#111111]"
            >
              <span className="truncate font-display text-sm font-bold text-[#111111]">
                {item.name}
              </span>
              <span className="shrink-0 text-xs font-bold text-[#737373] tabular-nums">
                {item.count}× · {formatShortPtBr(item.lastDate)}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
