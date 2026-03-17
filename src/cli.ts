#!/usr/bin/env bun
import { createCliProgram } from '@/cli/program'

const program = createCliProgram()

await program.parseAsync(Bun.argv)
