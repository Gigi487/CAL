import { router } from 'expo-router';
import { ArrowRightLeft, Copy, PenLine, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { repos } from '@/database/client';
import { useT } from '@/i18n';
import { confirmPastDayEdit } from '@/stores/past-day';
import { toast, toastError } from '@/stores/toast';
import type { MealEntry } from '@/types/domain';
import { ListRow, Sheet, Txt } from '@/components/ui';
import { MealPicker } from './MealParts';

/** Deletes an entry with an Undo snackbar that restores the exact snapshot. */
export function deleteEntryWithUndo(entry: MealEntry, label: string, undoLabel: string) {
  try {
    repos.diary.deleteEntry(entry.id);
    toast(label, { label: undoLabel, onPress: () => repos.diary.restoreEntry(entry) });
  } catch (e) {
    toastError(e);
  }
}

/** Long-press menu of a diary entry: edit, move to another meal, duplicate, delete. */
export function EntryActionsSheet({ entry, onClose }: { entry: MealEntry | null; onClose: () => void }) {
  const { t } = useT();
  const [moving, setMoving] = useState(false);
  if (!entry) return <Sheet visible={false} onClose={onClose}>{null}</Sheet>;
  const close = () => {
    setMoving(false);
    onClose();
  };
  return (
    <Sheet visible onClose={close} title={entry.name} subtitle={t(`meals.${entry.mealType}`)}>
      <ListRow icon={PenLine} title={t('common.edit')} onPress={() => { close(); router.push({ pathname: '/entry/[id]', params: { id: entry.id } }); }} />
      <ListRow
        icon={Copy}
        title={t('common.duplicate')}
        onPress={() => {
          close();
          confirmPastDayEdit(entry.date, () => {
            try {
              repos.diary.duplicateEntry(entry.id);
              toast(t('entry.duplicated', { meal: t(`meals.${entry.mealType}`) }));
            } catch (e) {
              toastError(e);
            }
          });
        }}
      />
      <ListRow icon={ArrowRightLeft} title={t('entry.moveTo')} subtitle={moving ? null : t(`meals.${entry.mealType}`)} onPress={() => setMoving((m) => !m)} chevron />
      {moving ? (
        <View style={styles.move}>
          <MealPicker
            value={entry.mealType}
            onChange={(m) => {
              close();
              confirmPastDayEdit(entry.date, () => {
                try {
                  repos.diary.moveEntry(entry.id, entry.date, m);
                  toast(t('entry.moved', { meal: t(`meals.${m}`) }));
                } catch (e) {
                  toastError(e);
                }
              });
            }}
          />
        </View>
      ) : null}
      <ListRow
        icon={Trash2}
        title={t('common.delete')}
        danger
        onPress={() => {
          close();
          confirmPastDayEdit(entry.date, () => deleteEntryWithUndo(entry, t('diary.entryDeleted', { name: entry.name }), t('common.undo')));
        }}
      />
      <Txt variant="caption" tone="ink3" style={styles.note}>
        {t('entry.snapshotNote')}
      </Txt>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  move: { paddingBottom: 8 },
  note: { paddingHorizontal: 20, paddingTop: 8 },
});
