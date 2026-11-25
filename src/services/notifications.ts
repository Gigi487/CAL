import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import type { MealType, NotificationPreferences } from '@/types/domain';
import { minutesOfDay } from '@/utils/date';

/**
 * Local notifications only. Everything is opt-in and rescheduled from scratch when
 * preferences change, so there are never duplicates. Water reminders are capped so
 * the app never becomes noisy.
 */

export const MAX_WATER_REMINDERS = 6;
const CHANNEL = 'reminders';

type Copy = {
  meal: (meal: MealType) => { title: string; body: string };
  water: { title: string; body: string };
  weight: { title: string; body: string };
  summary: { title: string; body: string };
};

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

export async function rescheduleAll(prefs: NotificationPreferences, copy: Copy): Promise<number> {
  await configureNotifications();
  await Notifications.cancelAllScheduledNotificationsAsync();
  const anyEnabled = prefs.mealReminders.enabled || prefs.water.enabled || prefs.weight.enabled || prefs.dailySummary.enabled;
  if (!anyEnabled) return 0;
  if (!(await ensurePermission())) return -1;

  let count = 0;
  const daily = async (content: { title: string; body: string }, time: { hour: number; minute: number }) => {
    await Notifications.scheduleNotificationAsync({
      content: { title: content.title, body: content.body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: time.hour, minute: time.minute, channelId: CHANNEL },
    });
    count++;
  };

  if (prefs.mealReminders.enabled) {
    for (const [meal, time] of Object.entries(prefs.mealReminders.times) as [MealType, string | undefined][]) {
      if (time) await daily(copy.meal(meal), hm(time));
    }
  }
  if (prefs.water.enabled) {
    for (const t of waterTimes(prefs.water)) await daily(copy.water, t);
  }
  if (prefs.weight.enabled) {
    await Notifications.scheduleNotificationAsync({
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
  if (prefs.dailySummary.enabled) await daily(copy.summary, hm(prefs.dailySummary.time));
  return count;
}
