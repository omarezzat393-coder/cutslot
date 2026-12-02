/** Unit and API tests. They use in-memory repositories, so no database is needed. */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests/unit', '<rootDir>/tests/api'],
};
