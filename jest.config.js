/** @type {import('jest').Config} */
module.exports = {
  projects: [
    {
      displayName: 'unit',
      preset: 'jest-expo/android',
      testMatch: ['<rootDir>/src/**/__tests__/**/*.test.ts'],
      testEnvironment: 'node',
      moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1', '^mlkit-ocr$': '<rootDir>/modules/mlkit-ocr' },
      setupFiles: ['<rootDir>/jest.setup.unit.js'],
    },
    {
      displayName: 'ui',
      preset: 'jest-expo/android',
      testMatch: ['<rootDir>/src/**/__tests__/**/*.test.tsx'],
      moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1', '^mlkit-ocr$': '<rootDir>/modules/mlkit-ocr' },
      setupFiles: ['<rootDir>/jest.setup.unit.js'],
      setupFilesAfterEnv: ['<rootDir>/jest.setup.ui.js'],
      transformIgnorePatterns: [
        'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|react-native-svg|lucide-react-native|drizzle-orm)',
      ],
    },
  ],
};
