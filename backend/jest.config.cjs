/**
 * Configuração Jest do backend SIRABI.
 * Os testes de integração usam o namespace/base de dados isolados definidos em
 * tests/test-env.js (por omissão: sirabi_test/sirabi_test) e são limpos no
 * globalSetup/globalTeardown.
 */
module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  setupFiles: ['<rootDir>/tests/test-env.js'],
  globalSetup: '<rootDir>/tests/global-setup.js',
  globalTeardown: '<rootDir>/tests/global-teardown.js',
  testTimeout: 30000,
  verbose: true,
};
