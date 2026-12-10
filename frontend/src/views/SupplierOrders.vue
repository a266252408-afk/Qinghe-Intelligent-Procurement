<template>
  <div class="page">
    <PageHeader title="下单管理" subtitle="审批通过后的供应商订单，可预览并下载下单明细">
      <template #actions>
        <button class="btn" type="button" :disabled="loading" @click="loadOrders">刷新</button>
      </template>
    </PageHeader>

    <div class="card">
      <el-table
        v-loading="loading"
        :data="supplierOrders"
        style="width: 100%"
        @row-click="openDetail"
      >
        <el-table-column label="项目" prop="project_name" min-width="160" />
        <el-table-column label="采购单" min-width="190">
          <template #default="{ row }">
            <span class="row-link" @click.stop="openDetail(row)">
              #{{ row.purchase_order_id }}
              {{ row.purchase_order_name || '未命名采购单' }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="下单项" width="100">
          <template #default="{ row }">
            <span class="num">{{ row.items?.length ?? 0 }} 项</span>
          </template>
        </el-table-column>
        <el-table-column label="下单时间" width="120">
          <template #default="{ row }">
            <span class="cell-muted">{{ formatDate(row.ordered_at, { assumeUtc: true }) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="240" align="right" fixed="right">
          <template #default="{ row }">
            <button class="btn sm" type="button" @click.stop="openDetail(row)">预览明细</button>
            <button class="btn sm primary" type="button" @click.stop="download(row, 'xlsx')">
              下载
            </button>
            <button
              v-if="isOwner"
              class="btn sm ghost"
              type="button"
              title="删除下单记录"
              @click.stop="removeOrder(row)"
            >
              删除
            </button>
          </template>
        </el-table-column>
        <template #empty>
          <div class="empty">暂无已审批下单记录</div>
        </template>
      </el-table>
    </div>

    <el-dialog
      v-model="detailVisible"
      title="下单明细预览"
      width="min(1100px, 95vw)"
      destroy-on-close
    >
      <template v-if="selectedOrder">
        <div class="detail-summary">
          <span>
            {{ selectedOrder.project_name }} /
            {{ selectedOrder.purchase_order_name || `采购单 #${selectedOrder.purchase_order_id}` }}
          </span>
          <span>下单时间：{{ formatDate(selectedOrder.ordered_at, { assumeUtc: true }) }}</span>
        </div>
        <el-table :data="selectedOrder.items" max-height="460">
          <el-table-column prop="species" label="品种" min-width="140" />
          <el-table-column prop="spec" label="规格" min-width="150" />
          <el-table-column prop="quantity" label="数量" width="90" />
          <el-table-column prop="unit" label="单位" width="75" />
          <el-table-column prop="supplier_name" label="供应商" min-width="140" />
          <el-table-column label="供应商报价" width="120">
            <template #default="{ row }">{{ formatCurrency(row.supplier_quote_price) }}</template>
          </el-table-column>
          <el-table-column label="成交价" width="110">
            <template #default="{ row }">{{ formatCurrency(row.final_price) }}</template>
          </el-table-column>
          <el-table-column label="总价" width="120">
            <template #default="{ row }">
              <b class="num">{{ formatCurrency(row.total_price) }}</b>
            </template>
          </el-table-column>
          <el-table-column label="下载" width="160" fixed="right">
            <template #default="{ row }">
              <button
                class="btn sm"
                type="button"
                @click="download(selectedOrder, 'csv', row.item_id)"
              >
                CSV
              </button>
              <button
                class="btn sm primary"
                type="button"
                @click="download(selectedOrder, 'xlsx', row.item_id)"
              >
                Excel
              </button>
            </template>
          </el-table-column>
        </el-table>
      </template>
      <template #footer>
        <button class="btn" type="button" @click="detailVisible = false">关闭</button>
        <button class="btn primary" type="button" @click="download(selectedOrder, 'xlsx')">
          下载全部
        </button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { ordersApi } from '@/api/orders'
import { formatCurrency, formatDate } from '@/utils/format'
import PageHeader from '@/components/PageHeader.vue'

const supplierOrders = ref([])
const selectedOrder = ref(null)
const detailVisible = ref(false)
const loading = ref(false)
const authStore = useAuthStore()
const isOwner = computed(() => authStore.role === 'owner')

onMounted(loadOrders)

async function loadOrders() {
  loading.value = true
  try {
    supplierOrders.value = await ordersApi.supplierOrders()
  } catch {
    supplierOrders.value = []
  } finally {
    loading.value = false
  }
}

function openDetail(row) {
  selectedOrder.value = row
  detailVisible.value = true
}

async function download(row, fileFormat, itemId) {
  if (!row) return
  try {
    const blob = await ordersApi.supplierOrderDownload(row.supplier_order_id, fileFormat, itemId)
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `下单_${row.purchase_order_id}${itemId ? `_明细_${itemId}` : ''}.${fileFormat}`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    ElMessage.success('文件下载已开始')
  } catch {
    // 请求拦截器负责展示接口错误
  }
}

async function removeOrder(row) {
  try {
    await ElMessageBox.confirm(
      `确认删除下单记录 #${row.supplier_order_id}？收货单也会删除，长期材料历史保留。`,
      '删除确认',
      { type: 'warning' },
    )
  } catch {
    return
  }
  try {
    await ordersApi.removeSupplierOrder(row.supplier_order_id)
    if (selectedOrder.value?.supplier_order_id === row.supplier_order_id) {
      detailVisible.value = false
    }
    await loadOrders()
    ElMessage.success('下单记录已删除')
  } catch {
    // 删除失败由 axios 拦截器统一提示
  }
}
</script>

<style scoped>
.detail-summary {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
  color: var(--muted);
  font-size: 13px;
}

@media (max-width: 700px) {
  .detail-summary {
    flex-direction: column;
  }
}
</style>
