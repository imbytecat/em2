import { afterEach, describe, expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { loadDaysInputFile } from '@/cli/input'

const tempDirs: string[] = []

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { force: true, recursive: true })),
  )
})

async function createTempFile(contents: string) {
  const dir = await mkdtemp(join(tmpdir(), 'em2-cli-test-'))
  tempDirs.push(dir)
  const filePath = join(dir, 'payload.json')
  await writeFile(filePath, contents, 'utf8')
  return filePath
}

describe('CLI input helpers', () => {
  test('loads days input from a JSON file', async () => {
    const filePath = await createTempFile(
      JSON.stringify({
        year: 2026,
        week: 12,
        days: {
          '1': { schedule: '周一安排', execution: '周一完成' },
        },
      }),
    )

    const result = await loadDaysInputFile(filePath)
    expect(result.year).toBe(2026)
    expect(result.week).toBe(12)
    expect(result.days['1']).toEqual({
      schedule: '周一安排',
      execution: '周一完成',
    })
  })

  test('reports invalid JSON files clearly', async () => {
    const filePath = await createTempFile('{')
    await expect(loadDaysInputFile(filePath)).rejects.toThrow(
      'is not valid JSON',
    )
  })

  test('reports missing files clearly', async () => {
    await expect(
      loadDaysInputFile('/tmp/does-not-exist-em2-cli.json'),
    ).rejects.toThrow('failed to read input file')
  })
})
