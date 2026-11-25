import Constants from 'expo-constants';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { BookOpen, Bell, Cloud, Database, GlassWater, Images, Layers, MessageCircle, ChefHat, Scale, Sparkle, Target } from 'lucide-react-native';
import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { useT } from '@/i18n';
import { storePhoto } from '@/services/images';
import { getSyncStatus } from '@/services/sync';
import { useAppStore, useSettings } from '@/stores/app';
import { toastError } from '@/stores/toast';
import { useTheme } from '@/theme';
import { Divider, Field, ListRow, Screen, Segmented, Tap, ToggleRow, Txt } from '@/components/ui';

function Section({ title }: { title: string }) {
  const { c } = useTheme();
  return (
    <Txt variant="label" color={c.semolaText} style={styles.section} accessibilityRole="header">
      {title}
    </Txt>
  );
}

export default function ProfileScreen() {
  const { c } = useTheme();
  const { t } = useT();
  const settings = useSettings();
  const update = useAppStore((s) => s.updateSettings);
  const [name, setName] = useState(settings.name);
  const sync = getSyncStatus();

  const pickAvatar = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, allowsEditing: true, aspect: [1, 1] });
      if (!res.canceled && res.assets[0]) update({ avatarUri: await storePhoto(res.assets[0].uri) });
    } catch (e) {
      toastError(e);
    }
  };

  return (
    <Screen contentContainerStyle={styles.content} header={<View style={styles.header}><Txt variant="headline">{t('profile.title')}</Txt></View>}>
      <View style={styles.me}>
        <Tap onPress={pickAvatar} style={[styles.avatar, { backgroundColor: c.surface2 }]} accessibilityLabel={t('common.addPhoto')} scale={0.94}>
          {settings.avatarUri ? (
            <Image source={{ uri: settings.avatarUri }} style={styles.avatarImg} />
          ) : (
            <Txt variant="headline" color={c.semolaText}>
              {(settings.name || 'C').charAt(0).toUpperCase()}
            </Txt>
          )}
        </Tap>
        <Field
          label={t('profile.name')}
          placeholder={t('profile.namePlaceholder')}
          value={name}
          onChangeText={setName}
          onBlur={() => update({ name })}
          onSubmitEditing={() => update({ name })}
          style={styles.flex}
          maxLength={60}
          returnKeyType="done"
        />
      </View>

      <Section title={t('profile.sections.you')} />
      <ListRow icon={Target} title={t('profile.goals')} chevron onPress={() => router.push('/goals')} />
      <ListRow icon={Scale} title={t('profile.weight')} chevron onPress={() => router.push('/weight')} />
      <ListRow icon={GlassWater} title={t('profile.water')} chevron onPress={() => router.push('/water')} />

      <Section title={t('profile.sections.tracking')} />
      <ListRow icon={BookOpen} title={t('profile.foods')} chevron onPress={() => router.push('/foods')} />
      <ListRow icon={ChefHat} title={t('profile.recipes')} chevron onPress={() => router.push('/recipes')} />
      <ListRow icon={Layers} title={t('profile.templates')} chevron onPress={() => router.push('/templates')} />
      <ListRow icon={Images} title={t('profile.photos')} chevron onPress={() => router.push('/photos')} />
      <ListRow icon={MessageCircle} title={t('profile.assistant')} chevron onPress={() => router.push('/assistant')} />

      <Section title={t('profile.sections.app')} />
      <ListRow icon={Sparkle} title={t('profile.ai')} chevron onPress={() => router.push('/settings/ai')} />
      <ListRow icon={Bell} title={t('profile.notifications')} chevron onPress={() => router.push('/settings/notifications')} />
      <View style={styles.setting}>
        <Txt variant="bodyStrong">{t('profile.theme')}</Txt>
        <Segmented
          value={settings.theme}
          onChange={(theme) => update({ theme })}
          options={[
            { value: 'dark', label: t('profile.themes.dark') },
            { value: 'light', label: t('profile.themes.light') },
            { value: 'system', label: t('profile.themes.system') },
          ]}
        />
      </View>
      <View style={styles.setting}>
        <Txt variant="bodyStrong">{t('profile.language')}</Txt>
        <Segmented
          value={settings.language}
          onChange={(language) => update({ language })}
          options={[
            { value: 'system', label: t('profile.languages.system') },
            { value: 'it', label: t('profile.languages.it') },
            { value: 'en', label: t('profile.languages.en') },
          ]}
        />
      </View>
      <View style={styles.setting}>
        <Txt variant="bodyStrong">{t('profile.units')}</Txt>
        <View style={styles.unitRow}>
          <View style={styles.flex}>
            <Txt variant="caption" tone="ink2" style={styles.unitLabel}>
              {t('profile.weightUnit')}
            </Txt>
            <Segmented value={settings.weightUnit} onChange={(weightUnit) => update({ weightUnit })} options={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]} />
          </View>
          <View style={styles.flex}>
            <Txt variant="caption" tone="ink2" style={styles.unitLabel}>
              {t('profile.energyUnit')}
            </Txt>
            <Segmented value={settings.energyUnit} onChange={(energyUnit) => update({ energyUnit })} options={[{ value: 'kcal', label: 'kcal' }, { value: 'kj', label: 'kJ' }]} />
          </View>
        </View>
      </View>
      <ToggleRow label={t('profile.savePhotos')} help={t('profile.savePhotosHelp')} value={settings.saveFoodPhotos} onChange={(saveFoodPhotos) => update({ saveFoodPhotos })} />

      <Section title={t('profile.sections.data')} />
      <ListRow icon={Database} title={t('profile.data')} chevron onPress={() => router.push('/settings/data')} />
      <ListRow icon={Cloud} title={t('profile.sync')} value={sync.enabled ? sync.adapter : t('profile.syncLocal')} />

      <Divider style={styles.divider} />
      <View style={styles.about}>
        <Txt variant="bodySmall" tone="ink2">
          {`Cal · ${t('profile.version', { value: Constants.expoConfig?.version ?? '1.0.0' })}`}
        </Txt>
        <Txt variant="caption" tone="ink3">
          {t('profile.disclaimer')}
        </Txt>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 32 },
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 4 },
  flex: { flex: 1 },
  me: { flexDirection: 'row', alignItems: 'flex-end', gap: 16, paddingHorizontal: 20, paddingTop: 8 },
  avatar: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarImg: { width: 72, height: 72 },
  section: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 4 },
  setting: { paddingHorizontal: 20, paddingVertical: 10, gap: 8 },
  unitRow: { flexDirection: 'row', gap: 12 },
  unitLabel: { marginBottom: 4 },
  divider: { marginTop: 16, marginHorizontal: 20 },
  about: { paddingHorizontal: 20, paddingTop: 16, gap: 4 },
});
