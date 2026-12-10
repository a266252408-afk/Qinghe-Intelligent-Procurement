import { describe, expect, it } from 'vitest'
import {
  ORDER_STATUS,
  ORDER_STATUS_FILTERS,
  RECEIPT_STATUS,
  orderStatusLabel,
  orderStatusTag,
  receiptStatusLabel,
  receiptStatusTag,
} from './status'

describe('status constants', () => {
  it('covers all order statuses in filters', () => {
    expect(ORDER_STATUS_FILTERS[0]).toEqual({ value: 'all', label: '全部' })
    expect(ORDER_STATUS_FILTERS).toHaveLength(Object.keys(ORDER_STATUS).length + 1)
    expect(ORDER_STATUS_FILTERS.map((item) => item.value)).toContain('pending_approval')
    expect(ORDER_STATUS_FILTERS.map((item) => item.value)).toContain('settled')
    expect(ORDER_STATUS_FILTERS.map((item) => item.value)).toContain('rejected')
  })

  it('resolves order labels and tag colors', () => {
    expect(orderStatusLabel('draft')).toBe('草稿')
    expect(orderStatusLabel('approved')).toBe('已通过')
    expect(orderStatusLabel('unknown')).toBe('unknown')
    expect(orderStatusLabel(null)).toBe('-')
    expect(orderStatusTag('pending_approval')).toBe('amber')
    expect(orderStatusTag('unknown')).toBe('grey')
  })

  it('resolves receipt labels and tag colors', () => {
    expect(Object.keys(RECEIPT_STATUS)).toEqual(['pending', 'partial', 'received'])
    expect(receiptStatusLabel('partial')).toBe('部分收货')
    expect(receiptStatusLabel('other')).toBe('other')
    expect(receiptStatusLabel(null)).toBe('-')
    expect(receiptStatusTag('received')).toBe('green')
    expect(receiptStatusTag('other')).toBe('grey')
  })
})
