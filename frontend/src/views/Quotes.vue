<template>
  <div class="page">
    <PageHeader title="报价管理" subtitle="上传供应商报价单，解析后确认入库参与比价">
      <template #actions>
        <button class="btn" type="button" @click="loadQuotes">刷新</button>
        <button class="btn primary" type="button" @click="openUpload">＋ 上传报价单</button>
      </template>
    </PageHeader>

    <div class="filters">
      <select v-model="filterProject" class="select" @change="handleProjectFilter">
        <option value="">全部项目</option>
        <option v-for="project in projects" :key="project.project_id" :value="project.project_id">
          {{ project.name }}
        </option>
      </select>
      <select v-model="filterOrder" class="select" @change="loadQuotes">
        <option value="">全部采购单</option>
        <option v-for="order in filteredOrders" :key="order.order_id" :value="order.order_id">
          {{ orderLabel(order) }}
        </option>
      </select>
      <input v-model.trim="keyword" class="input grow" placeholder="搜索供应商 / 文件名" />
    </div>

    <div v-if="comparingOrderId" class="compare-progress" role="status" aria-live="polite">
      <span class="spinner" aria-hidden="true" />
      <span>
        正在对采购单 #{{ comparingOrderId }} 做 AI
        综合比价，通常需要十几秒，完成后会自动打开对比图。
      </span>
    </div>

    <div class="card">
      <el-table v-loading="loading" :data="visibleQuotes" style="width: 100%">
        <el-table-column label="供应商" min-width="150">
          <template #default="{ row }">
            <b>{{ row.supplier_name || '未命名供应商' }}</b>
          </template>
        </el-table-column>
        <el-table-column label="采购单" width="110">
          <template #default="{ row }">
            <span class="num">#{{ row.order_id }}</span>
          </template>
        </el-table-column>
        <el-table-column label="报价项目" width="100">
          <template #default="{ row }">
            <span class="num">{{ row.items?.length ?? 0 }} 项</span>
          </template>
        </el-table-column>
        <el-table-column label="文件名" min-width="220">
          <template #default="{ row }">
            <span class="cell-muted">{{ originalName(row) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="确认时间" width="120">
          <template #default="{ row }">
            <span class="cell-muted">{{ formatDate(row.created_at, { assumeUtc: true }) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="240" align="right" fixed="right">
          <template #default="{ row }">
            <button class="btn sm" type="button" @click="selectQuote(row)">查看明细</button>
            <button
              class="btn sm"
              type="button"
              :disabled="comparingOrderId !== null || quoteCount(row.order_id) < 2"
              @click="compareQuotes(row.order_id)"
            >
              <span v-if="comparingOrderId === row.order_id" class="spinner" aria-hidden="true" />
              {{ comparingOrderId === row.order_id ? '比价中…' : '对比报价' }}
            </button>
            <button
              v-if="isOwner"
              class="btn sm ghost"
              type="button"
              title="删除报价"
              @click="removeQuote(row)"
            >
              删除
            </button>
          </template>
        </el-table-column>
        <template #empty>
          <div class="empty">暂无已确认报价，请上传供应商报价单</div>
        </template>
      </el-table>
    </div>

    <el-dialog
      :model-value="Boolean(selectedQuote)"
      :title="selectedQuote ? `${selectedQuote.supplier_name || '供应商'}报价明细` : '报价明细'"
      width="min(1200px, 95vw)"
      destroy-on-close
      @close="selectedQuote = null"
    >
      <div v-if="selectedQuote" class="detail-scroll-panel">
        <el-table :data="selectedQuote.items" max-height="460">
          <el-table-column prop="species" label="品种" min-width="140" />
          <el-table-column prop="spec" label="规格" min-width="160" />
          <el-table-column prop="quantity" label="数量" width="100" />
          <el-table-column prop="unit" label="单位" width="80" />
          <el-table-column label="供应商报价" width="120">
            <template #default="{ row }">{{ formatCurrency(row.unit_price) }}</template>
          </el-table-column>
          <el-table-column label="成交价" width="110">
            <template #default="{ row }">
              <b>{{ formatCurrency(row.final_price) }}</b>
            </template>
          </el-table-column>
          <el-table-column label="总价" width="120">
            <template #default="{ row }">
              <span class="num">{{ formatCurrency(row.total_price) }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="delivery_days" label="交货天数" width="100" />
          <el-table-column prop="payment_terms" label="付款条件" min-width="150" />
          <el-table-column label="有效期" width="110">
            <template #default="{ row }">
              <span class="cell-muted">{{ formatDateOnly(row.valid_until) }}</span>
            </template>
          </el-table-column>
        </el-table>
      </div>
      <template #footer>
        <button class="btn primary" type="button" @click="selectedQuote = null">关闭</button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="compareVisible"
      title="多供应商可视化对比"
      width="min(980px, 95vw)"
      destroy-on-close
    >
      <template v-if="compareResult">
        <div class="ai-suggestion">{{ compareResult.ai_suggestion }}</div>
        <CompareChart :data="compareResult" />
      </template>
      <template #footer>
        <button class="btn" type="button" @click="compareVisible = false">关闭</button>
      </template>
    </el-dialog>

    <el-dialog v-model="uploadVisible" title="上传供应商报价单" width="520px">
      <div class="upload-body">
        <el-upload
          drag
          :auto-upload="false"
          :show-file-list="false"
          accept=".xlsx,.csv,.txt"
          :on-change="handleUploadFileChange"
        >
          <div class="drop-inner">
            <svg
              width="26"
              height="26"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#2C7D5B"
              stroke-width="1.7"
            >
              <path d="M12 16V4" />
              <path d="m7 9 5-5 5 5" />
              <path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
            </svg>
            <b>{{ uploadForm.fileName || '点击选择或拖拽文件到此处' }}</b>
            <span>支持 xlsx / csv / txt，自动解析品种、规格、单价</span>
          </div>
        </el-upload>
        <div class="field">
          <label>供应商名称</label>
          <el-input v-model="uploadForm.supplierName" placeholder="请输入供应商名称" />
        </div>
        <div class="field">
          <label>所属采购单</label>
          <select v-model="uploadForm.orderId" class="select">
            <option :value="null" disabled>选择采购单</option>
            <option v-for="order in orders" :key="order.order_id" :value="order.order_id">
              {{ orderLabel(order) }}
            </option>
          </select>
        </div>
      </div>
      <template #footer>
        <button class="btn" type="button" @click="uploadVisible = false">取消</button>
        <button class="btn primary" type="button" :disabled="uploading" @click="submitUpload">
          {{ uploading ? '解析中…' : '上传并解析' }}
        </button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="analysisVisible"
      title="报价分析结果"
      width="min(960px, 95vw)"
      destroy-on-close
    >
      <div class="analysis-head">
        <div class="field">
          <label>供应商名称</label>
          <el-input v-model="supplierName" placeholder="请输入供应商名称" maxlength="100" />
        </div>
        <div class="field">
          <label>所属采购单</label>
          <select v-model="selectedOrderId" class="select">
            <option :value="null" disabled>选择报价所属采购单</option>
            <option v-for="order in orders" :key="order.order_id" :value="order.order_id">
              {{ orderLabel(order) }}
            </option>
          </select>
        </div>
        <div class="field">
          <label>报价日期</label>
          <el-date-picker
            v-model="quoteDate"
            type="date"
            value-format="YYYY-MM-DD"
            style="width: 100%"
          />
        </div>
      </div>
      <div class="file-line">文件：{{ quoteDraft?.original_name }}</div>
      <el-table :data="editableItems" max-height="380">
        <el-table-column label="品种" min-width="140">
          <template #default="{ row }"><el-input v-model="row.species" size="small" /></template>
        </el-table-column>
        <el-table-column label="规格" min-width="130">
          <template #default="{ row }"><el-input v-model="row.spec" size="small" /></template>
        </el-table-column>
        <el-table-column label="数量" width="120">
          <template #default="{ row }">
            <el-input-number
              v-model="row.quantity"
              :min="0"
              size="small"
              controls-position="right"
            />
          </template>
        </el-table-column>
        <el-table-column label="供应商报价" width="140">
          <template #default="{ row }">
            <el-input-number v-model="row.unit_price" :min="0" :precision="2" size="small" />
          </template>
        </el-table-column>
        <el-table-column label="成交价" width="140">
          <template #default="{ row }">
            <el-input-number v-model="row.final_price" :min="0" :precision="2" size="small" />
          </template>
        </el-table-column>
        <el-table-column label="总价（元）" width="140">
          <template #default="{ row }">
            <el-input-number v-model="row.total_price" :min="0" :precision="2" size="small" />
          </template>
        </el-table-column>
      </el-table>
      <template #footer>
        <button class="btn" type="button" @click="analysisVisible = false">取消</button>
        <button class="btn primary" type="button" :disabled="confirming" @click="confirmQuote">
          {{ confirming ? '保存中…' : '确认保存报价' }}
        </button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { useProjectStore } from '@/stores/project'
import { ordersApi } from '@/api/orders'
import { quotesApi } from '@/api/quotes'
import { orderStatusLabel } from '@/constants/status'
import { formatCurrency, formatDate, formatDateOnly, today } from '@/utils/format'
import PageHeader from '@/components/PageHeader.vue'
import CompareChart from '@/components/order/CompareChart.vue'

const authStore = useAuthStore()
const projectStore = useProjectStore()

const orders = ref([])
const quotes = ref([])
const selectedQuote = ref(null)
const compareResult = ref(null)
const compareVisible = ref(false)
const comparingOrderId = ref(null)
const selectedOrderId = ref(null)
const quoteDraft = ref(null)
const editableItems = ref([])
const supplierName = ref('')
const quoteDate = ref(today())
const analysisVisible = ref(false)
const uploadVisible = ref(false)
const uploading = ref(false)
const confirming = ref(false)
const loading = ref(false)
const filterProject = ref('')
const filterOrder = ref('')
const keyword = ref('')
const uploadForm = reactive({ fileName: '', file: null, supplierName: '', orderId: null })

const isOwner = computed(() => authStore.role === 'owner')
const projects = computed(() => projectStore.projects)
const filteredOrders = computed(() =>
  filterProject.value
    ? orders.value.filter((order) => order.project_id === filterProject.value)
    : orders.value,
)
const visibleQuotes = computed(() => {
  const term = keyword.value.toLowerCase()
  if (!term) return quotes.value
  return quotes.value.filter((quote) =>
    `${quote.supplier_name || ''} ${originalName(quote)}`.toLowerCase().includes(term),
  )
})

onMounted(async () => {
  await projectStore.load().catch(() => {})
  await loadOrders()
  await loadQuotes()
})

async function loadOrders() {
  try {
    const data = await ordersApi.list({})
    orders.value = data.items ?? []
  } catch {
    orders.value = []
  }
}

async function loadQuotes() {
  loading.value = true
  try {
    quotes.value = await quotesApi.list({
      project_id: filterProject.value || undefined,
      order_id: filterOrder.value || undefined,
    })
    selectedQuote.value = null
  } catch {
    quotes.value = []
  } finally {
    loading.value = false
  }
}

function handleProjectFilter() {
  if (
    filterOrder.value &&
    !filteredOrders.value.some((order) => order.order_id === filterOrder.value)
  ) {
    filterOrder.value = ''
  }
  loadQuotes()
}

function openUpload() {
  uploadForm.fileName = ''
  uploadForm.file = null
  uploadForm.supplierName = ''
  uploadForm.orderId = filterOrder.value || null
  uploadVisible.value = true
}

function handleUploadFileChange(uploadFile) {
  uploadForm.file = uploadFile.raw
  uploadForm.fileName = uploadFile.name
}

async function submitUpload() {
  if (!uploadForm.file) {
    ElMessage.warning('请选择报价文件')
    return
  }
  if (!uploadForm.orderId) {
    ElMessage.warning('请选择所属采购单')
    return
  }
  if (!uploadForm.supplierName.trim()) {
    ElMessage.warning('请填写供应商名称')
    return
  }
  uploading.value = true
  try {
    quoteDraft.value = await quotesApi.parse(uploadForm.orderId, uploadForm.file)
    editableItems.value = JSON.parse(JSON.stringify(quoteDraft.value.items ?? []))
    selectedOrderId.value = uploadForm.orderId
    supplierName.value = uploadForm.supplierName.trim()
    quoteDate.value = today()
    uploadVisible.value = false
    analysisVisible.value = true
  } catch {
    // 解析失败由 axios 拦截器统一提示
  } finally {
    uploading.value = false
  }
}

async function confirmQuote() {
  if (!supplierName.value.trim()) {
    ElMessage.warning('请填写供应商名称')
    return
  }
  if (!selectedOrderId.value) {
    ElMessage.warning('请选择报价所属采购单')
    return
  }
  if (
    editableItems.value.some(
      (item) => !item.species?.trim() || item.unit_price === null || item.unit_price < 0,
    )
  ) {
    ElMessage.warning('请完整填写每项品种和单价')
    return
  }
  confirming.value = true
  try {
    await quotesApi.create({
      upload_id: quoteDraft.value.upload_id,
      order_id: selectedOrderId.value,
      supplier_name: supplierName.value.trim(),
      file_path: quoteDraft.value.file_path,
      original_name: quoteDraft.value.original_name,
      quote_date: quoteDate.value,
      items: editableItems.value,
    })
    analysisVisible.value = false
    quoteDraft.value = null
    await loadQuotes()
    ElMessage.success('报价已确认并保存')
  } catch {
    // 保存失败由 axios 拦截器统一提示
  } finally {
    confirming.value = false
  }
}

async function compareQuotes(orderId) {
  if (comparingOrderId.value !== null) return
  comparingOrderId.value = orderId
  try {
    compareResult.value = await ordersApi.compare(orderId, [])
    compareVisible.value = true
  } catch {
    // 比价失败由 axios 拦截器统一提示
  } finally {
    comparingOrderId.value = null
  }
}

function selectQuote(quote) {
  selectedQuote.value = quote
}

function quoteCount(orderId) {
  return quotes.value.filter((quote) => quote.order_id === orderId).length
}

async function removeQuote(row) {
  try {
    await ElMessageBox.confirm(
      `确认删除 ${row.supplier_name || '该供应商'} 的报价记录？长期材料历史会保留。`,
      '删除确认',
      { type: 'warning' },
    )
  } catch {
    return
  }
  try {
    await quotesApi.remove(row.quote_id)
    if (selectedQuote.value?.quote_id === row.quote_id) selectedQuote.value = null
    await loadQuotes()
    ElMessage.success('报价记录已删除')
  } catch {
    // 删除失败由 axios 拦截器统一提示
  }
}

function originalName(quote) {
  return quote.original_name || quote.file_path.split(/[\\/]/).pop()
}

function orderLabel(order) {
  return `${order.name || `采购单 #${order.order_id}`}（${orderStatusLabel(order.status)}）`
}
</script>

<style scoped>
.upload-body {
  display: grid;
  gap: 14px;
}

.drop-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.drop-inner b {
  font-size: 14px;
  color: var(--ink);
  margin-top: 4px;
}

.drop-inner span {
  font-size: 12px;
  color: var(--muted-2);
}

.analysis-head {
  display: grid;
  grid-template-columns: 1fr 1.4fr 0.9fr;
  gap: 12px;
  margin-bottom: 12px;
}

.file-line {
  margin-bottom: 12px;
  color: var(--muted);
  font-size: 12px;
  overflow-wrap: anywhere;
}

.ai-suggestion {
  margin-bottom: 16px;
  padding: 10px 12px;
  border-radius: 8px;
  background: var(--leaf-soft);
  color: var(--forest-2);
  font-size: 13px;
}

.detail-scroll-panel {
  max-height: calc(100vh - 240px);
  min-height: 180px;
  overflow: auto;
}

.compare-progress {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  padding: 10px 14px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--leaf-soft);
  color: var(--deep);
  font-size: 13px;
}

.spinner {
  display: inline-block;
  width: 13px;
  height: 13px;
  border: 2px solid currentColor;
  border-top-color: transparent;
  border-radius: 50%;
  animation: compare-spin 0.7s linear infinite;
  flex: none;
}

.btn .spinner {
  margin-right: 4px;
}

@keyframes compare-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 760px) {
  .analysis-head {
    grid-template-columns: 1fr;
  }
}
</style>
