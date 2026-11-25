import { router } from 'expo-router';
import { Send, Trash2 } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { repos } from '@/database/client';
import { useDbQuery } from '@/hooks/useDbQuery';
import { useOnline } from '@/hooks/useNetwork';
import { useT } from '@/i18n';
import { askAssistant } from '@/services/assistant';
import { useTheme } from '@/theme';
import { AppError, toAppError } from '@/utils/errors';
import { Button, Chip, IconButton, Notice, Skeleton, TopBar, Txt } from '@/components/ui';

/**
 * Chat with the nutrition assistant. Every question is answered from a snapshot of
 * the user's own logged data, rebuilt at send time.
 */
export default function AssistantScreen() {
  const { c, radius, type } = useTheme();
  const { t, lang, dict } = useT();
  const insets = useSafeAreaInsets();
  const online = useOnline();
  const messages = useDbQuery(() => repos.assistant.list(60), [], ['assistant']);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const send = async (question: string) => {
    const q = question.trim();
    if (!q || busy) return;
    setText('');
    setError(null);
    const history = repos.assistant.list(10).map((m) => ({ role: m.role, content: m.content }));
    repos.assistant.add('user', q);
    setBusy(true);
    try {
      const answer = await askAssistant(repos, history, q, lang);
      repos.assistant.add('assistant', answer);
    } catch (e) {
      setError(toAppError(e));
    } finally {
      setBusy(false);
      setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 60);
    }
  };

  return (
    <KeyboardAvoidingView style={[styles.flex, { backgroundColor: c.ground, paddingTop: insets.top }]} behavior="height">
      <TopBar title={t('assistant.title')} actions={messages.length ? [{ icon: Trash2, label: t('assistant.clear'), onPress: () => repos.assistant.clear() }] : []} />
      <ScrollView ref={scroll} contentContainerStyle={styles.content} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })} keyboardShouldPersistTaps="handled">
        <Notice tone="info" text={t('assistant.intro')} />
        {messages.length === 0 ? (
          <View style={styles.suggestions}>
            {dict.assistant.suggestions.map((s) => (
              <Chip key={s} label={s} onPress={() => void send(s)} disabled={busy || !online} />
            ))}
          </View>
        ) : null}
        {messages.map((m) => (
          <View
            key={m.id}
            style={[
              styles.bubble,
              m.role === 'user'
                ? { alignSelf: 'flex-end', backgroundColor: c.accentSoft, borderRadius: radius.lg, borderBottomRightRadius: 4 }
                : { alignSelf: 'flex-start', backgroundColor: c.surface1, borderRadius: radius.lg, borderBottomLeftRadius: 4 },
            ]}
          >
            <Txt variant="body" selectable>
              {m.content}
            </Txt>
          </View>
        ))}
        {busy ? (
          <View style={[styles.bubble, { alignSelf: 'flex-start', backgroundColor: c.surface1, borderRadius: radius.lg, width: '70%' }]} accessibilityLabel={t('assistant.thinking')}>
            <Txt variant="bodySmall" tone="ink2">
              {t('assistant.thinking')}
            </Txt>
            <Skeleton height={12} style={styles.mt6} />
            <Skeleton height={12} width="70%" style={styles.mt6} />
          </View>
        ) : null}
        {error ? (
          <Notice
            tone={error.code === 'offline' ? 'offline' : 'error'}
            text={t(`errors.${error.code}`)}
            detail={error.detail}
            action={error.code === 'provider_not_configured' || error.code === 'provider_auth' ? { label: t('scanner.configureAi'), onPress: () => router.push('/settings/ai') } : undefined}
          />
        ) : null}
        {!online ? <Notice tone="offline" text={t('errors.offline')} /> : null}
      </ScrollView>
      <View style={[styles.composer, { paddingBottom: insets.bottom + 8, borderTopColor: c.lineSoft, backgroundColor: c.ground }]}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={t('assistant.placeholder')}
          placeholderTextColor={c.ink3}
          selectionColor={c.semola}
          multiline
          maxLength={600}
          style={[type.body, styles.input, { color: c.ink, backgroundColor: c.surface2, borderRadius: radius.xl }]}
          accessibilityLabel={t('assistant.placeholder')}
        />
        <IconButton icon={Send} label={t('common.confirm')} tone="filled" onPress={() => void send(text)} disabled={!text.trim() || busy || !online} />
      </View>
      {messages.length === 0 && !online ? <Button label={t('common.back')} variant="text" onPress={() => router.back()} /> : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 20, gap: 12 },
  suggestions: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  bubble: { maxWidth: '86%', paddingHorizontal: 14, paddingVertical: 10 },
  mt6: { marginTop: 6 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 12, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth },
  input: { flex: 1, minHeight: 48, maxHeight: 140, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12 },
});
