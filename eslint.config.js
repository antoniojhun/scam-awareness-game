import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '.claude/**',
      '.agents/**',
      '.codebuddy/**',
      '.codex/**',
      'specs/**',
      'block-it/**',
      'game/**',
      'dist/**',
      'node_modules/**',
    ],
  },
  ...tseslint.configs.recommended,
);
