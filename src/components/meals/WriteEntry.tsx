import { router } from 'expo-router';
import { PencilLine } from 'lucide-react-native';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useT } from '@/i18n';
import { useTheme } from '@/theme';
import type { MealType } from '@/types/domain';
import { Tap, Txt } from '@/components/ui';

/**
 * Looks like a text field and opens "Scrivi cosa hai mangiato" with the keyboard up,
 * on the given day and meal. The sentence is read on the next screen, where every
 * keystroke updates the rows to confirm.
 */
export function WriteEntry({ date, meal, style }: { date?: string; meal?: MealType; style?: StyleProp<ViewStyle> }) {
  const { c, radius } = useTheme();
  const { t } = useT();
  return (
    <Tap
      onPress={() => router.push({ pathname: '/write', params: { ...(date ? { date } : {}), ...(meal ? { meal } : {}) } })}
      haptic="light"
      scale={0.98}
      accessibilityLabel={t('meal.write')}
      accessibilityHint={t('meal.writeHelp')}
      style={[styles.box, { borderColor: c.line, borderRadius: radius.md, backgroundColor: c.surface1 }, style]}
    >
      <PencilLine size={20} color={c.semolaText} strokeWidth={1.9} />
      <View style={styles.text}>
        <Txt variant="bodyStrong">{t('meal.write')}</Txt>
        <Txt variant="caption" tone="ink3" numberOfLines={1}>
          {t('meal.writeHelp')}
        </Txt>
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, minHeight: 60, paddingHorizontal: 16, paddingVertical: 10 },
  text: { flex: 1, gap: 2 },
});
