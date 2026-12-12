// Run against the local, freshly seeded demo database only.
module.exports = {
  e2e: { baseUrl: 'http://localhost:5173', specPattern: 'cypress/e2e/**/*.cy.js', supportFile: false, defaultCommandTimeout: 10000 },
  video: false,
};
