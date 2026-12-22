// ESLint with folder boundaries, and a Prettier check, side by side.  node tools/lint.mjs [--fix]
import { spawn } from 'node:child_process'

const fix = process.argv.includes('--fix')
const jobs = [
  ['node_modules/eslint/bin/eslint.js', '.', ...(fix ? ['--fix'] : ['--max-warnings', '0'])],
  [
    'node_modules/prettier/bin/prettier.cjs',
    '--log-level',
    'warn',
    fix ? '--write' : '--check',
    'src',
    'tools',
    'tests',
    '*.{ts,js,json,html}',
  ],
]
const codes = await Promise.all(
  jobs.map((a) => new Promise((ok) => spawn(process.execPath, a, { stdio: 'inherit' }).on('close', ok))),
)
if (codes.some(Boolean)) process.exit(1)
console.log('Lint and formatting are clean.')
