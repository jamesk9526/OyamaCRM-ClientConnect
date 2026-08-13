import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import reactHooks from 'eslint-plugin-react-hooks'

export default tseslint.config(
  { ignores: ['.next/**', 'out/**', 'dist-server/**', 'electron/generated/**', 'release/**', 'node_modules/**', 'next-env.d.ts'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: reactHooks.configs.recommended.rules
  },
  {
    files: ['*.{js,mjs,cjs}', 'server/**/*.ts', 'electron/**/*.ts'],
    languageOptions: { globals: { process: 'readonly', module: 'readonly', __dirname: 'readonly', console: 'readonly' } }
  },
  {
    files: ['server/**/*.ts'],
    rules: { 'no-console': 'off', '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }] }
  }
)
