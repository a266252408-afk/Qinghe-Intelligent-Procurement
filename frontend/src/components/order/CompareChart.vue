<template>
  <div>
    <!-- 各供应商报价总额：横向条形图按金额排序，供应商再多也不会挤在一起 -->
    <div class="chart-section">
      <div class="section-title">各供应商报价总额</div>
      <div ref="barEl" class="chart" :style="{ height: barChartHeight }" />
      <el-table v-if="data?.supplier_quote_totals?.length" :data="sortedTotals" border size="small">
        <el-table-column prop="supplier_name" label="供应商" min-width="180" />
        <el-table-column label="报价总额（元）" min-width="150">
          <template #default="{ row }">
            <span class="num">{{ formatCurrency(row.total_price) }}</span>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <!-- 相同材料、相同规格供应商单价：横向分组条形图，按供应商数量撑高行距 -->
    <div class="chart-section">
      <div class="section-title">相同材料、相同规格供应商单价</div>
      <div ref="materialEl" class="chart" :style="{ height: materialChartHeight }" />
      <el-table
        v-if="data?.material_price_comparisons?.length"
        :data="data.material_price_comparisons"
        border
        size="small"
        max-height="420"
      >
        <el-table-column label="材料" prop="species" min-width="130" fixed />
        <el-table-column label="规格" prop="spec" min-width="130" />
        <el-table-column label="单位" prop="unit" width="80" />
        <el-table-column
          v-for="supplier in materialSuppliers"
          :key="supplier"
          :label="supplier"
          min-width="110"
        >
          <template #default="{ row }">
            <span class="num">{{ money(materialPrice(row, supplier)) }}</span>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <!-- 多维度评分对比：维度为行、供应商为系列，末端直接标分值 -->
    <div class="chart-section">
      <div class="section-title">多维度评分对比（满分100）</div>
      <div ref="dimensionEl" class="chart" :style="{ height: dimensionChartHeight }" />
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as echarts from 'echarts/core'
import { BarChart } from 'echarts/charts'
import {
  AxisPointerComponent,
  GridComponent,
  LegendComponent,
  TooltipComponent,
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { formatCurrency } from '@/utils/format'

echarts.use([
  BarChart,
  AxisPointerComponent,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  CanvasRenderer,
])

const props = defineProps({
  data: { type: Object, default: () => ({}) },
})

const barEl = ref(null)
const materialEl = ref(null)
const dimensionEl = ref(null)
const charts = { bar: null, material: null, dimension: null }
const observers = []

const INK = '#123024'
const MUTED = '#5a7268'
const GRID_LINE = '#e7f3ee'

// 供应商与评分维度各用一套色板，避免同一颜色在不同图里代表不同含义
const SUPPLIER_COLORS = [
  '#2c7d5b',
  '#6ba48c',
  '#b9742a',
  '#a83a3a',
  '#4459a6',
  '#849a91',
  '#97ceb7',
  '#c9a06a',
]

const DIMENSIONS = [
  { key: 'price_score', name: '价格分' },
  { key: 'history_score', name: '历史分' },
  { key: 'delivery_score', name: '交期分' },
  { key: 'payment_score', name: '付款分' },
]

const totals = computed(() => props.data?.supplier_quote_totals ?? [])
const comparisons = computed(() => props.data?.material_price_comparisons ?? [])
const scores = computed(() => props.data?.suppliers ?? props.data?.scores ?? [])

const sortedTotals = computed(() =>
  [...totals.value].sort((a, b) => Number(b.total_price) - Number(a.total_price)),
)

const materialSuppliers = computed(() => [
  ...new Set(comparisons.value.flatMap((item) => item.suppliers.map((s) => s.supplier_name))),
])

// 所有图表共用一份供应商配色，同一供应商在三张图中颜色一致
const supplierColorMap = computed(() => {
  const names = new Set()
  totals.value.forEach((item) => names.add(item.supplier_name))
  comparisons.value.forEach((item) =>
    item.suppliers.forEach((supplier) => names.add(supplier.supplier_name)),
  )
  scores.value.forEach((item) => names.add(item.supplier_name))
  return new Map(
    [...names].map((name, index) => [name, SUPPLIER_COLORS[index % SUPPLIER_COLORS.length]]),
  )
})

// 图表高度随行数调整，保证每组条形都有足够间距
const barChartHeight = computed(() => `${Math.max(190, totals.value.length * 46 + 54)}px`)
const materialChartHeight = computed(() => {
  const supplierCount = Math.max(1, materialSuppliers.value.length)
  return `${Math.max(220, comparisons.value.length * (supplierCount * 18 + 18) + 58)}px`
})
const dimensionChartHeight = computed(() => {
  const supplierCount = Math.max(1, scores.value.length)
  return `${Math.max(220, DIMENSIONS.length * (supplierCount * 18 + 16) + 58)}px`
})

function colorOf(name) {
  return supplierColorMap.value.get(name) || SUPPLIER_COLORS[0]
}

function money(value) {
  if (value === null || value === undefined || value === '') return '-'
  const num = Number(value)
  return Number.isNaN(num) ? '-' : num.toLocaleString('zh-CN', { maximumFractionDigits: 2 })
}

function materialPrice(row, supplierName) {
  return row.suppliers.find((supplier) => supplier.supplier_name === supplierName)?.unit_price
}

/** 容器宽度为 0（弹窗/抽屉还在播放打开动画）时不初始化，等 ResizeObserver 回调再画。 */
function getChart(el, key) {
  if (!el || el.clientWidth === 0) return null
  if (!charts[key]) charts[key] = echarts.init(el)
  return charts[key]
}

const axisValueStyle = {
  color: MUTED,
  fontSize: 11,
  formatter: (value) => money(value),
}

function renderBar(data) {
  const el = barEl.value
  if (!el) return
  const items = [...(data?.supplier_quote_totals ?? [])].sort(
    (a, b) => Number(b.total_price) - Number(a.total_price),
  )
  const chart = getChart(el, 'bar')
  if (!chart) return
  if (items.length === 0) {
    chart.clear()
    return
  }
  chart.setOption(
    {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        valueFormatter: (value) => `${money(value)} 元`,
      },
      grid: { left: 8, right: 76, top: 14, bottom: 8, containLabel: true },
      xAxis: {
        type: 'value',
        axisLabel: axisValueStyle,
        splitLine: { lineStyle: { color: GRID_LINE } },
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: items.map((item) => item.supplier_name),
        axisTick: { show: false },
        axisLine: { show: false },
        axisLabel: { color: INK, fontSize: 12, width: 140, overflow: 'break' },
      },
      series: [
        {
          type: 'bar',
          barMaxWidth: 26,
          data: items.map((item) => ({
            value: item.total_price,
            itemStyle: { color: colorOf(item.supplier_name), borderRadius: [0, 4, 4, 0] },
          })),
          label: {
            show: true,
            position: 'right',
            formatter: ({ value }) => money(value),
            color: INK,
            fontSize: 12,
            fontWeight: 600,
          },
        },
      ],
    },
    true,
  )
}

function renderMaterialPrices(data) {
  const el = materialEl.value
  if (!el) return
  const items = data?.material_price_comparisons ?? []
  const chart = getChart(el, 'material')
  if (!chart) return
  if (items.length === 0) {
    chart.clear()
    return
  }
  const suppliers = [
    ...new Set(items.flatMap((item) => item.suppliers.map((s) => s.supplier_name))),
  ]
  const labels = items.map((item) => {
    const sub = [item.spec, item.unit].filter(Boolean).join(' / ')
    return sub ? `${item.species}\n${sub}` : item.species
  })
  chart.setOption(
    {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params) => {
          const item = items[params[0].dataIndex]
          const head = `${item.species} ${item.spec || ''}${item.unit ? ` / ${item.unit}` : ''}`
          const rows = params.map(
            (param) => `${param.marker}${param.seriesName}：${money(param.value)} 元`,
          )
          return [head, ...rows].join('<br/>')
        },
      },
      legend: {
        data: suppliers,
        type: 'scroll',
        top: 0,
        itemWidth: 10,
        itemHeight: 10,
        textStyle: { fontSize: 11, color: MUTED },
        pageTextStyle: { fontSize: 10 },
      },
      grid: { left: 12, right: 64, top: 38, bottom: 8, containLabel: true },
      xAxis: {
        type: 'value',
        axisLabel: axisValueStyle,
        splitLine: { lineStyle: { color: GRID_LINE } },
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: labels,
        axisTick: { show: false },
        axisLine: { show: false },
        axisLabel: {
          color: INK,
          fontSize: 11,
          interval: 0,
          width: 170,
          overflow: 'break',
          lineHeight: 14,
        },
      },
      series: suppliers.map((name) => ({
        name,
        type: 'bar',
        barMaxWidth: 12,
        barGap: '20%',
        data: items.map(
          (item) =>
            item.suppliers.find((supplier) => supplier.supplier_name === name)?.unit_price ?? null,
        ),
        itemStyle: { color: colorOf(name), borderRadius: [0, 3, 3, 0] },
        label: {
          show: true,
          position: 'right',
          fontSize: 10,
          color: MUTED,
          formatter: ({ value }) => money(value),
        },
      })),
    },
    true,
  )
}

function renderDimensions(data) {
  const el = dimensionEl.value
  if (!el) return
  const list = data?.suppliers ?? data?.scores ?? []
  const chart = getChart(el, 'dimension')
  if (!chart) return
  if (list.length === 0) {
    chart.clear()
    return
  }
  const names = list.map((item) => item.supplier_name)
  chart.setOption(
    {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        valueFormatter: (value) => `${value} 分`,
      },
      legend: {
        data: names,
        type: 'scroll',
        top: 0,
        itemWidth: 10,
        itemHeight: 10,
        textStyle: { fontSize: 11, color: MUTED },
        pageTextStyle: { fontSize: 10 },
      },
      grid: { left: 12, right: 48, top: 38, bottom: 8, containLabel: true },
      xAxis: {
        type: 'value',
        max: 100,
        axisLabel: { color: MUTED, fontSize: 11 },
        splitLine: { lineStyle: { color: GRID_LINE } },
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: DIMENSIONS.map((dimension) => dimension.name),
        axisTick: { show: false },
        axisLine: { show: false },
        axisLabel: { color: INK, fontSize: 12 },
      },
      series: names.map((name) => {
        const row = list.find((item) => item.supplier_name === name)
        return {
          name,
          type: 'bar',
          barMaxWidth: 14,
          barGap: '20%',
          data: DIMENSIONS.map(
            (dimension) => Math.round(Number(row?.[dimension.key] ?? 0) * 1000) / 10,
          ),
          itemStyle: { color: colorOf(name), borderRadius: [0, 3, 3, 0] },
          label: {
            show: true,
            position: 'right',
            fontSize: 10,
            color: MUTED,
            formatter: ({ value }) => `${value}`,
          },
        }
      }),
    },
    true,
  )
}

function renderAll(data) {
  renderBar(data)
  renderMaterialPrices(data)
  renderDimensions(data)
}

function observeContainers() {
  if (typeof ResizeObserver === 'undefined') return
  const entries = [
    [barEl.value, 'bar'],
    [materialEl.value, 'material'],
    [dimensionEl.value, 'dimension'],
  ]
  entries.forEach(([el, key]) => {
    if (!el) return
    const observer = new ResizeObserver(() => {
      if (!el.clientWidth) return
      const chart = charts[key]
      if (chart) {
        chart.resize()
      } else {
        // 首次拿到有效宽度后再初始化画布
        renderAll(props.data)
      }
    })
    observer.observe(el)
    observers.push(observer)
  })
}

onMounted(async () => {
  await nextTick()
  renderAll(props.data)
  observeContainers()
  window.addEventListener('resize', resizeCharts)
})

watch(
  () => props.data,
  (newData) => {
    renderAll(newData)
  },
)

function resizeCharts() {
  Object.values(charts).forEach((chart) => chart?.resize())
}

onBeforeUnmount(() => {
  observers.forEach((observer) => observer.disconnect())
  observers.length = 0
  window.removeEventListener('resize', resizeCharts)
  Object.keys(charts).forEach((key) => {
    charts[key]?.dispose()
    charts[key] = null
  })
})
</script>

<style scoped>
.chart {
  width: 100%;
  height: 220px;
}

.chart-section {
  margin-bottom: 8px;
}
.chart-section + .chart-section {
  margin-top: 20px;
}
.section-title {
  margin: 0 0 10px;
  color: var(--ink);
  font-weight: 600;
}
.chart + .el-table {
  margin-top: 8px;
}
</style>
