'use client';

import { create } from 'zustand';

export type AurelTheme = 'espresso' | 'sandstone';

export interface MacroTargets {
  calories: { current: number; total: number };
  protein: { current: number; total: number };
  carb: { current: number; total: number };
  fat: { current: number; total: number };
}

export interface LoggedMealEntry {
  id: string;
  name: string;
  meal_type: 'Breakfast' | 'Lunch' | 'Dinner' | 'Refreshment';
  time: string;
  image_url: string;
  calories: number;
  protein: number;
  carb: number;
  fat: number;
}

export interface MemberDossierState {
  name: string;
  initials: string;
  gender: 'Male' | 'Female';
  age: number;
  goal: string;
  frequency: string;
  height: number;
  weight: number;
  bodyFat: number;
  bmr: number;
  tdee: number;
  activityLevel: string;
  restingHeartRate: number;
  injuries: string;
  dietaryRestrictions: string;
  weightUnit: 'kg' | 'lbs';
  notifications: boolean;
  language: string;
  timezone: string;
}

export interface IntakeCompletionPayload {
  memberName: string;
  timezone: string;
  gender: 'Male' | 'Female';
  age: number;
  height_cm: number;
  weight_kg: number;
  primary_goal: 'bulk' | 'cut' | 'recomp' | 'strength';
  workout_days_per_week: number;
  calculatedBmr: number;
  calculatedTdee: number;
}

interface AurelUIStore {
  // Theme & Global Modals (Client UI state)
  theme: AurelTheme;
  setTheme: (theme: AurelTheme) => void;
  showConciergeModal: boolean;
  conciergeInitialMode: 'meal' | 'body';
  openConciergeModal: (mode?: 'meal' | 'body') => void;
  closeConciergeModal: () => void;
  showOnboardingModal: boolean;
  setShowOnboardingModal: (open: boolean) => void;
  resetUI: () => void;

  // Preserved Existing Client State across App Router routes (Phase 1 -> Phase 2 Supabase migration)
  member: MemberDossierState;
  updateMember: (partial: Partial<MemberDossierState>) => void;
  completedSetsMap: Record<string, number>;
  toggleSet: (exerciseId: string, setIndex: number) => void;
  macro: MacroTargets;
  loggedMeals: LoggedMealEntry[];
  logMeal: (meal: {
    name: string;
    calories: number;
    protein: number;
    carb: number;
    fat: number;
    meal_type?: LoggedMealEntry['meal_type'];
    image_url?: string;
  }) => void;
  applyOnboarding: (data: IntakeCompletionPayload) => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AU';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const goalLabels: Record<IntakeCompletionPayload['primary_goal'], string> = {
  bulk: 'Lean Hypertrophy',
  cut: 'Definition & Fat Loss',
  recomp: 'Body Recomposition',
  strength: 'Strength & Performance',
};

export const useAurelStore = create<AurelUIStore>((set) => ({
  theme: 'espresso',
  setTheme: (theme) => set({ theme }),

  showConciergeModal: false,
  conciergeInitialMode: 'meal',
  openConciergeModal: (mode = 'meal') =>
    set({ showConciergeModal: true, conciergeInitialMode: mode }),
  closeConciergeModal: () => set({ showConciergeModal: false }),

  showOnboardingModal: false,
  setShowOnboardingModal: (open) => set({ showOnboardingModal: open }),

  resetUI: () =>
    set({
      showConciergeModal: false,
      conciergeInitialMode: 'meal',
      showOnboardingModal: false,
    }),

  member: {
    name: 'Vu Minh',
    initials: 'VM',
    gender: 'Male',
    age: 24,
    goal: 'Lean Hypertrophy',
    frequency: '4 sessions / week',
    height: 172,
    weight: 68.5,
    bodyFat: 14.5,
    bmr: 1650,
    tdee: 2450,
    activityLevel: 'Moderate (1.55 · 3–5 sessions/week)',
    restingHeartRate: 64,
    injuries: 'Mild knee sensitivity on heavy squats; avoid deep knee flexion past 90°',
    dietaryRestrictions: 'Shellfish allergy; low-lactose preference',
    weightUnit: 'kg',
    notifications: true,
    language: 'English',
    timezone: 'Asia/Ho_Chi_Minh',
  },

  updateMember: (partial) =>
    set((state) => {
      const nextName = partial.name ?? state.member.name;
      return {
        member: {
          ...state.member,
          ...partial,
          initials: getInitials(nextName),
        },
      };
    }),

  completedSetsMap: {
    'ex-1': 4,
    'ex-2': 2,
    'ex-3': 0,
    'ex-4': 0,
  },

  toggleSet: (exerciseId, setIndex) =>
    set((state) => {
      const current = state.completedSetsMap[exerciseId] || 0;
      const nextCount = setIndex === current ? Math.max(0, current - 1) : setIndex;
      return {
        completedSetsMap: {
          ...state.completedSetsMap,
          [exerciseId]: nextCount,
        },
      };
    }),

  macro: {
    calories: { current: 1850, total: 2400 },
    protein: { current: 142, total: 175 },
    carb: { current: 205, total: 260 },
    fat: { current: 51, total: 65 },
  },

  loggedMeals: [
    {
      id: 'm-1',
      name: 'Poached Eggs, Sourdough & Avocado',
      meal_type: 'Breakfast',
      time: '07:45',
      image_url:
        'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=600&q=80',
      calories: 420,
      protein: 26,
      carb: 38,
      fat: 16,
    },
    {
      id: 'm-2',
      name: 'Herb-Grilled Chicken Breast, Brown Rice & Broccoli',
      meal_type: 'Lunch',
      time: '12:30',
      image_url:
        'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=600&q=80',
      calories: 580,
      protein: 48,
      carb: 62,
      fat: 12,
    },
    {
      id: 'm-3',
      name: 'Greek Yogurt with Chia Seeds & Sliced Banana',
      meal_type: 'Refreshment',
      time: '16:15',
      image_url:
        'https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=600&q=80',
      calories: 250,
      protein: 20,
      carb: 32,
      fat: 5,
    },
    {
      id: 'm-4',
      name: 'Lean Beef Pho (Clear Broth)',
      meal_type: 'Dinner',
      time: '19:30',
      image_url:
        'https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=600&q=80',
      calories: 600,
      protein: 48,
      carb: 73,
      fat: 18,
    },
  ],

  logMeal: (meal) =>
    set((state) => {
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      const newEntry: LoggedMealEntry = {
        id: `m-${Date.now()}`,
        name: meal.name,
        meal_type: meal.meal_type || 'Refreshment',
        time: timeStr,
        image_url:
          meal.image_url ||
          'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=600&q=80',
        calories: meal.calories,
        protein: meal.protein,
        carb: meal.carb,
        fat: meal.fat,
      };
      return {
        loggedMeals: [newEntry, ...state.loggedMeals],
        macro: {
          calories: {
            ...state.macro.calories,
            current: state.macro.calories.current + meal.calories,
          },
          protein: {
            ...state.macro.protein,
            current: state.macro.protein.current + meal.protein,
          },
          carb: {
            ...state.macro.carb,
            current: state.macro.carb.current + meal.carb,
          },
          fat: {
            ...state.macro.fat,
            current: state.macro.fat.current + meal.fat,
          },
        },
      };
    }),

  applyOnboarding: (data) =>
    set((state) => {
      const tdee = data.calculatedTdee || 2400;
      const weight = data.weight_kg || 68;
      let calTarget = tdee;
      let proTarget = Math.round(weight * 2.2);
      let fatTarget = Math.round((tdee * 0.25) / 9);

      if (data.primary_goal === 'bulk') {
        calTarget = tdee + 350;
        proTarget = Math.round(weight * 2.2);
        fatTarget = Math.round((calTarget * 0.25) / 9);
      } else if (data.primary_goal === 'cut') {
        calTarget = Math.max(1500, tdee - 400);
        proTarget = Math.round(weight * 2.3);
        fatTarget = Math.round((calTarget * 0.22) / 9);
      } else if (data.primary_goal === 'recomp') {
        calTarget = tdee;
        proTarget = Math.round(weight * 2.2);
        fatTarget = Math.round((calTarget * 0.25) / 9);
      } else if (data.primary_goal === 'strength') {
        calTarget = tdee + 150;
        proTarget = Math.round(weight * 2.0);
        fatTarget = Math.round((calTarget * 0.25) / 9);
      }

      const carbTarget = Math.max(
        50,
        Math.round((calTarget - proTarget * 4 - fatTarget * 9) / 4)
      );

      const nextName = data.memberName.trim() || state.member.name;

      return {
        showOnboardingModal: false,
        member: {
          ...state.member,
          name: nextName,
          initials: getInitials(nextName),
          timezone: data.timezone || state.member.timezone,
          gender: data.gender,
          age: data.age,
          height: data.height_cm,
          weight: data.weight_kg,
          bmr: data.calculatedBmr,
          tdee: data.calculatedTdee,
          goal: goalLabels[data.primary_goal],
          frequency: `${data.workout_days_per_week} sessions / week`,
        },
        macro: {
          calories: { current: state.macro.calories.current, total: calTarget },
          protein: { current: state.macro.protein.current, total: proTarget },
          carb: { current: state.macro.carb.current, total: carbTarget },
          fat: { current: state.macro.fat.current, total: fatTarget },
        },
      };
    }),
}));
