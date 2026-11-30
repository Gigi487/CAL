import * as Notifications from 'expo-notifications';
import { AppState } from 'react-native';
import { repos } from '@/database/client';
import { subscribe } from '@/database/events';
import { t } from '@/i18n';
import { useAppStore } from '@/stores/app';
import { addDays, todayKey } from '@/utils/date';
import { logError } from '@/utils/errors';
import { configureNotifications, hasLegacyReminders, MEAL_REMINDER_DAYS, rescheduleAll, syncMealReminders, type MealLogged, type NotificationCopy } from './notifications';

/**
 * Keeps the meal reminders in step with the diary. A reminder exists only for a meal
 * that is still empty, so it is re-planned when the app starts, when it comes back to
 * the foreground (which also rolls the window to the next days) and after any change
 * to the diary entries.
 */

/** Notification texts in the current language. */
export function notificationCopy(): NotificationCopy {
  return {
    meal: (m) => ({ title: t('notifications.content.mealTitle', { meal: t(`meals.${m}`) }), body: t('notifications.content.mealBody') }),
    water: { title: t('notifications.content.waterTitle'), body: t('notifications.content.waterBody') },
    weight: { title: t('notifications.content.weightTitle'), body: t('notifications.content.weightBody') },
    summary: { title: t('notifications.content.summaryTitle'), body: t('notifications.content.summaryBody') },
  };
}

/** The meals that already have an entry, read once for the whole reminder window. */
export function loggedMeals(): MealLogged {
  const today = todayKey();
  const logged = new Set(repos.diary.entriesInRange(today, addDays(today, MEAL_REMINDER_DAYS - 1)).map((e) => `${e.date}|${e.mealType}`));
  return (date, meal) => logged.has(`${date}|${meal}`);
}

/** Never asks for the permission: only the notification settings screen does. */
async function sync(): Promise<void> {
  const prefs = useAppStore.getState().settings?.notifications;
  if (!prefs) return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  await configureNotifications();
  // Daily meal repeats from an older version would fire even after the meal is logged.
  if (await hasLegacyReminders()) await rescheduleAll(prefs, notificationCopy(), loggedMeals());
  else await syncMealReminders(prefs, notificationCopy().meal, loggedMeals());
}

let running = false;
let pending = false;

/** Runs one sync at a time; a request that arrives meanwhile runs once more at the end. */
export function requestReminderSync(): void {
  if (running) {
    pending = true;
    return;
  }
  running = true;
  void (async () => {
    do {
      pending = false;
      try {
        await sync();
      } catch (e) {
        logError('reminders', e);
      }
    } while (pending);
    running = false;
  })();
}

let started = false;

/** Starts the sync for the lifetime of the app (called once, after settings are loaded). */
export function startReminderSync(): void {
  if (started) return;
  started = true;
  requestReminderSync();
  subscribe((tables) => {
    if (tables.has('entries')) requestReminderSync();
  });
  AppState.addEventListener('change', (state) => {
    if (state === 'active') requestReminderSync();
  });
}
