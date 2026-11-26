import { asc, desc, eq } from 'drizzle-orm';
import type { CalorieGoalSource, GoalMaintenance, GoalProfile, NotificationPreferences, NutritionGoals, UserSettings } from '@/types/domain';
import { DEFAULT_GOALS, goalsForDate } from '@/services/nutrition/goals';
import { todayKey } from '@/utils/date';
import { newId } from '@/utils/id';
import { emitChange } from '../events';
import { parseJson, toJson } from '../mappers';
import * as s from '../schema';
import type { AppDatabase } from '../types';

export const LOCAL_USER_ID = 'local';

export const DEFAULT_NOTIFICATIONS: NotificationPreferences = {
  mealReminders: { enabled: false, times: { breakfast: '08:00', lunch: '13:00', dinner: '20:00' } },
  water: { enabled: false, everyMinutes: 120, from: '09:00', to: '20:00' },
  weight: { enabled: false, weekday: 1, time: '08:00' },
  dailySummary: { enabled: false, time: '21:30' },
};

export function createProfileRepository(db: AppDatabase) {
  const ensureUser = () => {
    const ts = Date.now();
    db.insert(s.users).values({ id: LOCAL_USER_ID, name: '', createdAt: ts, updatedAt: ts }).onConflictDoNothing().run();
    db.insert(s.userSettings).values({ userId: LOCAL_USER_ID, createdAt: ts, updatedAt: ts }).onConflictDoNothing().run();
  };

  return {
    ensureUser,

    getSettings(): UserSettings {
      ensureUser();
      const u = db.select().from(s.users).where(eq(s.users.id, LOCAL_USER_ID)).get()!;
      const st = db.select().from(s.userSettings).where(eq(s.userSettings.userId, LOCAL_USER_ID)).get()!;
      const notifications = parseJson<Partial<NotificationPreferences>>(st.notifications, {});
      return {
        name: u.name,
        avatarUri: u.avatarUri,
        language: st.language as UserSettings['language'],
        theme: st.theme as UserSettings['theme'],
        weightUnit: st.weightUnit as UserSettings['weightUnit'],
        energyUnit: st.energyUnit as UserSettings['energyUnit'],
        aiProvider: (st.aiProvider as UserSettings['aiProvider']) ?? null,
        aiModel: st.aiModel,
        ocrProvider: (st.ocrProvider as UserSettings['ocrProvider']) ?? null,
        saveFoodPhotos: st.saveFoodPhotos,
        notifications: { ...DEFAULT_NOTIFICATIONS, ...notifications },
        goalProfile: parseJson<GoalProfile>(st.goalProfile, {}),
        onboarded: st.onboarded,
      };
    },

    updateSettings(patch: Partial<UserSettings>): void {
      ensureUser();
      const ts = Date.now();
      const userPatch: Partial<typeof s.users.$inferInsert> = {};
      if (patch.name !== undefined) userPatch.name = patch.name.trim().slice(0, 60);
      if (patch.avatarUri !== undefined) userPatch.avatarUri = patch.avatarUri;
      if (Object.keys(userPatch).length) {
        db.update(s.users).set({ ...userPatch, updatedAt: ts }).where(eq(s.users.id, LOCAL_USER_ID)).run();
      }
      const set: Partial<typeof s.userSettings.$inferInsert> = {};
      if (patch.language !== undefined) set.language = patch.language;
      if (patch.theme !== undefined) set.theme = patch.theme;
      if (patch.weightUnit !== undefined) set.weightUnit = patch.weightUnit;
      if (patch.energyUnit !== undefined) set.energyUnit = patch.energyUnit;
      if (patch.aiProvider !== undefined) set.aiProvider = patch.aiProvider;
      if (patch.aiModel !== undefined) set.aiModel = patch.aiModel;
      if (patch.ocrProvider !== undefined) set.ocrProvider = patch.ocrProvider;
      if (patch.saveFoodPhotos !== undefined) set.saveFoodPhotos = patch.saveFoodPhotos;
      if (patch.notifications !== undefined) set.notifications = toJson(patch.notifications);
      if (patch.goalProfile !== undefined) set.goalProfile = toJson(patch.goalProfile);
      if (patch.onboarded !== undefined) set.onboarded = patch.onboarded;
      if (Object.keys(set).length) {
        db.update(s.userSettings).set({ ...set, updatedAt: ts }).where(eq(s.userSettings.userId, LOCAL_USER_ID)).run();
      }
      emitChange(['settings']);
    },

    goalHistory(): NutritionGoals[] {
      return db
        .select()
        .from(s.nutritionGoals)
        .where(eq(s.nutritionGoals.userId, LOCAL_USER_ID))
        .orderBy(asc(s.nutritionGoals.effectiveFrom))
        .all()
        .map((g) => ({
          calories: g.calories,
          protein: g.protein,
          carbs: g.carbs,
          fat: g.fat,
          fiber: g.fiber,
          waterMl: g.waterMl,
          effectiveFrom: g.effectiveFrom,
        }));
    },

    /** Where each calorie goal came from, oldest first, for the energy balance in Progressi. */
    maintenanceHistory(): GoalMaintenance[] {
      return db
        .select({
          effectiveFrom: s.nutritionGoals.effectiveFrom,
          calories: s.nutritionGoals.calories,
          calorieSource: s.nutritionGoals.calorieSource,
          maintenanceKcal: s.nutritionGoals.maintenanceKcal,
        })
        .from(s.nutritionGoals)
        .where(eq(s.nutritionGoals.userId, LOCAL_USER_ID))
        .orderBy(asc(s.nutritionGoals.effectiveFrom))
        .all()
        .map((g) => ({
          effectiveFrom: g.effectiveFrom,
          calories: g.calories,
          calorieSource: g.calorieSource === 'suggested' || g.calorieSource === 'manual' ? (g.calorieSource as CalorieGoalSource) : null,
          maintenanceKcal: g.maintenanceKcal,
        }));
    },

    /** Goals in force on a day; defaults until the user sets their own. */
    goalsFor(date: string = todayKey()): NutritionGoals {
      const g = goalsForDate(this.goalHistory(), date);
      return g ?? { ...DEFAULT_GOALS, effectiveFrom: '1970-01-01' };
    },

    hasCustomGoals(): boolean {
      return Boolean(db.select({ id: s.nutritionGoals.id }).from(s.nutritionGoals).limit(1).get());
    },

    /**
     * Saves goals starting from `effectiveFrom` (today by default); past days keep their goals.
     * `origin` records whether the calorie goal is the app's estimate (with the maintenance it
     * came from) or the user's own figure; typed goals are the default.
     */
    setGoals(
      goals: Omit<NutritionGoals, 'effectiveFrom'>,
      effectiveFrom: string = todayKey(),
      origin: { source: 'suggested'; maintenanceKcal: number } | { source: 'manual' } = { source: 'manual' },
    ): void {
      ensureUser();
      const ts = Date.now();
      const values = {
        calories: Math.round(goals.calories),
        protein: Math.round(goals.protein),
        carbs: Math.round(goals.carbs),
        fat: Math.round(goals.fat),
        fiber: Math.round(goals.fiber),
        waterMl: Math.round(goals.waterMl),
        calorieSource: origin.source,
        maintenanceKcal: origin.source === 'suggested' ? Math.round(origin.maintenanceKcal) : null,
        updatedAt: ts,
      };
      const isFirst = !this.hasCustomGoals();
      db.insert(s.nutritionGoals)
        .values({ id: newId(), userId: LOCAL_USER_ID, effectiveFrom: isFirst ? '1970-01-01' : effectiveFrom, ...values, createdAt: ts })
        .onConflictDoUpdate({ target: [s.nutritionGoals.userId, s.nutritionGoals.effectiveFrom], set: values })
        .run();
      emitChange(['goals']);
    },

    latestGoalChange(): string | null {
      return (
        db
          .select({ d: s.nutritionGoals.effectiveFrom })
          .from(s.nutritionGoals)
          .orderBy(desc(s.nutritionGoals.effectiveFrom))
          .limit(1)
          .get()?.d ?? null
      );
    },
  };
}

export type ProfileRepository = ReturnType<typeof createProfileRepository>;
