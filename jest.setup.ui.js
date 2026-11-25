/* global jest */
// Minimal Reanimated stand-in: animations resolve instantly, styles are plain objects.
jest.mock('react-native-worklets', () => ({}));
jest.mock('react-native-reanimated', () => {
  const RN = jest.requireActual('react-native');
  const React = jest.requireActual('react');
  const layout = () => {
    const builder = { duration: () => builder, delay: () => builder, springify: () => builder };
    return builder;
  };
  const createAnimatedComponent = (Component) =>
    React.forwardRef(({ entering: _e, exiting: _x, layout: _l, ...props }, ref) => React.createElement(Component, { ...props, ref }));
  const Animated = {
    View: createAnimatedComponent(RN.View),
    Text: createAnimatedComponent(RN.Text),
    ScrollView: createAnimatedComponent(RN.ScrollView),
    createAnimatedComponent,
  };
  return {
    __esModule: true,
    default: Animated,
    ...Animated,
    useSharedValue: (v) => {
      const sv = { value: v };
      sv.get = () => sv.value;
      sv.set = (next) => {
        sv.value = typeof next === 'function' ? next(sv.value) : next;
      };
      return sv;
    },
    useAnimatedStyle: (fn) => fn(),
    useDerivedValue: (fn) => ({ value: fn() }),
    withSpring: (v) => v,
    withTiming: (v, _cfg, cb) => {
      if (cb) cb(true);
      return v;
    },
    withRepeat: (v) => v,
    withDelay: (_d, v) => v,
    runOnJS: (fn) => fn,
    useReducedMotion: () => false,
    Easing: { bezier: () => (t) => t, linear: (t) => t, out: (f) => f, cubic: (t) => t },
    FadeIn: layout(),
    FadeOut: layout(),
    FadeInDown: layout(),
    FadeOutDown: layout(),
  };
});
jest.mock('react-native-gesture-handler', () => {
  const RN = jest.requireActual('react-native');
  const chain = () => {
    const g = new Proxy({}, { get: () => () => g });
    return g;
  };
  return {
    GestureHandlerRootView: RN.View,
    GestureDetector: ({ children }) => children,
    Gesture: { Pan: chain, Tap: chain },
  };
});
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  selectionAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
  NotificationFeedbackType: { Success: 'success' },
}));
jest.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: 'it' }] }));
jest.mock('@react-native-community/netinfo', () => ({
  addEventListener: () => () => {},
  fetch: () => Promise.resolve({ isConnected: true, isInternetReachable: true }),
}));
// Icons render as plain views in tests (the library ships ESM only).
jest.mock('lucide-react-native', () => {
  const React = jest.requireActual('react');
  const RN = jest.requireActual('react-native');
  return new Proxy(
    { __esModule: true },
    {
      get: (target, name) => {
        if (name in target) return target[name];
        const Icon = () => React.createElement(RN.View, { testID: `icon-${String(name)}` });
        Icon.displayName = String(name);
        return Icon;
      },
    },
  );
});
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), navigate: jest.fn(), back: jest.fn(), replace: jest.fn(), dismissTo: jest.fn(), canGoBack: () => true, setParams: jest.fn() },
  useLocalSearchParams: () => ({}),
  useFocusEffect: () => {},
  Redirect: () => null,
}));
