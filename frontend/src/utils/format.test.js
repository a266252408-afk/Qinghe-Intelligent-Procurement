import { describe, expect, it } from 'vitest'
import { formatCurrency, formatDate, formatDateOnly, formatNumber, today } from './format'

describe('format utils', () => {
  it('formats currency with thousands separators', () => {
    expect(formatCurrency(140700)).toBe('¥ 140,700')
    expect(formatCurrency(3.2)).toBe('¥ 3.2')
    expect(formatCurrency(0)).toBe('¥ 0')
    expect(formatCurrency(null)).toBe('-')
    expect(formatCurrency('')).toBe('-')
    expect(formatCurrency('abc')).toBe('-')
  })

  it('formats plain numbers', () => {
    expect(formatNumber(1286)).toBe('1,286')
    expect(formatNumber(undefined)).toBe('-')
    expect(formatNumber('abc')).toBe('-')
  })

  it('formats short dates', () => {
    const value = '2026-12-08T09:20:00'
    expect(formatDate(value)).toBe('12-08 09:20')
    expect(formatDate(value, { withYear: true })).toBe('2026-12-08 09:20')
    expect(formatDate(null)).toBe('-')
    expect(formatDate('not-a-date')).toBe('-')
  })

  it('treats naive server timestamps as UTC when asked', () => {
    const utc = new Date(Date.UTC(2026, 11, 8, 9, 20))
    const expected = `${String(utc.getMonth() + 1).padStart(2, '0')}-${String(utc.getDate()).padStart(2, '0')} ${String(utc.getHours()).padStart(2, '0')}:${String(utc.getMinutes()).padStart(2, '0')}`
    expect(formatDate('2026-12-08T09:20:00', { assumeUtc: true })).toBe(expected)
    // 已带时区的时间串不重复转换
    expect(formatDate('2026-12-08T09:20:00Z', { assumeUtc: true })).toBe(expected)
  })

  it('formats date only', () => {
    expect(formatDateOnly('2026-12-08T09:20:00')).toBe('12-08')
    expect(formatDateOnly('2026-12-08T09:20:00', { withYear: true })).toBe('2026-12-08')
    expect(formatDateOnly(null)).toBe('-')
  })

  it('returns local date in YYYY-MM-DD', () => {
    expect(today()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})
