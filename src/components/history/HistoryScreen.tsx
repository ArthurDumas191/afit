import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Edit3, Plus, Trash2 } from 'lucide-react';
import { compareStrengthExercise, getComparisonBadgeStyle } from '@/engine/comparison';
import { formatShortPtBr } from '@/engine/date';
import { useAfit } from '@/state/AfitContext';
import type { Workout, WorkoutCategory, WorkoutExercise } from '@/types/domain';
import { Card } from '@/components/ui/Card';

type FilterValue = 'all' | Exclude<WorkoutCategory, 'misto'>;

function matchesCategory(ex: WorkoutExercise, filter: FilterValue): boolean {
  if (filter === 'all') return true;
  if (filter === 'forca') return ex.kind === 'strength';
  if (filter === 'cardio') return ex.kind === 'cardio';
  return ex.kind === 'mobility';
}

function getWorkoutCategoryTags(w: Workout): Array<'forca' | 'cardio' | 'mobilidade'> {
  const tags: Array<'forca' | 'cardio' | 'mobilidade'> = [];
  if (w.exercises.some((e) => e.kind === 'strength')) tags.push('forca');
  if (w.exercises.some((e) => e.kind === 'cardio')) tags.push('cardio');
  if (w.exercises.some((e) => e.kind === 'mobility')) tags.push('mobilidade');
  if (tags.length === 0 && w.category !== 'misto') tags.push(w.category);
  return tags;
}

const CATEGORY_TAG_META: Record<
  'forca' | 'cardio' | 'mobilidade',
  { label: string; className: string }
> = {
  forca: { label: 'Força', className: 'badge-outfit' },
  cardio: { label: 'Cardio', className: 'badge-hair' },
  mobilidade: { label: 'Mobilidade', className: 'border border-[#111111] bg-white text-[#111111]' },
};

function summarizeExercises(exercises: readonly WorkoutExercise[]): string {
  if (exercises.length === 1 && exercises[0].kind !== 'strength') {
    const ex = exercises[0];
    const parts = [
      ex.durationMin ? `${ex.durationMin} min` : null,
      ex.distanceKm ? `${ex.distanceKm} km` : null,
      ex.name.toLowerCase(),
    ].filter(Boolean);
    return parts.join(' ');
  }
  const n = exercises.length;
  return n === 1 ? '1 exercício' : `${n} exercícios`;
}

interface HistoryScreenProps {
  initialFilter: FilterValue;
  onNewWorkout: () => void;
  onEditWorkout: (workout: Workout) => void;
  onOpenCompare: (exerciseName?: string) => void;
}

export function HistoryScreen({
  initialFilter,
  onNewWorkout,
  onEditWorkout,
  onOpenCompare,
}: HistoryScreenProps) {
  const { workouts, deleteWorkout } = useAfit();
  const [filter, setFilter] = useState<FilterValue>(initialFilter);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    setFilter(initialFilter);
    setSelectedId(null);
  }, [initialFilter]);

  const filtered = useMemo(() => {
    const sorted = [...workouts].sort((a, b) => {
      const byDate = b.date.localeCompare(a.date);
      if (byDate !== 0) return byDate;
      return b.id.localeCompare(a.id);
    });
    if (filter === 'all') return sorted;
    return sorted.filter((w) => w.exercises.some((ex) => matchesCategory(ex, filter)));
  }, [workouts, filter]);

  const selected = workouts.find((w) => w.id === selectedId) ?? null;

  /* ---------- DETALHE DO TREINO ---------- */
  if (selected) {
    const visibleExercises = selected.exercises.filter((ex) => matchesCategory(ex, filter));

    return (
      <div className="space-y-4">
        <Card className="space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-[#737373] tabular-nums">
                {formatShortPtBr(selected.date)}
              </p>
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#111111]">
                {selected.title}
              </h2>
              {filter === 'all' ? (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {getWorkoutCategoryTags(selected).map((tag) => {
                    const meta = CATEGORY_TAG_META[tag];
                    return (
                      <span
                        key={tag}
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${meta.className}`}
                      >
                        {meta.label}
                      </span>
                    );
                  })}
                </div>
              ) : null}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onEditWorkout(selected)}
                aria-label="Editar treino"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#EAEAEA] text-[#111111] hover:border-[#111111]"
              >
                <Edit3 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteWorkout(selected.id);
                  setSelectedId(null);
                }}
                aria-label="Apagar treino"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#EAEAEA] text-[#737373] hover:border-[#111111] hover:text-[#111111]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSelectedId(null)}
            className="cursor-pointer text-xs font-bold text-[#737373] hover:text-[#111111]"
          >
            ← voltar para lista
          </button>
        </Card>

        <div className="space-y-2.5">
          {visibleExercises.map((ex) => {
            if (ex.kind === 'strength') {
              const comp = compareStrengthExercise(ex, workouts, {
                excludeWorkoutId: selected.id,
                beforeWorkout: { id: selected.id, date: selected.date },
              });
              const style = getComparisonBadgeStyle(comp.status);

              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => onOpenCompare(ex.name)}
                  className="w-full cursor-pointer rounded-2xl border border-[#EAEAEA] bg-white p-4 text-left transition-colors hover:border-[#111111]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-[#111111]">{ex.name}</p>
                      <p className="mt-0.5 text-xs font-bold text-[#737373] tabular-nums">
                        {ex.isBodyweight || ex.weightKg === 0
                          ? `Peso corporal · ${ex.reps.join(', ')}`
                          : `${ex.weightKg} kg · ${ex.reps.join(', ')}`}
                      </p>
                      {comp.previousSummary ? (
                        <p className="mt-1 text-[11px] font-medium text-[#737373] tabular-nums">
                          última: {comp.previousSummary}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {comp.badgeText && style ? (
                        <span
                          className="rounded-full px-2.5 py-0.5 text-[11px] font-extrabold tabular-nums"
                          style={style}
                        >
                          {comp.badgeText}
                        </span>
                      ) : null}
                      <ArrowRight className="h-3.5 w-3.5 text-[#737373]" />
                    </div>
                  </div>
                </button>
              );
            }

            return (
              <button
                key={ex.id}
                type="button"
                onClick={() => onOpenCompare(ex.name)}
                className="w-full cursor-pointer rounded-2xl border border-[#EAEAEA] bg-white p-4 text-left transition-colors hover:border-[#111111]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-extrabold text-[#111111]">{ex.name}</p>
                    <p className="mt-0.5 text-xs font-bold text-[#737373] tabular-nums">
                      {[
                        ex.durationMin ? `${ex.durationMin} min` : null,
                        ex.distanceKm ? `${ex.distanceKm} km` : null,
                        ex.intensity ?? null,
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'concluído'}
                    </p>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-[#737373]" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  /* ---------- LISTA CRONOLÓGICA ---------- */
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#737373] tabular-nums">
          {filtered.length} {filtered.length === 1 ? 'registro' : 'registros'}
        </span>

        <button
          type="button"
          onClick={onNewWorkout}
          aria-label="Novo treino"
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#EAEAEA] bg-white text-[#111111] hover:border-[#111111]"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {filtered.length === 0 ? (
        <Card className="py-8 text-center">
          <p className="text-sm font-bold text-[#111111]">Nenhum registro ainda.</p>
          <button
            type="button"
            onClick={onNewWorkout}
            className="mt-3 cursor-pointer rounded-full px-4 py-2 text-xs font-bold btn-outfit"
          >
            Gravar treino
          </button>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((w) => {
            const categoryExercises = w.exercises.filter((ex) => matchesCategory(ex, filter));
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => setSelectedId(w.id)}
                className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[#EAEAEA] bg-white px-4 py-3.5 text-left transition-colors hover:border-[#111111]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="w-11 shrink-0 text-xs font-bold text-[#737373] tabular-nums">
                    {formatShortPtBr(w.date)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-display text-base font-bold text-[#111111]">
                      {w.title}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-semibold text-[#737373] tabular-nums">
                        {summarizeExercises(categoryExercises)}
                      </span>
                      {filter === 'all'
                        ? getWorkoutCategoryTags(w).map((tag) => {
                            const meta = CATEGORY_TAG_META[tag];
                            return (
                              <span
                                key={tag}
                                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold leading-none ${meta.className}`}
                              >
                                {meta.label}
                              </span>
                            );
                          })
                        : null}
                    </div>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#737373]" />
              </button>
            );
          })}
        </div>
      )}

      <button
        type="button"
        onClick={() => onOpenCompare()}
        className="w-full cursor-pointer rounded-2xl border border-[#EAEAEA] bg-white py-2.5 text-xs font-bold text-[#737373] hover:border-[#111111] hover:text-[#111111]"
      >
        Comparar por exercício →
      </button>
    </div>
  );
}
