import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DEFAULT_AVATAR, DEFAULT_USER_NAME } from '@/data/defaults';
import { buildAvatarCssVariables } from '@/engine/contrast';
import { getTodayLocalDate } from '@/engine/date';
import { backupPayloadSchema, MVP_SCHEMA_VERSION } from '@/schemas/domain';
import { loadPersistedState, savePersistedState } from '@/storage/indexedDb';
import type { AvatarConfig, BackupPayload, Workout } from '@/types/domain';

interface AfitContextValue {
  hydrated: boolean;
  today: string;
  userName: string;
  avatar: AvatarConfig;
  workouts: Workout[];
  setUserName: (name: string) => void;
  updateAvatar: (patch: Partial<AvatarConfig>) => void;
  saveWorkout: (workout: Workout) => void;
  deleteWorkout: (workoutId: string) => void;
  clearAllWorkouts: () => void;
  exportJson: () => string;
  importJson: (raw: string) => { ok: true; count: number } | { ok: false; error: string };
}

const AfitContext = createContext<AfitContextValue | null>(null);

export function AfitProvider({ children }: { children: React.ReactNode }) {
  const today = useMemo(() => getTodayLocalDate(), []);
  const [hydrated, setHydrated] = useState(false);
  const [userName, setUserNameState] = useState(DEFAULT_USER_NAME);
  const [avatar, setAvatar] = useState<AvatarConfig>(DEFAULT_AVATAR);
  const [workouts, setWorkouts] = useState<Workout[]>([]);

  useEffect(() => {
    let active = true;
    loadPersistedState().then((saved) => {
      if (!active) return;
      if (saved) {
        setUserNameState(saved.userName);
        setAvatar(saved.avatar);
        // Preserva todos os treinos reais; remove apenas registros seed marcados como demo-*
        const realWorkouts = saved.isDemoData
          ? saved.workouts.filter((w) => !w.id.startsWith('demo-'))
          : saved.workouts;
        setWorkouts(realWorkouts);
      }
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Cores dinâmicas vindas exclusivamente de --color-outfit e --color-hair
  useEffect(() => {
    const vars = buildAvatarCssVariables(avatar.outfitColor, avatar.hairColor);
    const root = document.documentElement;
    for (const [k, v] of Object.entries(vars)) {
      root.style.setProperty(k, v);
    }
  }, [avatar.outfitColor, avatar.hairColor]);

  const persist = useCallback(
    (next: { userName: string; avatar: AvatarConfig; workouts: Workout[] }) => {
      void savePersistedState({
        schemaVersion: MVP_SCHEMA_VERSION,
        ...next,
        isDemoData: false,
      });
    },
    [],
  );

  useEffect(() => {
    if (!hydrated) return;
    persist({ userName, avatar, workouts });
  }, [hydrated, userName, avatar, workouts, persist]);

  const setUserName = useCallback((raw: string) => {
    const clean = raw.trim().slice(0, 40) || DEFAULT_USER_NAME;
    setUserNameState(clean);
  }, []);

  const updateAvatar = useCallback((patch: Partial<AvatarConfig>) => {
    setAvatar((prev) => ({ ...prev, ...patch }));
  }, []);

  const saveWorkout = useCallback((workout: Workout) => {
    setWorkouts((prev) => {
      const idx = prev.findIndex((w) => w.id === workout.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = workout;
        return next.sort((a, b) => b.date.localeCompare(a.date));
      }
      return [workout, ...prev].sort((a, b) => b.date.localeCompare(a.date));
    });
  }, []);

  const deleteWorkout = useCallback((workoutId: string) => {
    setWorkouts((prev) => prev.filter((w) => w.id !== workoutId));
  }, []);

  const clearAllWorkouts = useCallback(() => {
    setWorkouts([]);
    persist({ userName, avatar, workouts: [] });
  }, [userName, avatar, persist]);

  const exportJson = useCallback(() => {
    const payload: BackupPayload = {
      schemaVersion: MVP_SCHEMA_VERSION,
      exportedAt: getTodayLocalDate(),
      userName,
      avatar,
      workouts,
    };
    return JSON.stringify(payload, null, 2);
  }, [userName, avatar, workouts]);

  const importJson = useCallback(
    (raw: string): { ok: true; count: number } | { ok: false; error: string } => {
      try {
        const parsed = JSON.parse(raw);
        const result = backupPayloadSchema.safeParse(parsed);
        if (!result.success) {
          return { ok: false, error: 'Formato JSON incompatível com o afit.' };
        }
        setUserNameState(result.data.userName);
        setAvatar(result.data.avatar);
        setWorkouts(result.data.workouts);
        persist({
          userName: result.data.userName,
          avatar: result.data.avatar,
          workouts: result.data.workouts,
        });
        return { ok: true, count: result.data.workouts.length };
      } catch {
        return { ok: false, error: 'Não foi possível ler o arquivo JSON.' };
      }
    },
    [persist],
  );

  const value = useMemo<AfitContextValue>(
    () => ({
      hydrated,
      today,
      userName,
      avatar,
      workouts,
      setUserName,
      updateAvatar,
      saveWorkout,
      deleteWorkout,
      clearAllWorkouts,
      exportJson,
      importJson,
    }),
    [
      hydrated,
      today,
      userName,
      avatar,
      workouts,
      setUserName,
      updateAvatar,
      saveWorkout,
      deleteWorkout,
      clearAllWorkouts,
      exportJson,
      importJson,
    ],
  );

  return <AfitContext.Provider value={value}>{children}</AfitContext.Provider>;
}

export function useAfit(): AfitContextValue {
  const ctx = useContext(AfitContext);
  if (!ctx) throw new Error('useAfit deve ser usado dentro de AfitProvider');
  return ctx;
}
