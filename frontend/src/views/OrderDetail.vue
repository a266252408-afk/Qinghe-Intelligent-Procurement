<template>
  <div class="page" v-loading="loading">
    <PageHeader :title="pageTitle" :subtitle="subtitle">
      <template #actions>
        <button class="btn ghost" type="button" @click="$router.back()">← 返回列表</button>
        <button v-if="isDraft" class="btn" type="button" @click="handleSaveOrder">保存</button>
        <button v-if="isDraft" class="btn amber" type="button" @click="handleSubmit">
          提交下单申请
        </button>
        <el-dropdown v-if="canGenerateInquiry" @command="handleInquiry">
          <button class="btn" type="button">生成询价单 ▾</button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item
                v-for="template in templates"
                :key="template.template_id"
                :command="template.template_id"
              >
                {{ template.name }}
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </template>
    </PageHeader>

    <template v-if="order">
      <div class="card info-card">
        <div class="card-b">
          <div class="info-grid">
            <div>
              <div class="k">采购单名称</div>
              <div class="v">{{ order.name || `采购单 #${order.order_id}` }}</div>
            </div>
            <div>
              <div class="k">所属项目</div>
              <div class="v">{{ order.project_name }}</div>
            </div>
            <div>
              <div class="k">状态</div>
              <div class="v">
                <span class="tag" :class="orderStatusTag(order.status)">
                  {{ orderStatusLabel(order.status) }}
                </span>
              </div>
            </div>
            <div>
              <div class="k">创建人 / 时间</div>
              <div class="v">
                {{ creatorText }} · {{ formatDate(order.created_at, { assumeUtc: true }) }}
              </div>
            </div>
          </div>

          <div v-if="isDraft" class="draft-fields">
            <div class="field">
              <label>采购单名称</label>
              <el-input
                v-model="orderForm.name"
                maxlength="120"
                show-word-limit
                placeholder="自定义名称"
              />
            </div>
            <div class="field">
              <label>备注</label>
              <el-input v-model="orderForm.remark" placeholder="香樟需带土球、交货时间等" />
            </div>
          </div>
          <div v-else class="field remark-field">
            <label>备注</label>
            <div class="remark-text">{{ order.remark || '无' }}</div>
          </div>
        </div>
      </div>

      <div class="split">
        <div class="card">
          <div class="card-h">
            <h3>采购明细</h3>
            <div v-if="isDraft && supplierOptions.length" class="detail-actions">
              <select v-model="bulkSupplierId" class="select bulk-select">
                <option value="">一键选择供应商</option>
                <option
                  v-for="option in bulkSupplierOptions"
                  :key="option.supplier_name"
                  :value="option.supplier_name"
                >
                  {{ option.supplier_name }}
                </option>
              </select>
              <button
                class="btn sm"
                type="button"
                :disabled="!bulkSupplierId"
                @click="applyBulkSupplier"
              >
                批量应用
              </button>
            </div>
          </div>
          <div class="table-wrap">
            <OrderItems
              v-model:items="editableItems"
              :editable="isDraft"
              :supplier-options="supplierOptions"
            />
          </div>
          <div class="detail-foot">
            <span class="cell-muted">共 {{ totalItems }} 项</span>
            <span>
              合计
              <b class="num">{{ formatCurrency(localTotal) }}</b>
            </span>
          </div>
        </div>

        <div class="card">
          <div class="card-h">
            <h3>供应商比价</h3>
            <span v-if="topSupplier" class="tag green">AI 建议：{{ topSupplier }}</span>
          </div>
          <div class="card-b">
            <div v-if="compareRows.length === 0" class="empty small-empty">
              上传供应商报价后可在此查看比价
            </div>
            <div v-for="row in compareRows" :key="row.supplier_name" class="supplier-row">
              <div class="top">
                <b>{{ row.supplier_name }}</b>
                <span v-if="row.score !== null" class="num score-text">综合 {{ row.score }}</span>
              </div>
              <div v-if="row.score !== null" class="score-bar">
                <i :style="{ width: `${row.score}%` }" />
              </div>
              <div class="cell-muted summary">{{ row.summary }}</div>
            </div>

            <div v-if="compareRows.length" class="compare-actions">
              <button
                class="btn sm primary"
                type="button"
                :disabled="comparing"
                @click="loadCompare"
              >
                {{ comparing ? '分析中…' : compareResult ? '重新比价' : 'AI 综合比价' }}
              </button>
            </div>

            <p v-if="compareResult" class="ai-suggestion">{{ compareResult.ai_suggestion }}</p>
            <p class="score-weights">评分权重：价格 40% · 历史 30% · 交期 20% · 付款 10%</p>
          </div>
        </div>
      </div>
    </template>

    <div v-else-if="!loading" class="empty">采购单不存在或已被删除</div>

    <el-dialog v-model="inquiryDialogVisible" title="询价单已生成" width="720px" destroy-on-close>
      <template v-if="inquiryResult">
        <div class="inquiry-summary">
          <div><span>模板</span>{{ inquiryResult.template_name }}</div>
          <div><span>文件</span>{{ inquiryResult.filename }}</div>
          <div><span>采购项</span>{{ inquiryResult.preview_items.length }} 项预览</div>
        </div>
        <el-table :data="inquiryResult.preview_items" max-height="320">
          <el-table-column type="index" label="序号" width="70" />
          <el-table-column prop="species" label="品种" min-width="160" />
          <el-table-column prop="spec" label="规格" min-width="130" />
          <el-table-column prop="quantity" label="数量" width="100" />
          <el-table-column prop="unit" label="单位" width="90" />
        </el-table>
      </template>
      <template #footer>
        <button class="btn" type="button" @click="inquiryDialogVisible = false">关闭</button>
        <button
          class="btn primary"
          type="button"
          :disabled="downloadLoading"
          @click="handleDownloadInquiry"
        >
          {{ downloadLoading ? '下载中…' : '下载询价单' }}
        </button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useOrderStore } from '@/stores/order'
import { useAuthStore } from '@/stores/auth'
import { ordersApi } from '@/api/orders'
import { quotesApi } from '@/api/quotes'
import { orderStatusLabel, orderStatusTag } from '@/constants/status'
import { formatCurrency, formatDate } from '@/utils/format'
import PageHeader from '@/components/PageHeader.vue'
import OrderItems from '@/components/order/OrderItems.vue'

const route = useRoute()
const orderStore = useOrderStore()
const authStore = useAuthStore()

const loading = ref(false)
const templates = ref([])
const editableItems = ref([])
const supplierOptions = ref([])
const bulkSupplierId = ref('')
const inquiryResult = ref(null)
const inquiryDialogVisible = ref(false)
const downloadLoading = ref(false)
const orderForm = reactive({ name: '', remark: '' })
const quotes = ref([])
const compareResult = ref(null)
const comparing = ref(false)

const order = computed(() => orderStore.currentOrder)
const isDraft = computed(() => order.value?.status === 'draft')
const canGenerateInquiry = computed(() => (order.value?.items?.length ?? 0) > 0)
const pageTitle = computed(() =>
  order.value ? `采购单 #${order.value.order_id}` : `采购单 #${route.params.id}`,
)
const subtitle = computed(() => {
  if (!order.value) return ''
  return `${order.value.project_name}${order.value.name ? ` · ${order.value.name}` : ''}`
})
const creatorText = computed(() => {
  if (!order.value) return '-'
  return String(order.value.creator_id) === String(authStore.userId)
    ? authStore.username || '我'
    : `成员 #${order.value.creator_id}`
})

const bulkSupplierOptions = computed(() =>
  dedupeBy(
    supplierOptions.value.flatMap((item) => item.suppliers),
    'supplier_name',
  ),
)

const totalItems = computed(() => editableItems.value.length)
const localTotal = computed(() =>
  editableItems.value.reduce((sum, row) => {
    const amount =
      row.total_price ??
      (row.final_price != null
        ? Number(row.quantity || 0) * Number(row.final_price)
        : row.unit_price != null
          ? Number(row.quantity || 0) * Number(row.unit_price)
          : 0)
    return sum + Number(amount || 0)
  }, 0),
)

const compareRows = computed(() => {
  const map = new Map()
  for (const quote of quotes.value) {
    const name = quote.supplier_name || '未命名供应商'
    const row = map.get(name) || {
      supplier_name: name,
      itemCount: 0,
      minPrice: null,
      deliveryDays: null,
      paymentTerms: '',
    }
    for (const item of quote.items ?? []) {
      row.itemCount += 1
      const price = item.final_price ?? item.unit_price
      if (price !== null && price !== undefined) {
        const num = Number(price)
        if (row.minPrice === null || num < row.minPrice) row.minPrice = num
      }
      if (row.deliveryDays === null && item.delivery_days != null) {
        row.deliveryDays = item.delivery_days
      }
      if (!row.paymentTerms && item.payment_terms) row.paymentTerms = item.payment_terms
    }
    map.set(name, row)
  }
  return [...map.values()].map((row) => ({
    ...row,
    score: scoreFor(row.supplier_name),
    summary: [
      `${row.itemCount} 项`,
      row.minPrice !== null ? `最低单价 ${formatCurrency(row.minPrice)}` : '未记录单价',
      row.deliveryDays !== null ? `交货 ${row.deliveryDays} 天` : '',
      row.paymentTerms || '',
    ]
      .filter(Boolean)
      .join(' · '),
  }))
})

const scoreFor = (supplierName) => {
  const score = compareResult.value?.suppliers?.find(
    (item) => item.supplier_name === supplierName,
  )?.total_score
  return score === null || score === undefined ? null : Math.round(Number(score) * 100)
}

const topSupplier = computed(() => compareResult.value?.suppliers?.[0]?.supplier_name || '')

onMounted(async () => {
  loading.value = true
  try {
    await orderStore.fetchOrder(route.params.id)
    resetEditableItems()
    orderForm.name = order.value?.name ?? ''
    orderForm.remark = order.value?.remark ?? ''
    await loadSupplierOptions()
    templates.value = await ordersApi.inquiryTemplates().catch(() => [])
    await loadQuotes()
  } catch {
    // 加载失败由 axios 拦截器统一提示
  } finally {
    loading.value = false
  }
})

function dedupeBy(list, key) {
  return [...new Map(list.map((item) => [item[key], item])).values()]
}

function resetEditableItems() {
  editableItems.value = JSON.parse(JSON.stringify(order.value?.items ?? []))
}

async function loadSupplierOptions() {
  try {
    supplierOptions.value = await ordersApi.supplierOptions(route.params.id)
  } catch {
    supplierOptions.value = []
  }
}

async function loadQuotes() {
  try {
    quotes.value = await quotesApi.list({ order_id: order.value?.order_id })
  } catch {
    quotes.value = []
  }
}

async function loadCompare() {
  if (!order.value || quotes.value.length === 0) return
  comparing.value = true
  try {
    compareResult.value = await ordersApi.compare(order.value.order_id, [])
  } catch {
    // 比价失败由 axios 拦截器统一提示
  } finally {
    comparing.value = false
  }
}

async function handleSaveOrder() {
  if (!order.value) return
  loading.value = true
  try {
    await orderStore.updateOrder(order.value.order_id, {
      name: orderForm.name.trim(),
      remark: orderForm.remark.trim(),
    })
    ElMessage.success('采购单基本信息已保存')
  } catch {
    // 保存失败由 axios 拦截器统一提示
  } finally {
    loading.value = false
  }
}

async function handleSaveItems() {
  const valid = editableItems.value.every((item) => item.species && item.quantity > 0 && item.unit)
  if (!valid) {
    ElMessage.warning('请完整填写每行的品种、数量和单位')
    return false
  }
  loading.value = true
  try {
    await orderStore.saveItems(order.value.order_id, editableItems.value)
    await orderStore.fetchOrder(route.params.id)
    resetEditableItems()
    await loadSupplierOptions()
    ElMessage.success('保存成功')
    return true
  } catch {
    return false
  } finally {
    loading.value = false
  }
}

async function handleSubmit() {
  if (editableItems.value.length === 0) {
    ElMessage.warning('请先添加采购项')
    return
  }
  try {
    await ElMessageBox.confirm('确认提交审批？提交后不可修改。', '提交确认', { type: 'warning' })
  } catch {
    return
  }

  const saved = await handleSaveItems()
  if (!saved) return

  loading.value = true
  try {
    await orderStore.submitOrder(order.value.order_id)
    ElMessage.success('已提交审批')
  } catch {
    // 提交失败由 axios 拦截器统一提示
  } finally {
    loading.value = false
  }
}

function applyBulkSupplier() {
  editableItems.value.forEach((row) => {
    const options =
      supplierOptions.value.find((item) => item.item_id === row.item_id)?.suppliers ?? []
    const option = options.find((item) => item.supplier_name === bulkSupplierId.value)
    if (!option) return
    row.supplier_quote_item_id = option.quote_item_id
    row.supplier_name = option.supplier_name
    row.supplier_quote_price = option.unit_price
    row.final_price = option.unit_price
    row.total_price =
      row.quantity && option.unit_price ? Number(row.quantity) * Number(option.unit_price) : null
  })
  ElMessage.success('已为可匹配材料选择供应商并带入成交价')
}

async function handleInquiry(templateId) {
  loading.value = true
  try {
    const data = await ordersApi.generateInquiry(order.value.order_id, templateId)
    inquiryResult.value = data
    inquiryDialogVisible.value = true
    ElMessage.success('询价单已生成，请确认预览后下载')
  } catch {
    // 生成失败由 axios 拦截器统一提示
  } finally {
    loading.value = false
  }
}

async function handleDownloadInquiry() {
  if (!inquiryResult.value) return
  downloadLoading.value = true
  try {
    const blob = await ordersApi.downloadInquiry(order.value.order_id)
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = inquiryResult.value.filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    ElMessage.success('询价单下载已开始')
  } catch {
    // 下载失败由 axios 拦截器统一提示
  } finally {
    downloadLoading.value = false
  }
}
</script>

<style scoped>
.page > * {
  flex-shrink: 0;
}

.info-card {
  margin-bottom: 16px;
}

.draft-fields {
  display: grid;
  grid-template-columns: 1fr 1.4fr;
  gap: 16px;
  margin-top: 16px;
}

.remark-field {
  margin-top: 16px;
}

.remark-text {
  font-size: 13px;
  color: var(--muted);
  line-height: 1.7;
}

.detail-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}

.bulk-select {
  width: 170px;
  height: 30px;
  font-size: 12px;
}

.table-wrap {
  overflow-x: auto;
}

.detail-foot {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 26px;
  padding: 14px 18px;
  border-top: 1px solid var(--line-2);
  background: #f8fbfa;
  color: var(--muted);
  font-size: 13px;
}

.detail-foot b {
  font-family: var(--serif);
  font-size: 20px;
  color: var(--ink);
}

.small-empty {
  padding: 22px 0;
}

.score-text {
  font-weight: 700;
}

.summary {
  margin-top: 6px;
}

.compare-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}

.ai-suggestion {
  margin-top: 12px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--muted);
  background: var(--leaf-soft);
  border-radius: 8px;
  padding: 10px 12px;
}

.score-weights {
  margin-top: 12px;
  font-size: 12px;
  color: var(--muted);
  line-height: 1.7;
}

.inquiry-summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 16px;
  padding: 12px;
  background: var(--paper);
}

.inquiry-summary div {
  min-width: 0;
  overflow-wrap: anywhere;
}

.inquiry-summary span {
  display: block;
  margin-bottom: 4px;
  color: var(--muted-2);
  font-size: 12px;
}

@media (max-width: 760px) {
  .draft-fields {
    grid-template-columns: 1fr;
  }

  .detail-foot {
    gap: 14px;
    flex-wrap: wrap;
  }
}
</style>
