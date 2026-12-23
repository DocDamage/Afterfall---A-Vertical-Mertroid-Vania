import tseslint from 'typescript-eslint'

/** Folder ownership from Plan/ENGINEERING.md. Each entry lists what a folder must never import. */
const never = {
  content: ['app', 'input', 'sim', 'world', 'meta', 'save', 'view', 'audio', 'ui'],
  sim: ['app', 'save', 'view', 'audio', 'ui'],
  world: ['app', 'save', 'view', 'audio', 'ui'],
  meta: ['app', 'save', 'view', 'audio', 'ui'],
  input: ['app', 'save', 'view', 'audio', 'ui'],
  save: ['view', 'audio', 'ui'],
  view: ['app', 'save', 'audio', 'ui', 'meta'],
  audio: ['app', 'save', 'view', 'ui', 'meta'],
  ui: ['view', 'audio'],
  afterfall: ['app', 'save', 'view', 'audio', 'ui'],
  living: ['app', 'save', 'view', 'audio', 'ui'],
  unbound: ['app', 'save', 'view', 'audio', 'ui'],
  abyss: ['app', 'save', 'view', 'audio', 'ui'],
}
/** These folders run in Node, a worker and a replay, so they cannot reach for the page, the clock or chance. */
const pure = ['content', 'sim', 'world', 'meta', 'afterfall', 'living', 'unbound', 'abyss']

export default tseslint.config(
  {
    ignores: [
      'dist',
      'dist-shell',
      'release',
      'node_modules',
      'public',
      'reports',
      'src-tauri',
      'src/audio/verticalAudio.*',
      'src/audio/afterfall.js',
      'src/audio/livingworld.js',
      'src/view/story.js',
      'src/view/animation.js',
      'src/afterfall/kit',
      'src/living/kit',
      'src/unbound/kit',
      'src/abyss/kit',
      'src/view/abyss/kit',
    ],
  },
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,js,mjs}'],
    rules: {
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-var': 'error',
      'prefer-const': ['error', { destructuring: 'all' }],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrors: 'none' }],
      '@typescript-eslint/no-unused-expressions': ['error', { allowShortCircuit: true, allowTernary: true }],
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
  // Values handed across from a driven browser page have no static type.
  { files: ['tools/**'], rules: { '@typescript-eslint/no-explicit-any': 'off' } },
  ...Object.entries(never).map(([dir, bad]) => ({
    files: [`src/${dir}/**/*.ts`],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: bad.map((b) => `**/${b}/**`), message: `src/${dir} must stay independent of this folder.` },
          ],
        },
      ],
    },
  })),
  {
    files: pure.map((d) => `src/${d}/**/*.ts`),
    rules: {
      'no-restricted-globals': [
        'error',
        'window',
        'document',
        'localStorage',
        'performance',
        'requestAnimationFrame',
        'setTimeout',
        'setInterval',
        'navigator',
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Use the seeded generator.' },
        { object: 'Date', property: 'now', message: 'Wall time breaks replays.' },
      ],
    },
  },
)
