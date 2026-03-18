import { createCliProgram } from '@/cli/program'

const program = createCliProgram()

await program.parseAsync(process.argv)
