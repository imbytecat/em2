import { afterEach, beforeEach, describe, expect, it } from 'bun:test'

const originalEnv = { ...process.env }
const originalConsoleError = console.error

beforeEach(() => {
  process.env = { ...originalEnv }
  console.error = () => undefined
})

afterEach(() => {
  process.env = { ...originalEnv }
  console.error = originalConsoleError
})

describe('env validation', () => {
  it('throws when required variables are missing', async () => {
    process.env.EM2_USERNAME = 'user'
    process.env.EM2_PASSWORD = 'pass'
    process.env.CJY_USER = 'cjy-user'
    process.env.CJY_PASS = 'cjy-pass'
    process.env.CJY_SOFTID = 'cjy-softid'

    const { createAppEnv } = await import('@/shared/config/env')

    expect(() => createAppEnv({})).toThrow()
  })

  it('passes when all required variables are provided', async () => {
    process.env.EM2_USERNAME = 'user'
    process.env.EM2_PASSWORD = 'pass'
    process.env.CJY_USER = 'cjy-user'
    process.env.CJY_PASS = 'cjy-pass'
    process.env.CJY_SOFTID = 'cjy-softid'

    const { createAppEnv } = await import('@/shared/config/env')

    const env = createAppEnv({
      EM2_USERNAME: 'user',
      EM2_PASSWORD: 'pass',
      CJY_USER: 'cjy-user',
      CJY_PASS: 'cjy-pass',
      CJY_SOFTID: 'cjy-softid',
    })

    expect(env.EM2_USERNAME).toBe('user')
    expect(env.EM2_PASSWORD).toBe('pass')
  })

  it('applies default values correctly', async () => {
    process.env.EM2_USERNAME = 'user'
    process.env.EM2_PASSWORD = 'pass'
    process.env.CJY_USER = 'cjy-user'
    process.env.CJY_PASS = 'cjy-pass'
    process.env.CJY_SOFTID = 'cjy-softid'

    const { createAppEnv } = await import('@/shared/config/env')

    const env = createAppEnv({
      EM2_USERNAME: 'user',
      EM2_PASSWORD: 'pass',
      CJY_USER: 'cjy-user',
      CJY_PASS: 'cjy-pass',
      CJY_SOFTID: 'cjy-softid',
    })

    expect(env.EM2_BASE_URL).toBe('https://ittcwx.gass.ac.cn:28443')
  })
})
