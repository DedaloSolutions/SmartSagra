const eslint = require('@typescript-eslint/parser');
const angular = require('angular-eslint');

module.exports = [
  { ignores: ['www/**', 'dist/**', 'android/**', '.angular/**'] },
  ...angular.configs.tsRecommended.map((config) => ({ ...config, files: ['src/**/*.ts'] })),
  {
    files: ['src/**/*.ts'],
    languageOptions: { parser: eslint },
    processor: angular.processInlineTemplates,
    rules: {
      // Il progetto usa i moduli e l'iniezione nel costruttore
      '@angular-eslint/prefer-standalone': 'off',
      '@angular-eslint/prefer-inject': 'off',
      '@angular-eslint/prefer-on-push-component-change-detection': 'off',
      '@angular-eslint/component-class-suffix': ['error', { suffixes: ['Page', 'Component'] }]
    }
  },
  ...angular.configs.templateRecommended.map((config) => ({ ...config, files: ['src/**/*.html'] })),
  {
    files: ['src/**/*.html'],
    rules: { '@angular-eslint/template/eqeqeq': ['error', { allowNullOrUndefined: true }] }
  }
];
