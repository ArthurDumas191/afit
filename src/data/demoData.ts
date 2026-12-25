import { addDaysLocal, getTodayLocalDate } from '@/engine/date';
import type { AvatarConfig, Workout } from '@/types/domain';

export const DEFAULT_USER_NAME = 'Alex';

export const DEFAULT_AVATAR: AvatarConfig = {
  hairStyle: 'short',
  hairColor: '#18181B',
  topStyle: 'hoodie',
  bottomStyle: 'shorts',
  shoeStyle: 'runner',
  outfitColor: '#2563EB',
  skinTone: '#E0B699',
};

export const EXAMPLE_AUDIO_PHRASES: readonly {
  id: string;
  label: string;
  text: string;
}[] = [
  {
    id: 'ex-costas',
    label: 'Full Body Costas',
    text: 'Hoje fiz full body costas, puxada frontal 3 de 10 com 65 kg e barra fixa 8, 7 e 6',
  },
  {
    id: 'ex-peito-bike',
    label: 'Full Body Peito + bike',
    text: 'Hoje fiz full body peito, supino 80 kg, 10, 9 e 8, e 20 min de bike leve',
  },
  {
    id: 'ex-barra-soma',
    label: 'Supino (barra + anilhas)',
    text: 'Fiz um supino com 80 kg, significa 20 da barra mais 30 de cada lado, 3x10',
  },
] as const;

/**
 * 7 treinos realistas em português demonstrando:
 * - subida de carga (verde): Supino reto 75 -> 80 kg (+5 kg), Puxada frontal 60 -> 65 kg (+5 kg)
 * - queda de carga (âmbar): Remada curvada 65 -> 60 kg (-5 kg)
 * - igual (sem badge): Agachamento 95 -> 95 kg
 * - peso corporal (sem badge, exibe reps anteriores): Barra fixa 7, 7, 6 -> 8, 7, 6
 * - cruzamento de exercício entre títulos livres ("Full Body Costas" vs "Full Body Peito")
 * - bike, corrida e mobilidade
 */
export function buildDemoWorkouts(today: string = getTodayLocalDate()): Workout[] {
  return [
    {
      id: 'demo-w1',
      date: addDaysLocal(today, -14),
      title: 'Full Body Costas',
      category: 'forca',
      exercises: [
        {
          id: 'demo-w1-e1',
          kind: 'strength',
          name: 'Puxada frontal',
          isBodyweight: false,
          weightKg: 60,
          reps: [10, 10, 9],
        },
        {
          id: 'demo-w1-e2',
          kind: 'strength',
          name: 'Remada curvada',
          isBodyweight: false,
          weightKg: 65,
          reps: [8, 8, 8],
        },
        {
          id: 'demo-w1-e3',
          kind: 'strength',
          name: 'Barra fixa',
          isBodyweight: true,
          weightKg: 0,
          reps: [7, 7, 6],
        },
      ],
    },
    {
      id: 'demo-w2',
      date: addDaysLocal(today, -11),
      title: 'Corrida',
      category: 'cardio',
      exercises: [
        {
          id: 'demo-w2-e1',
          kind: 'cardio',
          name: 'Corrida',
          durationMin: 28,
          distanceKm: 5,
          intensity: 'Leve',
        },
      ],
    },
    {
      id: 'demo-w3',
      date: addDaysLocal(today, -9),
      title: 'Full Body Peito',
      category: 'forca',
      exercises: [
        {
          id: 'demo-w3-e1',
          kind: 'strength',
          name: 'Supino reto',
          isBodyweight: false,
          weightKg: 75,
          reps: [10, 10, 9],
        },
        {
          id: 'demo-w3-e2',
          kind: 'strength',
          name: 'Agachamento',
          isBodyweight: false,
          weightKg: 95,
          reps: [8, 8, 8],
        },
        {
          id: 'demo-w3-e3',
          kind: 'strength',
          name: 'Elevação lateral',
          isBodyweight: false,
          weightKg: 12,
          reps: [14, 14, 12],
        },
      ],
    },
    {
      id: 'demo-w4',
      date: addDaysLocal(today, -6),
      title: 'Bike',
      category: 'cardio',
      exercises: [
        {
          id: 'demo-w4-e1',
          kind: 'cardio',
          name: 'Bike indoor',
          durationMin: 25,
          distanceKm: 10.2,
          intensity: 'Leve',
        },
      ],
    },
    {
      id: 'demo-w5',
      date: addDaysLocal(today, -5),
      title: 'Mobilidade',
      category: 'mobilidade',
      exercises: [
        {
          id: 'demo-w5-e1',
          kind: 'mobility',
          name: 'Alongamento',
          durationMin: 15,
          intensity: 'Leve',
          notes: 'Quadril, posteriores e torácica',
        },
      ],
    },
    {
      id: 'demo-w6',
      date: addDaysLocal(today, -3),
      title: 'Full Body Costas',
      category: 'forca',
      exercises: [
        {
          id: 'demo-w6-e1',
          kind: 'strength',
          name: 'Puxada frontal',
          isBodyweight: false,
          weightKg: 65, // ▲ +5 kg
          reps: [10, 10, 10],
        },
        {
          id: 'demo-w6-e2',
          kind: 'strength',
          name: 'Remada curvada',
          isBodyweight: false,
          weightKg: 60, // ▼ -5 kg
          reps: [10, 9, 9],
        },
        {
          id: 'demo-w6-e3',
          kind: 'strength',
          name: 'Barra fixa',
          isBodyweight: true,
          weightKg: 0, // peso corporal -> sem badge
          reps: [8, 7, 6],
        },
      ],
    },
    {
      id: 'demo-w7',
      date: addDaysLocal(today, -1),
      title: 'Full Body Peito',
      category: 'misto',
      exercises: [
        {
          id: 'demo-w7-e1',
          kind: 'strength',
          name: 'Supino',
          isBodyweight: false,
          weightKg: 80, // ▲ +5 kg (casa com "Supino reto"!)
          reps: [10, 9, 8],
        },
        {
          id: 'demo-w7-e2',
          kind: 'strength',
          name: 'Agachamento',
          isBodyweight: false,
          weightKg: 95, // igual -> sem badge
          reps: [8, 8, 8],
        },
        {
          id: 'demo-w7-e3',
          kind: 'cardio',
          name: 'Bicicleta ergométrica',
          durationMin: 20,
          intensity: 'Leve',
        },
      ],
    },
  ];
}
