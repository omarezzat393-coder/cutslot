/** Integration tests. They run against a real PostgreSQL database (TEST_DATABASE_URL). */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests/integration'],
};
