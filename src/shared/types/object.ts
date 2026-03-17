export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function getRecordProperty(
  value: Record<string, unknown>,
  key: string,
): Record<string, unknown> | undefined {
  const property = value[key]
  return isRecord(property) ? property : undefined
}

export function getStringProperty(
  value: Record<string, unknown>,
  key: string,
): string | undefined {
  const property = value[key]
  return typeof property === 'string' ? property : undefined
}

export function getNumberProperty(
  value: Record<string, unknown>,
  key: string,
): number | undefined {
  const property = value[key]
  return typeof property === 'number' ? property : undefined
}
