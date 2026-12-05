import { useCallback } from 'react';
import { useT } from '@/i18n';
import { useFormat } from '@/hooks/useFormat';
import { italianArticle } from '@/utils/number';

type Namespace = 'insights' | 'mealInsights' | 'periodInsights';

/**
 * Insight → sentence. Numbers follow the user's locale ("2,3 g"), meal keys become
 * meal names and an average energy follows the chosen unit (kcal or kJ). `ilPercent` is
 * the percentage with its Italian article, for the Italian sentences.
 */
export function useInsightText(namespace: Namespace) {
  const { t } = useT();
  const { num, energy } = useFormat();
  return useCallback(
    (insight: { kind: string; params: Record<string, string | number> }) => {
      const params: Record<string, string | number> = {};
      for (const [key, v] of Object.entries(insight.params)) {
        if (key === 'meal' && typeof v === 'string') params[key] = t(`meals.${v}`);
        else if (key === 'kcal' && typeof v === 'number' && namespace === 'periodInsights') {
          const e = energy(v);
          params[key] = `${e.value} ${e.unit}`;
        } else if (typeof v === 'number') params[key] = num(v, Number.isInteger(v) ? 0 : 1);
        else params[key] = v;
      }
      const percent = insight.params.percent;
      if (typeof percent === 'number') params.ilPercent = `${italianArticle(percent)}${params.percent}%`;
      return t(`${namespace}.${insight.kind}`, params);
    },
    [t, num, energy, namespace],
  );
}
