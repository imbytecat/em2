export async function runCommand(action: () => Promise<void>) {
  try {
    await action()
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  }
}

export function printJson(value: unknown) {
  console.log(JSON.stringify(value, null, 2))
}

export function printSuccess(message: string) {
  console.log(message)
}
