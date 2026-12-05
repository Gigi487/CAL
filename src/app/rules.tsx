import { BookCheck, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { repos } from '@/database/client';
import type { FoodRule, FoodRuleGroup } from '@/database/repositories';
import { useDbQuery } from '@/hooks/useDbQuery';
import { useFormat } from '@/hooks/useFormat';
import { useT } from '@/i18n';
import { toast, toastError } from '@/stores/toast';
import { useTheme } from '@/theme';
import { Button, ConfirmDialog, EmptyState, IconButton, ListRow, Screen, TopBar, Txt } from '@/components/ui';

/**
 * Profilo › Cosa ha imparato Cal: the rules learned from corrections in "Scrivi cosa hai
 * mangiato", grouped by food. Each can be deleted (with Annulla), per food or all at once.
 */
export default function RulesScreen() {
  const { c } = useTheme();
  const { t } = useT();
  const { num } = useFormat();
  const groups = useDbQuery(() => repos.rules.listByFood(), [], ['rules', 'foods']);
  const [confirmAll, setConfirmAll] = useState(false);
  const count = groups.reduce((a, g) => a + g.rules.length, 0);

  const quantity = (rule: FoodRule, group: FoodRuleGroup) => (rule.quantity == null ? undefined : `${num(rule.quantity, rule.quantity < 10 ? 1 : 0)} ${group.basis === '100ml' ? 'ml' : 'g'}`);

  const describe = (rule: FoodRule): { title: string; subtitle: string } => {
    switch (rule.kind) {
      case 'alias':
        return { title: `«${rule.written ?? rule.word}»`, subtitle: t('rules.alias') };
      case 'portion':
        return { title: t('rules.portion'), subtitle: t('rules.portionHelp') };
      case 'vague':
        return { title: `«${rule.written ?? rule.word}»`, subtitle: t('rules.vague') };
      case 'unit':
        return { title: t('rules.unitTitle', { unit: rule.word }), subtitle: rule.written && rule.written !== rule.word ? t('rules.unitWritten', { written: rule.written }) : t('rules.unit') };
    }
  };

  const remove = (rule: FoodRule) => {
    try {
      repos.rules.delete(rule.id);
      toast(t('rules.deleted'), { label: t('common.undo'), onPress: () => repos.rules.restore(rule) });
    } catch (e) {
      toastError(e);
    }
  };

  const removeFood = (group: FoodRuleGroup) => {
    try {
      repos.rules.deleteForFood(group.foodId);
      toast(t('rules.deletedFood', { name: group.name }), { label: t('common.undo'), onPress: () => group.rules.forEach((r) => repos.rules.restore(r)) });
    } catch (e) {
      toastError(e);
    }
  };

  return (
    <Screen header={<TopBar title={t('rules.title')} subtitle={count > 0 ? (count === 1 ? t('rules.one') : t('rules.count', { count })) : undefined} />}>
      <Txt variant="bodySmall" tone="ink2" style={styles.intro}>
        {t('rules.intro')}
      </Txt>
      {groups.length === 0 ? <EmptyState icon={BookCheck} title={t('rules.empty')} body={t('rules.emptyBody')} /> : null}
      {groups.map((g) => (
        <View key={g.foodId} style={styles.group}>
          <View style={styles.groupHeader}>
            <Txt variant="label" color={c.semolaText} style={styles.groupName} numberOfLines={2} accessibilityRole="header">
              {g.brand ? `${g.name} · ${g.brand}` : g.name}
            </Txt>
            {g.rules.length > 1 ? (
              <IconButton icon={Trash2} label={t('rules.deleteFood', { name: g.name })} color={c.ink3} size={40} onPress={() => removeFood(g)} />
            ) : null}
          </View>
          {g.rules.map((r) => {
            const d = describe(r);
            return (
              <ListRow
                key={r.id}
                title={d.title}
                subtitle={d.subtitle}
                value={quantity(r, g)}
                trailing={<IconButton icon={Trash2} label={`${t('rules.deleteRule')}: ${d.title}`} color={c.ink2} onPress={() => remove(r)} />}
              />
            );
          })}
        </View>
      ))}
      {groups.length > 0 ? (
        <View style={styles.footer}>
          <Button label={t('rules.deleteAll')} variant="dangerText" onPress={() => setConfirmAll(true)} />
        </View>
      ) : null}
      <ConfirmDialog
        visible={confirmAll}
        title={t('rules.deleteAll')}
        body={t('rules.deleteAllBody')}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        destructive
        onCancel={() => setConfirmAll(false)}
        onConfirm={() => {
          setConfirmAll(false);
          try {
            repos.rules.deleteAll();
            toast(t('rules.allDeleted'));
          } catch (e) {
            toastError(e);
          }
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { paddingHorizontal: 20, marginBottom: 8 },
  group: { marginTop: 12 },
  groupHeader: { flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 8, minHeight: 40 },
  groupName: { flex: 1 },
  footer: { paddingHorizontal: 8, marginTop: 16, alignItems: 'flex-start' },
});
