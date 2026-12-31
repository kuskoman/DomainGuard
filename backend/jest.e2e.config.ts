import type { Config } from '@jest/types';

const e2eConfig: Config.InitialOptions = {
  moduleNameMapper: {
    '^@src/(.*)$': '<rootDir>/src/$1',
    '^@test/(.*)$': '<rootDir>/test/$1',
    '^@config/(.*)$': '<rootDir>/src/config/$1',
  },
  moduleFileExtensions: ['js', 'json', 'ts'],
  roots: ['<rootDir>/test'],
  testRegex: '.e2e-spec.ts$',
  transform: {
    '^.+\\.(t|j)s$': 'ts-jest',
  },
  setupFiles: ['<rootDir>/test/helpers/setupE2eEnv.ts'],
  globalSetup: '<rootDir>/test/helpers/globalSetup.ts',
  testTimeout: 15000,
  testEnvironment: 'node',
};

export default e2eConfig;
