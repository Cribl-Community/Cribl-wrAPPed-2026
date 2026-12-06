import { describe, it, expect } from 'vitest'
import { YEAR_START, YEAR_END, LOCK_MS, LOAD_DEADLINE_MS } from './config'

describe('config', () => {
  it('year bounds are UTC 2026', () => {
    expect(YEAR_START).toBe(1767225600000)
    expect(YEAR_END).toBe(1798761600000)
    expect(LOCK_MS).toBeGreaterThan(LOAD_DEADLINE_MS + 30_000)
  })
})
