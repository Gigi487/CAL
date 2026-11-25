/**
 * Guard for expo-router's shared imperative `router` against Android activity recreation.
 *
 * When Android recreates the activity (system font size, display size or language changed),
 * React Native mounts the new React root before unmounting the old one. Each root binds the
 * shared `router` object on mount (`Object.assign(router, boundImpl)`) and resets it to the
 * "unavailable before the first render" stubs on unmount (`Object.assign(router, unbound)`).
 * The old root's late reset therefore wipes the new root's binding and every later
 * `router.push()` throws, crashing the app on the next tap.
 *
 * This turns the router's methods into accessors that count live bindings: a reset coming
 * from one root while another is still bound keeps the most recent binding instead.
 */

type Methods = Record<string, unknown>;

const GUARDED = Symbol.for('cal.routerGuard');
/** Both the stubs and expo-router's bound implementation list this key first. */
const SENTINEL = 'navigate';

export function guardImperativeRouter(target: Methods, unbound: Methods): boolean {
  if (!target || !unbound || (target as Record<symbol, unknown>)[GUARDED]) return false;
  const keys = Object.keys(unbound);
  if (!keys.includes(SENTINEL)) return false;

  const current: Methods = {};
  const latest: Methods = {};
  // Installed after a root already bound the router: count that binding.
  let live = target[SENTINEL] !== unbound[SENTINEL] ? 1 : 0;

  for (const key of keys) {
    current[key] = target[key];
    if (live && target[key] !== unbound[key]) latest[key] = target[key];
    Object.defineProperty(target, key, {
      configurable: true,
      enumerable: true,
      get: () => current[key],
      set: (value: unknown) => {
        const isReset = value === unbound[key];
        if (key === SENTINEL) live = isReset ? Math.max(0, live - 1) : live + 1;
        if (!isReset) {
          latest[key] = value;
          current[key] = value;
        } else {
          // Another root is still mounted: keep its binding.
          current[key] = live > 0 && key in latest ? latest[key] : value;
        }
      },
    });
  }
  Object.defineProperty(target, GUARDED, { value: true });
  return true;
}
