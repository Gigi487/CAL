import { router } from 'expo-router';
import { ArrowLeft, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewProps, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '@/i18n';
import { useTheme } from '@/theme';
import { IconButton } from './IconButton';
import { Tap } from './Tap';
import { Txt } from './Txt';

/** Hairline divider (one device pixel). */
export function Divider({ inset = 0, style }: { inset?: number; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return <View style={[{ height: StyleSheet.hairlineWidth, backgroundColor: c.line, marginLeft: inset }, style]} />;
}

/** Tonal surface. Elevation is expressed by tone, never by shadows. */
export function Card({ children, style, tone = 1, padded = true }: { children: ReactNode; style?: StyleProp<ViewStyle>; tone?: 1 | 2; padded?: boolean }) {
  const { c, radius } = useTheme();
  return (
    <View style={[{ backgroundColor: tone === 1 ? c.surface1 : c.surface2, borderRadius: radius.lg, padding: padded ? 16 : 0 }, style]}>
      {children}
    </View>
  );
}

export function SectionTitle({ title, action, style }: { title: string; action?: { label: string; onPress: () => void }; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return (
    <View style={[styles.sectionTitle, style]}>
      <Txt variant="titleLarge" accessibilityRole="header">
        {title}
      </Txt>
      {action ? (
        <Tap onPress={action.onPress} style={styles.sectionAction} ripple={false} accessibilityLabel={action.label}>
          <Txt variant="label" color={c.semolaText}>
            {action.label}
          </Txt>
        </Tap>
      ) : null}
    </View>
  );
}

export interface TopBarProps {
  title?: string;
  subtitle?: string;
  onBack?: (() => void) | false;
  actions?: { icon: LucideIcon; label: string; onPress: () => void; color?: string }[];
  children?: ReactNode;
}

/** Material top app bar: back, title, up to three actions. */
export function TopBar({ title, subtitle, onBack, actions, children }: TopBarProps) {
  const { t } = useT();
  return (
    <View style={styles.topBar}>
      {onBack !== false ? (
        <IconButton icon={ArrowLeft} label={t('common.back')} onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))} />
      ) : (
        <View style={{ width: 8 }} />
      )}
      <View style={styles.topBarTitle}>
        {title ? (
          <Txt variant="title" numberOfLines={1} accessibilityRole="header">
            {title}
          </Txt>
        ) : null}
        {subtitle ? (
          <Txt variant="bodySmall" tone="ink2" numberOfLines={1}>
            {subtitle}
          </Txt>
        ) : null}
        {children}
      </View>
      {actions?.map((a) => <IconButton key={a.label} icon={a.icon} label={a.label} onPress={a.onPress} color={a.color} />)}
    </View>
  );
}

export interface ScreenProps extends ScrollViewProps {
  children: ReactNode;
  header?: ReactNode;
  footer?: ReactNode;
  scroll?: boolean;
  /** Extra bottom space (e.g. above the tab bar). */
  bottomInset?: number;
}

/** Edge-to-edge screen: draws under system bars and pads content with the insets. */
export function Screen({ children, header, footer, scroll = true, bottomInset = 0, contentContainerStyle, ...rest }: ScreenProps) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.screen, { backgroundColor: c.ground, paddingTop: insets.top }]}>
      {header}
      {scroll ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[{ paddingBottom: (footer ? 16 : insets.bottom + 24) + bottomInset }, contentContainerStyle]}
          {...rest}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.flex, contentContainerStyle]}>{children}</View>
      )}
      {footer ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + 12, backgroundColor: c.ground, borderTopColor: c.lineSoft }]}>{footer}</View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  footer: { paddingHorizontal: 20, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  topBar: { height: 64, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 },
  topBarTitle: { flex: 1, paddingHorizontal: 8, justifyContent: 'center' },
  sectionTitle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, minHeight: 48 },
  sectionAction: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 4 },
});
