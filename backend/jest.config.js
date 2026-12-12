/** Unit and API tests. They use in-memory repositories, so no database is needed. */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  collectCoverageFrom: ['src/services/**/*.ts'],
  coverageThreshold: { global: { statements: 80, lines: 80, functions: 80, branches: 80 } },
  roots: ['<rootDir>/tests/unit', '<rootDir>/tests/api'],
};
