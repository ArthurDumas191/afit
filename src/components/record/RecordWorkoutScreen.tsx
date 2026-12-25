import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Loader2,
  Mic,
  PenLine,
  Plus,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import { blobToBase64, parseWorkoutViaApi } from '@/ai/apiClient';
import { chooseSupportedMimeType } from '@/ai/audioUtils';
import { EXAMPLE_AUDIO_PHRASES } from '@/data/demoData';
import {
  buildTitleSuggestions,
  compareStrengthExercise,
  getComparisonBadgeStyle,
  inferWorkoutCategory,
  listUniqueExercises,
} from '@/engine/comparison';
import { formatRepsList, parseRepsInput } from '@/engine/normalize';
import { parseWorkoutTranscript } from '@/engine/workoutParser';
import { useAfit } from '@/state/AfitContext';
import { loadSavedPin, savePin } from '@/storage/pinStorage';
import type { Workout, WorkoutExercise } from '@/types/domain';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';

const MAX_RECORDING_SECONDS = 120;

interface RecordWorkoutScreenProps {
  editingWorkout?: Workout | null;
  startManual?: boolean;
  onSaved: (saved: Workout) => void;
}

export function RecordWorkoutScreen({
  editingWorkout,
  startManual = false,
  onSaved,
}: RecordWorkoutScreenProps) {
  const { today, workouts, saveWorkout } = useAfit();

  const [transcript, setTranscript] = useState(editingWorkout?.rawTranscript ?? '');
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [showHeardTranscript, setShowHeardTranscript] = useState(false);

  // Áudio mantido em memória caso a API peça PIN (401) para tentar de novo sem regravar
  const [pendingAudio, setPendingAudio] = useState<{
    audioBase64?: string;
    mimeType?: string;
    text?: string;
  } | null>(null);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinDraft, setPinDraft] = useState(() => loadSavedPin());
  const [pinError, setPinError] = useState<string | null>(null);
  const [showPin, setShowPin] = useState(false);

  const [draft, setDraft] = useState<Workout | null>(() => {
    if (editingWorkout) return structuredClone(editingWorkout);
    if (startManual) {
      return {
        id: `w-${Date.now()}`,
        date: today,
        title: '',
        category: 'forca',
        exercises: [
          {
            id: `ex-${Date.now()}-0`,
            kind: 'strength',
            name: '',
            isBodyweight: false,
            weightKg: 0,
            reps: [10, 10, 10],
          },
        ],
      };
    }
    return null;
  });

  const [repsTextMap, setRepsTextMap] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const ex of editingWorkout?.exercises ?? []) {
      if (ex.kind === 'strength') {
        map[ex.id] = formatRepsList(ex.reps);
      }
    }
    return map;
  });

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const titleSuggestions = useMemo(() => buildTitleSuggestions(workouts), [workouts]);
  const knownExercises = useMemo(
    () => listUniqueExercises(workouts).map((e) => e.name),
    [workouts],
  );

  const cleanupTracks = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      try {
        if (recorderRef.current && recorderRef.current.state !== 'inactive') {
          recorderRef.current.stop();
        }
      } catch {
        // noop
      }
      cleanupTracks();
    };
  }, []);

  const openDraft = (next: Workout) => {
    const map: Record<string, string> = {};
    for (const ex of next.exercises) {
      if (ex.kind === 'strength') {
        map[ex.id] = formatRepsList(ex.reps);
      }
    }
    setRepsTextMap(map);
    setDraft(next);
  };

  const organizeLocally = (text: string, notice?: string) => {
    const clean = text.trim();
    if (!clean) return;
    if (notice) setStatusNotice(notice);
    openDraft(parseWorkoutTranscript(clean, today));
  };

  const submitToAi = async (
    payload: { audioBase64?: string; mimeType?: string; text?: string },
    overridePin?: string,
  ) => {
    setIsProcessing(true);
    setStatusNotice(null);

    const pin = (overridePin ?? loadSavedPin()).trim();
    const res = await parseWorkoutViaApi({
      ...payload,
      localDate: today,
      knownExercises,
      pin,
    });

    setIsProcessing(false);

    if (res.ok) {
      setPendingAudio(null);
      setPinModalOpen(false);
      setPinError(null);
      if (res.transcript) setTranscript(res.transcript);
      openDraft(res.workout);
      return;
    }

    if (res.reason === 'unauthorized') {
      setPendingAudio(payload);
      setPinDraft(pin);
      setPinError(res.message);
      setPinModalOpen(true);
      return;
    }

    // Fallback limpo quando /api/parse-workout não está ativo, offline ou falhou
    setPendingAudio(null);
    if (payload.text) {
      organizeLocally(payload.text, res.message);
    } else {
      setStatusNotice(
        `${res.message} Você pode digitar ou ditar pelo teclado abaixo.`,
      );
    }
  };

  const stopRecording = () => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        // noop
      }
    }
    setIsRecording(false);
  };

  const startRecording = async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setStatusNotice(
        'Gravação direta indisponível neste navegador — digite ou use o ditado do teclado.',
      );
      return;
    }

    setStatusNotice(null);
    setElapsedSeconds(0);
    chunksRef.current = [];

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setStatusNotice('Permissão de microfone negada. Use o campo de texto ou um exemplo.');
      return;
    }

    streamRef.current = stream;

    const chosenMime = chooseSupportedMimeType((mime) => {
      try {
        return MediaRecorder.isTypeSupported(mime);
      } catch {
        return false;
      }
    });

    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, {
        ...(chosenMime ? { mimeType: chosenMime } : {}),
        audioBitsPerSecond: 32_000,
      });
    } catch {
      recorder = new MediaRecorder(stream);
    }

    recorderRef.current = recorder;

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        chunksRef.current.push(event.data);
      }
    };

    recorder.onstop = async () => {
      cleanupTracks();
      setIsRecording(false);
      const effectiveMime = recorder.mimeType || chosenMime || 'audio/mp4';
      const blob = new Blob(chunksRef.current, { type: effectiveMime });
      chunksRef.current = [];

      if (blob.size < 200) {
        setStatusNotice('Áudio muito curto. Tente novamente ou digite o treino.');
        return;
      }

      try {
        const audioBase64 = await blobToBase64(blob);
        await submitToAi({ audioBase64, mimeType: effectiveMime });
      } catch {
        setStatusNotice('Não foi possível preparar o áudio — use o texto abaixo.');
      }
    };

    recorder.start();
    setIsRecording(true);

    timerRef.current = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        if (next >= MAX_RECORDING_SECONDS) {
          stopRecording();
        }
        return next;
      });
    }, 1000);
  };

  const handleRetryWithPin = async (e: React.FormEvent) => {
    e.preventDefault();
    savePin(pinDraft);
    setPinError(null);
    if (!pendingAudio) {
      setPinModalOpen(false);
      return;
    }
    await submitToAi(pendingAudio, pinDraft);
  };

  const startManualBlank = () => {
    const id = `ex-${Date.now()}-0`;
    setRepsTextMap({ [id]: '10, 10, 10' });
    setDraft({
      id: `w-${Date.now()}`,
      date: today,
      title: '',
      category: 'forca',
      exercises: [
        {
          id,
          kind: 'strength',
          name: '',
          isBodyweight: false,
          weightKg: 0,
          reps: [10, 10, 10],
        },
      ],
    });
  };

  const updateExercise = (id: string, updater: (ex: WorkoutExercise) => WorkoutExercise) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const exercises = prev.exercises.map((ex) => (ex.id === id ? updater(ex) : ex));
      return { ...prev, category: inferWorkoutCategory(exercises), exercises };
    });
  };

  const addExercise = (kind: WorkoutExercise['kind']) => {
    const id = `ex-${Date.now()}`;
    if (kind === 'strength') {
      setRepsTextMap((m) => ({ ...m, [id]: '10, 10, 10' }));
    }
    setDraft((prev) => {
      if (!prev) return prev;
      const item: WorkoutExercise =
        kind === 'strength'
          ? {
              id,
              kind: 'strength',
              name: '',
              isBodyweight: false,
              weightKg: 0,
              reps: [10, 10, 10],
            }
          : {
              id,
              kind,
              name: kind === 'cardio' ? 'Bike' : 'Alongamento',
              durationMin: kind === 'cardio' ? 20 : 10,
              intensity: 'Leve',
            };
      const exercises = [...prev.exercises, item];
      return { ...prev, category: inferWorkoutCategory(exercises), exercises };
    });
  };

  const removeExercise = (id: string) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const exercises = prev.exercises.filter((ex) => ex.id !== id);
      return { ...prev, category: inferWorkoutCategory(exercises), exercises };
    });
  };

  const handleSave = () => {
    if (!draft) return;
    const validExercises = draft.exercises
      .filter((ex) => ex.name.trim().length > 0)
      .map((ex) => {
        if (ex.kind !== 'strength') {
          return { ...ex, name: ex.name.trim() };
        }
        const reps = parseRepsInput(repsTextMap[ex.id] ?? formatRepsList(ex.reps));
        return {
          ...ex,
          name: ex.name.trim(),
          weightKg: ex.isBodyweight ? 0 : Math.max(0, Number(ex.weightKg) || 0),
          reps,
        };
      });

    if (validExercises.length === 0) return;

    const category = inferWorkoutCategory(validExercises);
    const finalTitle =
      draft.title.trim() ||
      (category === 'cardio' || category === 'mobilidade' ? validExercises[0].name : 'Treino');

    const finalWorkout: Workout = {
      ...draft,
      title: finalTitle,
      category,
      exercises: validExercises,
    };

    saveWorkout(finalWorkout);
    onSaved(finalWorkout);
  };

  const mm = String(Math.floor(elapsedSeconds / 60)).padStart(2, '0');
  const ss = String(elapsedSeconds % 60).padStart(2, '0');
  const canSave = Boolean(draft && draft.exercises.some((e) => e.name.trim().length > 0));

  /* ---------- ETAPA 1: GRAVAÇÃO REAL (MediaRecorder) + FALLBACK ---------- */
  if (!draft) {
    return (
      <div className="space-y-4">
        <Card className="flex flex-col items-center gap-4 py-7">
          <button
            type="button"
            disabled={isProcessing}
            onClick={isRecording ? stopRecording : () => void startRecording()}
            aria-label={isRecording ? 'Parar gravação' : 'Começar a gravar'}
            className={`flex h-20 w-20 cursor-pointer items-center justify-center rounded-full transition-transform active:scale-95 disabled:opacity-60 ${
              isRecording ? 'bg-[#111111] text-white' : 'btn-outfit'
            }`}
          >
            {isProcessing ? (
              <Loader2 className="h-7 w-7 animate-spin" />
            ) : isRecording ? (
              <Square className="h-7 w-7 fill-current" />
            ) : (
              <Mic className="h-8 w-8" strokeWidth={2} />
            )}
          </button>

          <div className="text-center">
            <p className="font-display text-base font-bold text-[#111111]">
              {isProcessing
                ? 'organizando áudio...'
                : isRecording
                  ? `gravando ${mm}:${ss}`
                  : 'toque para gravar'}
            </p>
            {isRecording ? (
              <p className="mt-0.5 text-[11px] font-semibold text-[#737373] tabular-nums">
                limite 02:00 · toque para parar
              </p>
            ) : null}
          </div>

          {statusNotice ? (
            <p className="w-full rounded-xl border border-[#EAEAEA] px-3 py-2 text-center text-xs font-semibold text-[#737373]">
              {statusNotice}
            </p>
          ) : null}

          <div className="w-full space-y-2 pt-1">
            <textarea
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder='Ou digite / dite pelo teclado: "Hoje fiz full body costas, puxada frontal 3 de 10 com 65 kg e barra fixa 8, 7 e 6"'
              rows={3}
              className="w-full rounded-2xl border border-[#EAEAEA] bg-white p-3 text-sm font-medium text-[#111111] focus:border-[#111111] focus:outline-none"
            />
            <Button
              variant="outfit"
              size="lg"
              className="w-full"
              disabled={!transcript.trim() || isProcessing}
              onClick={() => organizeLocally(transcript)}
            >
              <Sparkles className="h-4 w-4" />
              Organizar treino
            </Button>
          </div>
        </Card>

        {/* 3 exemplos clicáveis */}
        <div className="space-y-2">
          <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-[#737373]">
            Exemplos rápidos
          </p>
          <div className="flex flex-wrap gap-1.5">
            {EXAMPLE_AUDIO_PHRASES.map((ex) => (
              <button
                key={ex.id}
                type="button"
                onClick={() => {
                  setTranscript(ex.text);
                  organizeLocally(ex.text);
                }}
                className="cursor-pointer rounded-full border border-[#EAEAEA] bg-white px-3 py-1.5 text-xs font-bold text-[#111111] hover:border-[#111111]"
              >
                {ex.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={startManualBlank}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-[#EAEAEA] bg-white py-3 text-xs font-bold text-[#111111] hover:border-[#111111]"
        >
          <PenLine className="h-3.5 w-3.5" />
          Registrar manual
        </button>

        {/* Modal simples de PIN caso /api/parse-workout responda 401 */}
        <Modal
          open={pinModalOpen}
          onClose={() => {
            setPinModalOpen(false);
            setPendingAudio(null);
          }}
          title="PIN de acesso da IA"
          subtitle="Seu áudio está guardado em memória — digite o PIN para tentar de novo."
          maxWidthClass="max-w-sm"
        >
          <form onSubmit={(e) => void handleRetryWithPin(e)} className="space-y-3">
            {pinError ? (
              <p className="rounded-xl border border-[#111111] px-3 py-2 text-xs font-bold text-[#111111]">
                {pinError}
              </p>
            ) : null}

            <div className="flex items-center gap-2">
              <input
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                autoFocus
                value={pinDraft}
                onChange={(e) => setPinDraft(e.target.value)}
                placeholder="Digite seu PIN"
                className="min-w-0 flex-1 rounded-xl border border-[#EAEAEA] px-3 py-2.5 text-sm font-bold tabular-nums focus:border-[#111111] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPin((v) => !v)}
                aria-label={showPin ? 'Ocultar PIN' : 'Mostrar PIN'}
                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#EAEAEA] text-[#111111]"
              >
                {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="md"
                className="flex-1"
                onClick={() => {
                  setPinModalOpen(false);
                  setPendingAudio(null);
                  setStatusNotice('Sem PIN — use o campo de texto ou os exemplos.');
                }}
              >
                Usar texto
              </Button>
              <Button type="submit" variant="outfit" size="md" className="flex-1" disabled={!pinDraft.trim() || isProcessing}>
                {isProcessing ? 'Enviando...' : 'Tentar de novo'}
              </Button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  /* ---------- ETAPA 2: REVISÃO "TUDO ANOTADINHO" ---------- */
  return (
    <div className="space-y-4">
      {statusNotice ? (
        <p className="rounded-xl border border-[#EAEAEA] bg-white px-3 py-2 text-xs font-semibold text-[#737373]">
          {statusNotice}
        </p>
      ) : null}

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="font-display text-lg font-bold text-[#111111]">tudo anotadinho</p>
          {!editingWorkout ? (
            <button
              type="button"
              onClick={() => setDraft(null)}
              className="cursor-pointer text-xs font-bold text-[#737373] hover:text-[#111111]"
            >
              regravar
            </button>
          ) : null}
        </div>

        {/* Título livre + sugestões rápidas */}
        <div className="space-y-2">
          <input
            type="text"
            aria-label="Título do treino"
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            placeholder="Título livre (ex.: Full Body Costas, Corrida...)"
            className="w-full rounded-xl border border-[#111111] bg-white px-3 py-2.5 text-sm font-bold text-[#111111] focus:outline-none"
          />
          <div className="flex flex-wrap gap-1.5">
            {titleSuggestions.slice(0, 6).map((sugg) => (
              <button
                key={sugg}
                type="button"
                onClick={() => setDraft({ ...draft, title: sugg })}
                className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-bold ${
                  draft.title.toLowerCase() === sugg.toLowerCase()
                    ? 'bg-[#111111] text-white'
                    : 'border border-[#EAEAEA] text-[#737373] hover:text-[#111111]'
                }`}
              >
                {sugg}
              </button>
            ))}
          </div>
        </div>

        <label className="block">
          <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#737373]">
            Data
          </span>
          <input
            type="date"
            value={draft.date}
            onChange={(e) => setDraft({ ...draft, date: e.target.value })}
            className="w-full rounded-xl border border-[#EAEAEA] bg-white px-3 py-2 text-sm font-bold tabular-nums focus:border-[#111111] focus:outline-none"
          />
        </label>

        {/* Trecho discreto recolhível: o que entendi do áudio */}
        {draft.rawTranscript ? (
          <div className="border-t border-[#EAEAEA] pt-2">
            <button
              type="button"
              onClick={() => setShowHeardTranscript((v) => !v)}
              className="flex w-full cursor-pointer items-center justify-between text-[11px] font-bold text-[#737373] hover:text-[#111111]"
            >
              <span>o que entendi do áudio</span>
              {showHeardTranscript ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
            {showHeardTranscript ? (
              <p className="mt-1.5 text-xs font-medium leading-relaxed text-[#737373]">
                {draft.rawTranscript}
              </p>
            ) : null}
          </div>
        ) : null}
      </Card>

      {/* Exercícios editáveis */}
      <div className="space-y-2.5">
        {draft.exercises.map((ex) => {
          if (ex.kind === 'strength') {
            const comp = compareStrengthExercise(
              { name: ex.name, weightKg: ex.weightKg, isBodyweight: ex.isBodyweight },
              workouts,
              { excludeWorkoutId: draft.id },
            );
            const compStyle = getComparisonBadgeStyle(comp.status);

            return (
              <Card key={ex.id} className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    aria-label="Nome do exercício"
                    value={ex.name}
                    onChange={(e) =>
                      updateExercise(ex.id, (curr) => ({ ...curr, name: e.target.value }))
                    }
                    placeholder="Nome do exercício"
                    className="min-w-0 flex-1 rounded-xl border border-[#EAEAEA] px-3 py-2 text-sm font-bold text-[#111111] focus:border-[#111111] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => removeExercise(ex.id)}
                    aria-label="Remover exercício"
                    className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#EAEAEA] text-[#737373] hover:border-[#111111]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-[112px_minmax(0,1fr)] gap-2">
                  <label
                    className={`flex items-center gap-1 rounded-xl border border-[#EAEAEA] px-2.5 py-2 ${
                      ex.isBodyweight ? 'opacity-45' : ''
                    }`}
                  >
                    <input
                      type="number"
                      step="0.5"
                      min={0}
                      disabled={ex.isBodyweight}
                      aria-label={`Peso total ${ex.name || 'exercício'}`}
                      value={ex.isBodyweight ? 0 : ex.weightKg}
                      onChange={(e) =>
                        updateExercise(ex.id, (curr) =>
                          curr.kind === 'strength'
                            ? { ...curr, weightKg: Math.max(0, Number(e.target.value) || 0) }
                            : curr,
                        )
                      }
                      className="w-full min-w-0 bg-transparent text-right text-sm font-extrabold text-[#111111] tabular-nums focus:outline-none"
                    />
                    <span className="shrink-0 text-xs font-bold text-[#737373]">kg</span>
                  </label>

                  <input
                    type="text"
                    aria-label={`Repetições ${ex.name || 'exercício'}`}
                    value={repsTextMap[ex.id] ?? formatRepsList(ex.reps)}
                    onChange={(e) => {
                      const val = e.target.value;
                      setRepsTextMap((m) => ({ ...m, [ex.id]: val }));
                      updateExercise(ex.id, (curr) =>
                        curr.kind === 'strength' ? { ...curr, reps: parseRepsInput(val) } : curr,
                      );
                    }}
                    placeholder="10, 10, 9"
                    className="w-full min-w-0 rounded-xl border border-[#EAEAEA] px-3 py-2 text-sm font-bold text-[#111111] tabular-nums focus:border-[#111111] focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-[#737373]">
                    <input
                      type="checkbox"
                      checked={ex.isBodyweight}
                      onChange={(e) =>
                        updateExercise(ex.id, (curr) =>
                          curr.kind === 'strength'
                            ? {
                                ...curr,
                                isBodyweight: e.target.checked,
                                weightKg: e.target.checked ? 0 : curr.weightKg,
                              }
                            : curr,
                        )
                      }
                      className="h-3.5 w-3.5 accent-[#111111]"
                    />
                    peso corporal
                  </label>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {comp.previousSummary ? (
                      <span className="text-[11px] font-semibold text-[#737373] tabular-nums">
                        última: {comp.previousSummary}
                      </span>
                    ) : null}
                    {comp.badgeText && compStyle ? (
                      <span
                        className="rounded-full px-2 py-0.5 text-[11px] font-extrabold tabular-nums"
                        style={compStyle}
                      >
                        {comp.badgeText}
                      </span>
                    ) : null}
                  </div>
                </div>

                {ex.notes ? (
                  <p className="text-[11px] font-semibold text-[#737373]">{ex.notes}</p>
                ) : null}
              </Card>
            );
          }

          return (
            <Card key={ex.id} className="space-y-2.5">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  aria-label="Nome da atividade"
                  value={ex.name}
                  onChange={(e) =>
                    updateExercise(ex.id, (curr) => ({ ...curr, name: e.target.value }))
                  }
                  placeholder="Ex.: Bike, Corrida, Alongamento"
                  className="min-w-0 flex-1 rounded-xl border border-[#EAEAEA] px-3 py-2 text-sm font-bold text-[#111111] focus:border-[#111111] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => removeExercise(ex.id)}
                  aria-label="Remover atividade"
                  className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#EAEAEA] text-[#737373] hover:border-[#111111]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <label className="block min-w-0">
                  <span className="mb-0.5 block text-[10px] font-bold uppercase text-[#737373]">
                    Min
                  </span>
                  <input
                    type="number"
                    min={1}
                    value={ex.durationMin ?? ''}
                    onChange={(e) =>
                      updateExercise(ex.id, (curr) =>
                        curr.kind !== 'strength'
                          ? {
                              ...curr,
                              durationMin: e.target.value ? Number(e.target.value) : undefined,
                            }
                          : curr,
                      )
                    }
                    className="w-full min-w-0 rounded-xl border border-[#EAEAEA] px-2.5 py-1.5 text-sm font-bold tabular-nums"
                  />
                </label>

                <label className="block min-w-0">
                  <span className="mb-0.5 block text-[10px] font-bold uppercase text-[#737373]">
                    Km
                  </span>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    value={ex.distanceKm ?? ''}
                    onChange={(e) =>
                      updateExercise(ex.id, (curr) =>
                        curr.kind !== 'strength'
                          ? {
                              ...curr,
                              distanceKm: e.target.value ? Number(e.target.value) : undefined,
                            }
                          : curr,
                      )
                    }
                    className="w-full min-w-0 rounded-xl border border-[#EAEAEA] px-2.5 py-1.5 text-sm font-bold tabular-nums"
                  />
                </label>

                <label className="block min-w-0">
                  <span className="mb-0.5 block text-[10px] font-bold uppercase text-[#737373]">
                    Ritmo
                  </span>
                  <input
                    type="text"
                    value={ex.intensity ?? ''}
                    onChange={(e) =>
                      updateExercise(ex.id, (curr) =>
                        curr.kind !== 'strength'
                          ? { ...curr, intensity: e.target.value || undefined }
                          : curr,
                      )
                    }
                    placeholder="Leve"
                    className="w-full min-w-0 rounded-xl border border-[#EAEAEA] px-2.5 py-1.5 text-sm font-bold"
                  />
                </label>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Adicionar item */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => addExercise('strength')}
          className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#EAEAEA] bg-white px-3 py-1.5 text-xs font-bold text-[#111111] hover:border-[#111111]"
        >
          <Plus className="h-3.5 w-3.5" />
          exercício
        </button>
        <button
          type="button"
          onClick={() => addExercise('cardio')}
          className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#EAEAEA] bg-white px-3 py-1.5 text-xs font-bold text-[#111111] hover:border-[#111111]"
        >
          <Plus className="h-3.5 w-3.5" />
          cardio / bike
        </button>
        <button
          type="button"
          onClick={() => addExercise('mobility')}
          className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#EAEAEA] bg-white px-3 py-1.5 text-xs font-bold text-[#111111] hover:border-[#111111]"
        >
          <Plus className="h-3.5 w-3.5" />
          mobilidade
        </button>
      </div>

      <Button
        variant="outfit"
        size="lg"
        className="w-full"
        disabled={!canSave}
        onClick={handleSave}
      >
        <CheckCircle2 className="h-4 w-4" />
        Salvar treino
      </Button>
    </div>
  );
}
