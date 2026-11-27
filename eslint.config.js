import js from '@eslint/js';
import tseslint from 'typescript-eslint';

const BANNED_NETWORK_GLOBALS = [
  {
    name: 'fetch',
    message: 'PrivacyShield prohibits network calls. Do not use fetch().',
  },
  {
    name: 'XMLHttpRequest',
    message: 'PrivacyShield prohibits network calls. Do not use XMLHttpRequest.',
  },
  {
    name: 'WebSocket',
    message: 'PrivacyShield prohibits network calls. Do not use WebSocket.',
  },
  {
    name: 'EventSource',
    message: 'PrivacyShield prohibits network calls. Do not use EventSource.',
  },
  {
    name: 'importScripts',
    message: 'PrivacyShield prohibits dynamic importScripts().',
  },
];

const BANNED_NETWORK_PROPERTIES = [
  {
    object: 'window',
    property: 'fetch',
    message: 'PrivacyShield prohibits network calls. Do not use window.fetch().',
  },
  {
    object: 'globalThis',
    property: 'fetch',
    message: 'PrivacyShield prohibits network calls. Do not use globalThis.fetch().',
  },
  {
    object: 'self',
    property: 'fetch',
    message: 'PrivacyShield prohibits network calls. Do not use self.fetch().',
  },
  {
    object: 'navigator',
    property: 'sendBeacon',
    message: 'PrivacyShield prohibits network beacons. Do not use navigator.sendBeacon().',
  },
];

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'coverage'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-globals': ['error', ...BANNED_NETWORK_GLOBALS],
      'no-restricted-properties': ['error', ...BANNED_NETWORK_PROPERTIES],
    },
  },
  {
    files: ['src/engine/**/*.ts', 'src/worker/**/*.ts', 'src/state/**/*.ts'],
    rules: {
      'no-console': 'error',
    },
  }
);
