import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { repos } from '@/database/client';
import { useDbQuery } from '@/hooks/useDbQuery';
import { useFormat } from '@/hooks/useFormat';
import { useT } from '@/i18n';
import { shareExport, type ExportFormat } from '@/services/export';
import { deleteAllPhotos, photosStorageBytes } from '@/services/images';
import { useAppStore } from '@/stores/app';
import { toast, toastError } from '@/stores/toast';
import { addDays, todayKey } from '@/utils/date';
import { Button, ConfirmDialog, Field, ListRow, Notice, Screen, SectionTitle, Segmented, TopBar, Txt } from '@/components/ui';
import { CalendarSheet } from '@/components/meals/DayNavigator';

type Danger = 'range' | 'all' | 'photos' | 'weight' | 'rules' | null;

export default function DataScreen() {
  const { t } = useT();
  const { shortDate, num } = useFormat();
  const [format, setFormat] = useState<ExportFormat>('csv');
  const [start, setStart] = useState(addDays(todayKey(), -29));
  const [end, setEnd] = useState(todayKey());
  const [picking, setPicking] = useState<'start' | 'end' | null>(null);
  const [exporting, setExporting] = useState(false);
  const [danger, setDanger] = useState<Danger>(null);
  const [confirmText, setConfirmText] = useState('');
  const [photoBytes, setPhotoBytes] = useState(() => photosStorageBytes());
  const photoCount = repos.diary.photos(10000).length;
  const ruleCount = useDbQuery(() => repos.rules.count(), [], ['rules']);

  const doExport = async () => {
    setExporting(true);
    try {
      await shareExport(repos, { format, start, end });
      toast(t('data.exported'));
    } catch (e) {
      toastError(e);
    } finally {
      setExporting(false);
    }
  };

  const confirm = () => {
    try {
      if (danger === 'range') repos.diary.deleteHistory({ start, end });
      if (danger === 'all') repos.diary.deleteHistory();
      if (danger === 'photos') {
        deleteAllPhotos([useAppStore.getState().settings?.avatarUri]);
        repos.diary.clearPhotoReferences();
        setPhotoBytes(0);
      }
      if (danger === 'weight') repos.weight.deleteAll();
      if (danger === 'rules') repos.rules.deleteAll();
      toast(t('data.deleted'));
    } catch (e) {
      toastError(e);
    }
    setDanger(null);
    setConfirmText('');
  };

  const mb = photoBytes / (1024 * 1024);
  const size = `${num(mb, 1)} MB`;
  const needsWord = danger === 'all' || danger === 'range';

  return (
    <Screen header={<TopBar title={t('data.title')} />}>
      <View style={styles.gutter}>
        <Notice tone="info" text={t('data.privacy')} />
      </View>

      <SectionTitle title={t('data.export')} />
      <View style={styles.gutter}>
        <Txt variant="bodySmall" tone="ink2">
          {t('data.exportHelp')}
        </Txt>
        <Segmented
          style={styles.mt}
          value={format}
          onChange={setFormat}
          options={[
            { value: 'csv', label: 'CSV' },
            { value: 'json', label: 'JSON' },
          ]}
        />
      </View>
      <ListRow title={t('data.from')} value={shortDate(start)} chevron onPress={() => setPicking('start')} />
      <ListRow title={t('data.to')} value={shortDate(end)} chevron onPress={() => setPicking('end')} />
      <View style={styles.gutter}>
        <Button label={t('data.exportButton')} onPress={doExport} loading={exporting} size="lg" />
      </View>

      <SectionTitle title={t('data.deleteHistory')} />
      <Txt variant="bodySmall" tone="ink2" style={styles.gutter}>
        {t('data.deleteHistoryBody')}
      </Txt>
      <ListRow title={t('data.deleteHistoryRange')} subtitle={`${shortDate(start)} – ${shortDate(end)}`} danger onPress={() => setDanger('range')} />
      <ListRow title={t('data.deleteHistoryAll')} danger onPress={() => setDanger('all')} />
      <ListRow title={t('data.deleteWeight')} danger onPress={() => setDanger('weight')} />
      <ListRow title={t('data.deleteRules')} subtitle={t('data.rulesCount', { count: ruleCount })} danger onPress={() => setDanger('rules')} />
      <ListRow title={t('data.deleteImages')} subtitle={t('data.storage', { value: size })} danger onPress={() => setDanger('photos')} />

      <CalendarSheet
        visible={picking != null}
        date={picking === 'start' ? start : end}
        onClose={() => setPicking(null)}
        onPick={(d) => {
          if (picking === 'start') setStart(d > end ? end : d);
          else setEnd(d < start ? start : d);
          setPicking(null);
        }}
      />
      <ConfirmDialog
        visible={danger != null}
        title={
          danger === 'photos'
            ? t('data.deleteImages')
            : danger === 'weight'
              ? t('data.deleteWeight')
              : danger === 'rules'
                ? t('data.deleteRules')
                : danger === 'all'
                  ? t('data.deleteHistoryAll')
                  : t('data.deleteHistoryRange')
        }
        body={danger === 'photos' ? t('data.deleteImagesBody', { count: photoCount, size }) : danger === 'rules' ? t('rules.deleteAllBody') : t('data.deleteHistoryBody')}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        destructive
        confirmDisabled={needsWord && confirmText.trim().toUpperCase() !== t('data.confirmWord')}
        onCancel={() => {
          setDanger(null);
          setConfirmText('');
        }}
        onConfirm={confirm}
      >
        {needsWord ? <Field label={t('data.typeToConfirm')} value={confirmText} onChangeText={setConfirmText} autoCapitalize="characters" style={styles.mt} /> : null}
      </ConfirmDialog>
    </Screen>
  );
}

const styles = StyleSheet.create({
  gutter: { paddingHorizontal: 20 },
  mt: { marginTop: 12 },
});
