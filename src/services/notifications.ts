import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import type { MealType, NotificationPreferences } from '@/types/domain';
import { addDays, fromDateKey, isValidTimeKey, minutesOfDay, toDateKey } from '@/utils/date';

/**
 * Local notifications only. Everything is opt-in and rescheduled from scratch when
 * preferences change, so there are never duplicates. Water reminders are capped so
 * the app never becomes noisy.
 *
 * Meal reminders are dated, one per meal and day for the next MEAL_REMINDER_DAYS days,
 * instead of a daily repeat: a reminder is for a meal that was forgotten, so the one for
 * a meal that already has an entry is cancelled, and syncMealReminders() keeps the
 * window rolling each time the app opens or the diary changes.
 */

export const MAX_WATER_REMINDERS = 6;
export const MEAL_REMINDER_DAYS = 30;
const CHANNEL = 'reminders';

const MEAL_PREFIX = 'meal:';
/** Identifiers this version schedules; anything else was scheduled by an older version. */
const OWN_PREFIXES = [MEAL_PREFIX, 'water:', 'weight', 'summary'];

export type NotificationCopy = {
  meal: (meal: MealType) => { title: string; body: string };
  water: { title: string; body: string };
  weight: { title: string; body: string };
  summary: { title: string; body: string };
};

/** Whether the diary already holds an entry for that meal on that day. */
export type MealLogged = (date: string, meal: MealType) => boolean;

let configured = false;

export async function configureNotifications(): Promise<void> {
  if (configured) return;
  configured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Promemoria',
      importance: AndroidImportance.DEFAULT,
      lightColor: '#E9B949',
    });
  }
}

export async function ensurePermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

const hm = (time: string) => {
  const m = minutesOfDay(time);
  return { hour: Math.floor(m / 60) % 24, minute: m % 60 };
};

/** Evenly spaced water reminder times between `from` and `to`, at most MAX_WATER_REMINDERS. */
export function waterTimes(prefs: NotificationPreferences['water']): { hour: number; minute: number }[] {
  const start = minutesOfDay(prefs.from);
  const end = minutesOfDay(prefs.to);
  if (end <= start) return [];
  const step = Math.max(60, prefs.everyMinutes);
  const out: { hour: number; minute: number }[] = [];
  for (let t = start; t <= end && out.length < MAX_WATER_REMINDERS; t += step) {
    out.push({ hour: Math.floor(t / 60), minute: t % 60 });
  }
  return out;
}

export interface PlannedMealReminder {
  /** Day, meal and time: a changed time is a different reminder. */
  id: string;
  date: string;
  meal: MealType;
  at: Date;
}

/** Meals that have a valid reminder time. */
const mealTimes = (prefs: NotificationPreferences['mealReminders']) =>
  (Object.entries(prefs.times) as [MealType, string | undefined][]).filter((e): e is [MealType, string] => !!e[1] && isValidTimeKey(e[1]));

/**
 * The meal reminders that should be scheduled: one per meal with a time, for each of the
 * next MEAL_REMINDER_DAYS days, skipping times already past and meals already logged.
 */
export function planMealReminders(prefs: NotificationPreferences['mealReminders'], isLogged: MealLogged, now: Date = new Date()): PlannedMealReminder[] {
  if (!prefs.enabled) return [];
  const times = mealTimes(prefs);
  const today = toDateKey(now);
  const out: PlannedMealReminder[] = [];
  for (let i = 0; i < MEAL_REMINDER_DAYS; i++) {
    const date = addDays(today, i);
    const day = fromDateKey(date);
    for (const [meal, time] of times) {
      const { hour, minute } = hm(time);
      const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute, 0, 0);
      if (at.getTime() <= now.getTime() || isLogged(date, meal)) continue;
      out.push({ id: `${MEAL_PREFIX}${date}:${meal}:${time.replace(':', '')}`, date, meal, at });
    }
  }
  return out;
}

/** True when a reminder scheduled by an older version (a daily meal repeat) is still pending. */
export async function hasLegacyReminders(): Promise<boolean> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  return scheduled.some((r) => !OWN_PREFIXES.some((p) => r.identifier.startsWith(p)));
}

/**
 * Brings the scheduled meal reminders in line with the plan: cancels those whose meal has
 * since been logged (or that are no longer wanted) and adds the days that entered the window.
 */
export async function syncMealReminders(prefs: NotificationPreferences, copy: NotificationCopy['meal'], isLogged: MealLogged): Promise<void> {
  const planned = planMealReminders(prefs.mealReminders, isLogged);
  const wanted = new Set(planned.map((p) => p.id));
  const kept = new Set<string>();
  for (const req of await Notifications.getAllScheduledNotificationsAsync()) {
    if (!req.identifier.startsWith(MEAL_PREFIX)) continue;
    if (wanted.has(req.identifier)) kept.add(req.identifier);
    else await Notifications.cancelScheduledNotificationAsync(req.identifier);
  }
  for (const p of planned) {
    if (kept.has(p.id)) continue;
    await Notifications.scheduleNotificationAsync({
      identifier: p.id,
      content: copy(p.meal),
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: p.at, channelId: CHANNEL },
    });
  }
}

/**
 * Cancels everything and schedules the reminders the preferences ask for. Returns how many
 * reminders are set up (a meal counts once, however many days ahead it is scheduled), or
 * -1 when the permission is denied.
 */
export async function rescheduleAll(prefs: NotificationPreferences, copy: NotificationCopy, isLogged: MealLogged): Promise<number> {
  await configureNotifications();
  await Notifications.cancelAllScheduledNotificationsAsync();
  const anyEnabled = prefs.mealReminders.enabled || prefs.water.enabled || prefs.weight.enabled || prefs.dailySummary.enabled;
  if (!anyEnabled) return 0;
  if (!(await ensurePermission())) return -1;

  let count = 0;
  const daily = async (identifier: string, content: { title: string; body: string }, time: { hour: number; minute: number }) => {
    await Notifications.scheduleNotificationAsync({
      identifier,
      content: { title: content.title, body: content.body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: time.hour, minute: time.minute, channelId: CHANNEL },
    });
    count++;
  };

  if (prefs.mealReminders.enabled) {
    await syncMealReminders(prefs, copy.meal, isLogged);
    count += mealTimes(prefs.mealReminders).length;
  }
  if (prefs.water.enabled) {
    const times = waterTimes(prefs.water);
    for (let i = 0; i < times.length; i++) await daily(`water:${i}`, copy.water, times[i]);
  }
  if (prefs.weight.enabled) {
    await Notifications.scheduleNotificationAsync({
      identifier: 'weight',
      content: copy.weight,
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        // expo weekday: 1 = Sunday ... 7 = Saturday; prefs use 1 = Monday.
        weekday: (prefs.weight.weekday % 7) + 1,
        ...hm(prefs.weight.time),
        channelId: CHANNEL,
      },
    });
    count++;
  }
  if (prefs.dailySummary.enabled) await daily('summary', copy.summary, hm(prefs.dailySummary.time));
  return count;
}
