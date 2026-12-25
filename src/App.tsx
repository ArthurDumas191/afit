import { useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import {
  Activity,
  ArrowLeft,
  Clock,
  Dumbbell,
  HeartPulse,
  Mic,
  MoreHorizontal,
} from 'lucide-react';
import { pickRandomGreetingWord } from '@/data/greetings';
import { AfitProvider, useAfit } from '@/state/AfitContext';
import type { Workout, WorkoutCategory } from '@/types/domain';
import { AvatarCustomizerModal } from '@/components/avatar/AvatarCustomizerModal';
import { MinimalAvatar } from '@/components/avatar/MinimalAvatar';
import { CompareScreen } from '@/components/compare/CompareScreen';
import { HistoryScreen } from '@/components/history/HistoryScreen';
import { RecordWorkoutScreen } from '@/components/record/RecordWorkoutScreen';
import { OtherModal } from '@/components/settings/OtherModal';

type ScreenState =
  | { id: 'home' }
  | { id: 'record'; editing?: Workout | null; manual?: boolean }
  | { id: 'history'; filter: 'all' | Exclude<WorkoutCategory, 'misto'> }
  | { id: 'compare'; exerciseName?: string | null };

function AfitApp() {
  const { hydrated, today, userName, avatar, workouts } = useAfit();
  const [screen, setScreen] = useState<ScreenState>({ id: 'home' });
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [otherOpen, setOtherOpen] = useState(false);
  // Sorteada uma única vez ao abrir o app
  const [greetingWord] = useState(() => pickRandomGreetingWord());

  const hasWorkoutToday = workouts.some((w) => w.date === today);

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <span className="font-display text-lg font-extrabold tracking-tight text-[#111111]">
          afit
        </span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-[#111111]">
      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col px-5 pt-5 pb-10">
        {screen.id === 'home' ? (
          <div className="flex flex-1 flex-col">
            {/* Topo discreto */}
            <header className="flex items-center justify-between">
              <span className="font-display text-lg font-extrabold tracking-tight text-[#111111]">
                afit
              </span>
              <button
                type="button"
                onClick={() => setOtherOpen(true)}
                aria-label="Abrir outros"
                className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-semibold text-[#737373] transition-colors hover:bg-[#F5F5F5] hover:text-[#111111]"
              >
                <MoreHorizontal className="h-4 w-4" strokeWidth={1.75} />
                <span>outros</span>
              </button>
            </header>

            {/* Destaque central */}
            <main className="flex flex-1 flex-col items-center justify-center py-6">
              <button
                type="button"
                onClick={() => setAvatarOpen(true)}
                aria-label="Personalizar boneco"
                className="w-44 sm:w-48 aspect-[5/7] shrink-0 cursor-pointer rounded-3xl transition-transform duration-200 hover:scale-[1.02] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]"
              >
                <MinimalAvatar
                  config={avatar}
                  pose={hasWorkoutToday ? 'thumbsUp' : 'neutral'}
                />
              </button>

              <div className="mt-5 text-center">
                <h1 className="font-display text-[32px] leading-[1.08] font-extrabold tracking-tight text-[#111111]">
                  <span className="block">olá, {userName.toLowerCase()}</span>
                  <span className="block">
                    bora{' '}
                    <span
                      className="underline decoration-4 underline-offset-4"
                      style={{
                        color: 'var(--color-outfit-text-on-white)',
                        textDecorationColor: 'var(--color-outfit)',
                      }}
                    >
                      {greetingWord}
                    </span>
                  </span>
                </h1>
              </div>

              {/* Botão principal de microfone */}
              <div className="mt-8 flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => setScreen({ id: 'record' })}
                  aria-label="Gravar treino"
                  className="btn-outfit flex h-16 w-16 cursor-pointer items-center justify-center rounded-full transition-transform hover:scale-105 active:scale-95"
                >
                  <Mic className="h-6 w-6" strokeWidth={2} />
                </button>
                <span className="mt-2 text-xs font-bold tracking-tight text-[#111111]">
                  Gravar treino
                </span>
              </div>

              {/* 4 atalhos minimalistas */}
              <nav aria-label="Atalhos de histórico" className="mt-9 grid w-full grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => setScreen({ id: 'history', filter: 'forca' })}
                  className="flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl px-1 py-3 text-[#111111] transition-colors hover:bg-[#F7F7F7] active:scale-[0.97]"
                >
                  <Dumbbell className="h-5 w-5" strokeWidth={1.6} />
                  <span className="text-[11px] font-bold tracking-tight">Força</span>
                </button>

                <button
                  type="button"
                  onClick={() => setScreen({ id: 'history', filter: 'cardio' })}
                  className="flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl px-1 py-3 text-[#111111] transition-colors hover:bg-[#F7F7F7] active:scale-[0.97]"
                >
                  <HeartPulse className="h-5 w-5" strokeWidth={1.6} />
                  <span className="text-[11px] font-bold tracking-tight">Cardio</span>
                </button>

                <button
                  type="button"
                  onClick={() => setScreen({ id: 'history', filter: 'mobilidade' })}
                  className="flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl px-1 py-3 text-[#111111] transition-colors hover:bg-[#F7F7F7] active:scale-[0.97]"
                >
                  <Activity className="h-5 w-5" strokeWidth={1.6} />
                  <span className="text-[11px] font-bold tracking-tight">Mobilidade</span>
                </button>

                <button
                  type="button"
                  onClick={() => setScreen({ id: 'history', filter: 'all' })}
                  className="flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl px-1 py-3 text-[#111111] transition-colors hover:bg-[#F7F7F7] active:scale-[0.97]"
                >
                  <Clock className="h-5 w-5" strokeWidth={1.6} />
                  <span className="text-[11px] font-bold tracking-tight">Histórico</span>
                </button>
              </nav>
            </main>
          </div>
        ) : (
          <div className="flex flex-1 flex-col gap-5">
            <header className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    if (screen.id === 'compare' && screen.exerciseName) {
                      setScreen({ id: 'history', filter: 'all' });
                    } else {
                      setScreen({ id: 'home' });
                    }
                  }}
                  aria-label="Voltar"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#EAEAEA] bg-white text-[#111111] hover:border-[#111111]"
                >
                  <ArrowLeft className="h-4 w-4" strokeWidth={2} />
                </button>
                <h1 className="font-display text-2xl font-extrabold lowercase tracking-tight text-[#111111]">
                  {screen.id === 'record'
                    ? screen.editing
                      ? 'editar treino'
                      : 'gravar treino'
                    : screen.id === 'compare'
                      ? 'comparar'
                      : screen.filter === 'forca'
                        ? 'força'
                        : screen.filter === 'cardio'
                          ? 'cardio'
                          : screen.filter === 'mobilidade'
                            ? 'mobilidade'
                            : 'histórico'}
                </h1>
              </div>

              <button
                type="button"
                onClick={() => setAvatarOpen(true)}
                aria-label="Personalizar boneco"
                className="h-9 w-9 shrink-0 cursor-pointer overflow-hidden rounded-full border border-[#EAEAEA] bg-white p-0.5 hover:border-[#111111]"
              >
                <div className="mx-auto h-full w-6 aspect-[5/7]">
                  <MinimalAvatar config={avatar} />
                </div>
              </button>
            </header>

            <AnimatePresence mode="wait">
              <motion.main
                key={screen.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.15 }}
                className="flex-1"
              >
                {screen.id === 'record' ? (
                  <RecordWorkoutScreen
                    editingWorkout={screen.editing}
                    startManual={screen.manual}
                    onSaved={() => setScreen({ id: 'home' })}
                  />
                ) : null}

                {screen.id === 'history' ? (
                  <HistoryScreen
                    initialFilter={screen.filter}
                    onNewWorkout={() => setScreen({ id: 'record' })}
                    onEditWorkout={(w) => setScreen({ id: 'record', editing: w })}
                    onOpenCompare={(name) => setScreen({ id: 'compare', exerciseName: name ?? null })}
                  />
                ) : null}

                {screen.id === 'compare' ? (
                  <CompareScreen initialExercise={screen.exerciseName} />
                ) : null}
              </motion.main>
            </AnimatePresence>
          </div>
        )}
      </div>

      <AvatarCustomizerModal open={avatarOpen} onClose={() => setAvatarOpen(false)} />
      <OtherModal
        open={otherOpen}
        onClose={() => setOtherOpen(false)}
        onOpenAvatar={() => setAvatarOpen(true)}
      />
    </div>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AfitProvider>
        <AfitApp />
      </AfitProvider>
    </MotionConfig>
  );
}

export default App;
