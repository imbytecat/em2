import { afterEach, describe, expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { loadWeekReportInputFile, mergeWeekReportInput } from '@/cli/input'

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
  test('loads week report input from a JSON file', async () => {
    const filePath = await createTempFile(
      JSON.stringify({
        year: 2026,
        week: 12,
        weekSummary: 'from file',
      }),
    )

    await expect(loadWeekReportInputFile(filePath)).resolves.toEqual({
      year: 2026,
      week: 12,
      thisWeekSchedules: undefined,
      nextWeekSchedules: undefined,
      inheritLastWeekPlan: undefined,
      weekSummary: 'from file',
      projectProgress: undefined,
    })
  })

  test('reports invalid JSON files clearly', async () => {
    const filePath = await createTempFile('{')

    await expect(loadWeekReportInputFile(filePath)).rejects.toThrow(
      'is not valid JSON',
    )
  })

  test('reports missing files clearly', async () => {
    await expect(
      loadWeekReportInputFile('/tmp/does-not-exist-em2-cli.json'),
    ).rejects.toThrow('failed to read input file')
  })

  test('merges file payload with defined CLI overrides only', () => {
    expect(
      mergeWeekReportInput(
        {
          year: 2026,
          week: 12,
          weekSummary: 'from file',
          inheritLastWeekPlan: true,
        },
        {
          weekSummary: 'from cli',
          inheritLastWeekPlan: undefined,
        },
      ),
    ).toEqual({
      year: 2026,
      week: 12,
      weekSummary: 'from cli',
      inheritLastWeekPlan: true,
    })
  })
})
