import { guardImperativeRouter } from '../router-guard';

const stub = (name: string) => {
  const fn = () => {
    throw new Error(`${name}: unavailable before the first render`);
  };
  return fn;
};

function setup() {
  const unbound = { navigate: stub('navigate'), push: stub('push'), back: stub('back'), setTransitionMode: () => undefined };
  const router: Record<string, unknown> = { ...unbound };
  guardImperativeRouter(router, unbound);
  const bound = (tag: string) => ({ navigate: () => `${tag}:navigate`, push: () => `${tag}:push`, back: () => `${tag}:back`, setTransitionMode: () => tag });
  return { unbound, router, bound };
}

describe('guardImperativeRouter', () => {
  it('binds and unbinds like expo-router with a single root', () => {
    const { unbound, router, bound } = setup();
    Object.assign(router, bound('a'));
    expect((router.push as () => string)()).toBe('a:push');
    Object.assign(router, unbound);
    expect(router.push).toBe(unbound.push);
  });

  it('keeps the new root bound when the old root unmounts after it (activity recreation)', () => {
    const { unbound, router, bound } = setup();
    Object.assign(router, bound('old'));
    Object.assign(router, bound('new'));
    Object.assign(router, unbound); // late cleanup of the old root
    expect((router.push as () => string)()).toBe('new:push');
    expect((router.navigate as () => string)()).toBe('new:navigate');
    Object.assign(router, unbound); // the new root unmounts too
    expect(router.push).toBe(unbound.push);
  });

  it('counts a binding made before the guard was installed', () => {
    const unbound = { navigate: stub('navigate'), push: stub('push') };
    const router: Record<string, unknown> = { navigate: () => 'first:navigate', push: () => 'first:push' };
    guardImperativeRouter(router, unbound);
    Object.assign(router, { navigate: () => 'second:navigate', push: () => 'second:push' });
    Object.assign(router, unbound);
    expect((router.push as () => string)()).toBe('second:push');
  });

  it('is idempotent', () => {
    const { unbound, router } = setup();
    expect(guardImperativeRouter(router, unbound)).toBe(false);
  });
});
