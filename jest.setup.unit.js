/* global jest */
// Deterministic UUIDs in tests (expo-crypto is native).
jest.mock('expo-crypto', () => {
  let mockCounter = 0;
  return {
    randomUUID: () => {
      mockCounter += 1;
      return `00000000-0000-4000-8000-${String(mockCounter).padStart(12, '0')}`;
    },
  };
});
