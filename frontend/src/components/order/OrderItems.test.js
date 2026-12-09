import { describe, expect, it } from 'vitest'
import { shallowMount } from '@vue/test-utils'

import OrderItems from './OrderItems.vue'

const mountOptions = {
  global: {
    // 表格列插槽需要行数据，shallowMount 的默认桩会以空 props 渲染而报错
    stubs: { 'el-table-column': { template: '<div />' } },
  },
}

function mountItems(options = {}) {
  return shallowMount(OrderItems, { ...mountOptions, ...options })
}

describe('OrderItems', () => {
  it('emits a new array when adding a row', () => {
    const items = []
    const wrapper = mountItems({
      props: { items, editable: true },
    })
    wrapper.vm.addRow()
    const emitted = wrapper.emitted('update:items')
    expect(emitted).toHaveLength(1)
    expect(emitted[0][0]).toHaveLength(1)
    expect(emitted[0][0][0].species).toBe('')
  })

  it('emits a filtered array when removing a row', () => {
    const items = [{ species: '桂花' }, { species: '香樟' }]
    const wrapper = mountItems({
      props: { items, editable: true },
    })
    wrapper.vm.removeRow(0)
    const emitted = wrapper.emitted('update:items')
    expect(emitted[0][0]).toEqual([{ species: '香樟' }])
  })

  it('selects supplier option and recalculates total', () => {
    const row = { quantity: 2, item_id: 1 }
    const wrapper = mountItems({
      props: {
        items: [row],
        editable: true,
        supplierOptions: [
          { item_id: 1, suppliers: [{ quote_item_id: 9, supplier_name: '苗圃', unit_price: 12 }] },
        ],
      },
    })
    expect(wrapper.vm.optionsFor(row)).toHaveLength(1)
    wrapper.vm.selectSupplier(row, 9)
    expect(row.supplier_name).toBe('苗圃')
    expect(row.final_price).toBe(12)
    expect(row.total_price).toBe(24)

    wrapper.vm.selectSupplier(row, 999)
    expect(row.supplier_name).toBe('苗圃')
  })
})
