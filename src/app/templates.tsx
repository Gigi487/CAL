import { Layers, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { repos } from '@/database/client';
import { useTemplates } from '@/hooks/useData';
import { useFormat } from '@/hooks/useFormat';
import { useT } from '@/i18n';
import { useAppStore } from '@/stores/app';
import { confirmPastDayEdit } from '@/stores/past-day';
import { toast, toastError } from '@/stores/toast';
import { useTheme } from '@/theme';
import { Button, ConfirmDialog, EmptyState, IconButton, ListRow, Screen, Sheet, TopBar } from '@/components/ui';
import { MealPicker, mealForNow } from '@/components/meals/MealParts';

export default function TemplatesScreen() {
  const { c } = useTheme();
  const { t } = useT();
  const { num, dayLabel } = useFormat();
  const templates = useTemplates();
  const date = useAppStore((s) => s.selectedDate);
  const [applying, setApplying] = useState<{ id: string; name: string } | null>(null);
  const [meal, setMeal] = useState(mealForNow());
  const [toDelete, setToDelete] = useState<{ id: string; name: string } | null>(null);

  return (
    <Screen header={<TopBar title={t('templates.title')} />}>
      {templates.length === 0 ? <EmptyState icon={Layers} title={t('templates.empty')} body={t('templates.emptyBody')} /> : null}
      {templates.map((tp) => (
        <ListRow
          key={tp.id}
          title={tp.name}
          subtitle={`${t('templates.items', { count: tp.itemCount })} · ${num(tp.energyKcal)} kcal · ${tp.itemNames.slice(0, 4).join(', ')}`}
          onPress={() => setApplying({ id: tp.id, name: tp.name })}
          trailing={<IconButton icon={Trash2} label={t('common.delete')} color={c.ink2} onPress={() => setToDelete({ id: tp.id, name: tp.name })} />}
        />
      ))}
      <Sheet visible={applying != null} onClose={() => setApplying(null)} title={applying?.name} subtitle={`${t('templates.apply')} ${dayLabel(date)}`}>
        <View style={styles.sheet}>
          <MealPicker value={meal} onChange={setMeal} inset={0} />
          <Button
            label={t('add.applyTemplate')}
            size="lg"
            onPress={() => {
              if (!applying) return;
              const target = applying;
              confirmPastDayEdit(date, () => {
                try {
                  const ids = repos.templates.apply(target.id, date, meal);
                  toast(t('add.addedTemplate', { name: target.name, meal: t(`meals.${meal}`) }), { label: t('common.undo'), onPress: () => ids.forEach((i) => repos.diary.deleteEntry(i)) });
                } catch (e) {
                  toastError(e);
                }
                setApplying(null);
              });
            }}
          />
        </View>
      </Sheet>
      <ConfirmDialog
        visible={toDelete != null}
        title={t('templates.deleteConfirm', { name: toDelete?.name ?? '' })}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        destructive
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) repos.templates.delete(toDelete.id);
          setToDelete(null);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({ sheet: { paddingHorizontal: 20, gap: 16 } });
