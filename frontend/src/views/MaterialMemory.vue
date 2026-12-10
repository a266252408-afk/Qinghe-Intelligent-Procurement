<template>
  <div class="page">
    <PageHeader title="长期材料记忆" subtitle="历史报价与成交记录，询价与比价时自动参考">
      <template #actions>
        <button class="btn" type="button" @click="$router.push('/quotes')">去报价管理上传</button>
        <button class="btn primary" type="button" :disabled="loading" @click="loadRecords">
          刷新
        </button>
      </template>
    </PageHeader>

    <div class="filters">
      <select v-model="filters.project_id" class="select">
        <option value="">全部项目</option>
        <option v-for="project in projects" :key="project.project_id" :value="project.project_id">
          {{ project.name }}
        </option>
      </select>
      <input v-model.trim="filters.supplier_name" class="input" placeholder="供应商名称" />
      <input v-model.trim="filters.material_name" class="input" placeholder="材料名称" />
      <select v-model="period" class="select period-select">
        <option value="half">近半年</option>
        <option value="year">近一年</option>
        <option value="all">全部</option>
      </select>
      <button class="btn ghost" type="button" :disabled="!hasFilter" @click="resetFilters">
        重置
      </button>
    </div>

    <div class="card">
      <div class="card-h">
        <h3>材料历史明细</h3>
        <div class="card-actions">
          <label class="toggle">
            <input v-model="showAllColumns" type="checkbox" />
            显示全部字段
          </label>
          <span class="tag grey">{{ filteredRecords.length }} 条</span>
        </div>
      </div>
      <el-table v-loading="loading" :data="filteredRecords" style="width: 100%">
        <el-table-column label="项目" min-width="130" show-overflow-tooltip>
          <template #default="{ row }">{{ row.project_name || '-' }}</template>
        </el-table-column>
        <el-table-column label="供应商" min-width="140">
          <template #default="{ row }">
            <b>{{ row.supplier_name || '-' }}</b>
          </template>
        </el-table-column>
        <el-table-column prop="material_name" label="材料" min-width="130" />
        <el-table-column label="规格" min-width="140">
          <template #default="{ row }">
            <span class="cell-muted">{{ row.spec || '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="数量" width="110" align="right">
          <template #default="{ row }">
            <span class="num">{{ quantityText(row) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="报价" width="120" align="right">
          <template #default="{ row }">
            <span class="num">{{ formatCurrency(row.quote_price) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="成交价" width="120" align="right">
          <template #default="{ row }">
            <b
              v-if="row.final_price !== null && row.final_price !== undefined"
              class="num final-price"
            >
              {{ formatCurrency(row.final_price) }}
            </b>
            <span v-else class="cell-muted">未成交</span>
          </template>
        </el-table-column>
        <el-table-column label="交货天数" width="100" align="right">
          <template #default="{ row }">
            <span class="num">{{
              row.delivery_days != null ? `${row.delivery_days} 天` : '-'
            }}</span>
          </template>
        </el-table-column>
        <el-table-column label="有效期至" width="110">
          <template #default="{ row }">
            <span class="cell-muted">{{ formatDateOnly(row.valid_until) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="收货状态" width="110">
          <template #default="{ row }">
            <span
              v-if="row.receipt_status"
              class="tag"
              :class="receiptStatusTag(row.receipt_status)"
            >
              {{ receiptStatusLabel(row.receipt_status) }}
            </span>
            <span v-else class="cell-muted">-</span>
          </template>
        </el-table-column>

        <template v-if="showAllColumns">
          <el-table-column prop="unit" label="单位" width="80" />
          <el-table-column label="报价总价" width="120" align="right">
            <template #default="{ row }">
              <span class="num">{{ formatCurrency(row.total_price) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="报价日期" width="110">
            <template #default="{ row }">
              <span class="cell-muted">{{
                formatDateOnly(row.quote_date, { withYear: true })
              }}</span>
            </template>
          </el-table-column>
          <el-table-column label="下单时间" width="120">
            <template #default="{ row }">
              <span class="cell-muted">{{ formatDate(row.ordered_at, { assumeUtc: true }) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="货到时间" width="120">
            <template #default="{ row }">
              <span class="cell-muted">{{ formatDate(row.arrived_at) }}</span>
            </template>
          </el-table-column>
          <el-table-column
            prop="payment_terms"
            label="付款条件"
            min-width="120"
            show-overflow-tooltip
          >
            <template #default="{ row }">
              <span class="cell-muted">{{ row.payment_terms || '-' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="上传人" width="110">
            <template #default="{ row }">
              <span class="cell-muted">{{ row.uploaded_by_name || row.uploaded_by || '-' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="确认人" width="110">
            <template #default="{ row }">
              <span class="cell-muted">{{ row.confirmed_by_name || row.confirmed_by || '-' }}</span>
            </template>
          </el-table-column>
          <el-table-column
            prop="source_file"
            label="来源文件"
            min-width="200"
            show-overflow-tooltip
          />
        </template>

        <template #empty>
          <div class="empty">没有匹配的材料记录</div>
        </template>
      </el-table>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { knowledgeApi } from '@/api/knowledge'
import { useProjectStore } from '@/stores/project'
import { receiptStatusLabel, receiptStatusTag } from '@/constants/status'
import { formatCurrency, formatDate, formatDateOnly, formatNumber } from '@/utils/format'
import PageHeader from '@/components/PageHeader.vue'

const projectStore = useProjectStore()
const records = ref([])
const loading = ref(false)
const period = ref('all')
const showAllColumns = ref(false)
const filters = reactive({ project_id: '', supplier_name: '', material_name: '' })

const projects = computed(() => projectStore.projects)
const hasFilter = computed(
  () =>
    Boolean(filters.project_id) ||
    Boolean(filters.supplier_name) ||
    Boolean(filters.material_name) ||
    period.value !== 'all',
)

onMounted(async () => {
  await projectStore.load().catch(() => {})
  await loadRecords()
})

async function loadRecords() {
  loading.value = true
  try {
    records.value = await knowledgeApi.history({})
  } catch {
    records.value = []
  } finally {
    loading.value = false
  }
}

function quantityText(row) {
  if (row.quantity === null || row.quantity === undefined) return '-'
  return `${formatNumber(row.quantity)}${row.unit ? ` ${row.unit}` : ''}`
}

function periodCutoff() {
  if (period.value === 'all') return null
  const date = new Date()
  date.setMonth(date.getMonth() - (period.value === 'half' ? 6 : 12))
  return date
}

const filteredRecords = computed(() => {
  const cutoff = periodCutoff()
  return records.value.filter((row) => {
    if (filters.project_id && row.project_id !== filters.project_id) return false
    if (
      filters.supplier_name &&
      !(row.supplier_name || '').toLowerCase().includes(filters.supplier_name.toLowerCase())
    ) {
      return false
    }
    if (
      filters.material_name &&
      !(row.material_name || '').toLowerCase().includes(filters.material_name.toLowerCase())
    ) {
      return false
    }
    if (cutoff && row.quote_date) {
      const date = new Date(row.quote_date)
      if (!Number.isNaN(date.getTime()) && date < cutoff) return false
    }
    return true
  })
})

function resetFilters() {
  filters.project_id = ''
  filters.supplier_name = ''
  filters.material_name = ''
  period.value = 'all'
}
</script>

<style scoped>
.period-select {
  width: 120px;
}

.card-actions {
  display: flex;
  align-items: center;
  gap: 14px;
}

.toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--muted);
  cursor: pointer;
}

.toggle input {
  accent-color: var(--forest-2);
}

.final-price {
  color: var(--forest-2);
}
</style>
