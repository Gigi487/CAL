import { useCallback } from 'react';
import { localeOf, useT } from '@/i18n';
import { earliestPastDay, usePastDayStore } from '@/stores/past-day';
import { fromDateKey, todayKey } from '@/utils/date';
import { ConfirmDialog } from '@/components/ui';

/** "martedì 24 novembre", with the year only when it is not the current one. */
function usePastDayLabel() {
  const { lang } = useT();
  return useCallback(
    (date: string) =>
      fromDateKey(date).toLocaleDateString(localeOf(lang), {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        ...(date.slice(0, 4) !== todayKey().slice(0, 4) ? { year: 'numeric' } : null),
      }),
    [lang],
  );
}

/**
 * The past-day warning for a dialog that already asks for confirmation (deleting a meal or a
 * weighing), so a change to history never needs two dialogs in a row. Null for today.
 */
export function usePastDayWarning(dates: string | null | readonly (string | null | undefined)[]): string | null {
  const { t } = useT();
  const label = usePastDayLabel();
  const past = earliestPastDay(dates == null || typeof dates === 'string' ? [dates] : dates);
  return past ? t('pastDay.body', { day: label(past) }) : null;
}

/** The one dialog that guards changes to a previous day; mounted once at the root. */
export function PastDayConfirmHost() {
  const { t } = useT();
  const label = usePastDayLabel();
  const request = usePastDayStore((s) => s.request);
  const settle = usePastDayStore((s) => s.settle);
  return (
    <ConfirmDialog
      visible={!!request}
      title={t('pastDay.title')}
      body={request ? t('pastDay.body', { day: label(request.date) }) : undefined}
      confirmLabel={t('pastDay.confirm')}
      cancelLabel={t('common.cancel')}
      onConfirm={() => settle(true)}
      onCancel={() => settle(false)}
    />
  );
}
