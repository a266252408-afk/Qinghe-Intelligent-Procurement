/** 订单状态：全站唯一文案与标签色来源。 */
export const ORDER_STATUS = {
  draft: { label: '草稿', tag: 'grey' },
  pending_approval: { label: '待审批', tag: 'amber' },
  approved: { label: '已通过', tag: 'green' },
  ordered: { label: '已下单', tag: 'blue' },
  received: { label: '已收货', tag: 'green' },
  settled: { label: '已对账', tag: 'grey' },
  rejected: { label: '已驳回', tag: 'red' },
}

/** 采购单列表的分段筛选项，由状态表生成，避免手写漏项。 */
export const ORDER_STATUS_FILTERS = [
  { value: 'all', label: '全部' },
  ...Object.entries(ORDER_STATUS).map(([value, item]) => ({ value, label: item.label })),
]

export function orderStatusLabel(status) {
  return ORDER_STATUS[status]?.label ?? status ?? '-'
}

export function orderStatusTag(status) {
  return ORDER_STATUS[status]?.tag ?? 'grey'
}

/** 收货状态：pending / partial / received。 */
export const RECEIPT_STATUS = {
  pending: { label: '待收货', tag: 'amber' },
  partial: { label: '部分收货', tag: 'blue' },
  received: { label: '已收货', tag: 'green' },
}

export function receiptStatusLabel(status) {
  return RECEIPT_STATUS[status]?.label ?? status ?? '-'
}

export function receiptStatusTag(status) {
  return RECEIPT_STATUS[status]?.tag ?? 'grey'
}
