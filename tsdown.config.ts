import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: ['src/cli.ts'],
  target: 'node20',
  banner: {
    js: '#!/usr/bin/env node',
  },
  outputOptions: {
    codeSplitting: false,
  },
})
