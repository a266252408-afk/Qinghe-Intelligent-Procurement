<template>
  <div class="page">
    <PageHeader title="收货管理" subtitle="登记货到时间并确认收货，材料自动进入长期记忆">
      <template #actions>
        <button class="btn" type="button" :disabled="loading" @click="loadReceipts">刷新</button>
      </template>
    </PageHeader>

    <div class="card">
      <el-table v-loading="loading" :data="receipts" style="width: 100%" @row-click="openDetail">
        <el-table-column label="项目" prop="project_name" min-width="170" />
        <el-table-column label="下单记录" width="110">
          <template #default="{ row }">
            <span class="num">#{{ row.supplier_order_id }}</span>
          </template>
        </el-table-column>
        <el-table-column label="收货项" width="100">
          <template #default="{ row }">
            <span class="num">{{ row.items?.length ?? 0 }} 项</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="110">
          <template #default="{ row }">
            <span class="tag" :class="receiptStatusTag(row.status)">
              {{ receiptStatusLabel(row.status) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="确认时间" width="120">
          <template #default="{ row }">
            <span class="cell-muted">{{ formatDate(row.confirmed_at, { assumeUtc: true }) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="250" align="right" fixed="right">
          <template #default="{ row }">
            <button class="btn sm" type="button" @click.stop="openDetail(row)">登记收货</button>
            <button
              v-if="row.status !== 'received'"
              class="btn sm primary"
              type="button"
              @click.stop="quickConfirm(row)"
            >
              一键确认
            </button>
            <button
              v-if="isOwner"
              class="btn sm ghost"
              type="button"
              title="删除收货单"
              @click.stop="removeReceipt(row)"
            >
              删除
            </button>
          </template>
        </el-table-column>
        <template #empty>
          <div class="empty">暂无待收货记录</div>
        </template>
      </el-table>
    </div>

    <el-dialog
      v-model="detailVisible"
      title="收货单明细"
      width="min(1100px, 95vw)"
      destroy-on-close
    >
      <template v-if="selectedReceipt">
        <div class="detail-summary">
          <span>
            {{ selectedReceipt.project_name }} / 下单记录 #{{ selectedReceipt.supplier_order_id }}
          </span>
          <span>已确认 {{ receivedCount }}/{{ selectedReceipt.items.length }} 项</span>
        </div>
        <el-table :data="selectedReceipt.items" max-height="460">
          <el-table-column prop="species" label="品种" min-width="140" />
          <el-table-column prop="spec" label="规格" min-width="150" />
          <el-table-column prop="quantity" label="数量" width="90" />
          <el-table-column prop="unit" label="单位" width="75" />
          <el-table-column prop="supplier_name" label="供应商" min-width="140" />
          <el-table-column label="成交价" width="110">
            <template #default="{ row }">{{ formatCurrency(row.final_price) }}</template>
          </el-table-column>
          <el-table-column label="货到时间" width="200">
            <template #default="{ row }">
              <el-date-picker
                v-model="row.arrived_at"
                type="datetime"
                value-format="YYYY-MM-DDTHH:mm:ss"
                placeholder="选择时间"
                size="small"
                style="width: 170px"
              />
            </template>
          </el-table-column>
          <el-table-column label="确认" width="80">
            <template #default="{ row }">
              <el-checkbox v-model="row.is_received" :disabled="row.is_received" />
            </template>
          </el-table-column>
        </el-table>
      </template>
      <template #footer>
        <button class="btn" type="button" @click="detailVisible = false">关闭</button>
        <button class="btn" type="button" :disabled="saving" @click="fillArrivalTimes">
          一键填写货到时间
        </button>
        <button class="btn" type="button" :disabled="saving" @click="saveDetail">保存修改</button>
        <button class="btn primary" type="button" :disabled="saving" @click="confirmAll">
          一键确认收货
        </button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { receiptsApi } from '@/api/receipts'
import { receiptStatusLabel, receiptStatusTag } from '@/constants/status'
import { formatCurrency, formatDate } from '@/utils/format'
import PageHeader from '@/components/PageHeader.vue'

const receipts = ref([])
const selectedReceipt = ref(null)
const detailVisible = ref(false)
const loading = ref(false)
const saving = ref(false)
const authStore = useAuthStore()
const isOwner = computed(() => authStore.role === 'owner')
const receivedCount = computed(
  () => selectedReceipt.value?.items.filter((item) => item.is_received).length ?? 0,
)

onMounted(loadReceipts)

async function loadReceipts() {
  loading.value = true
  try {
    receipts.value = await receiptsApi.list()
  } catch {
    receipts.value = []
  } finally {
    loading.value = false
  }
}

function openDetail(row) {
  selectedReceipt.value = JSON.parse(JSON.stringify(row))
  detailVisible.value = true
}

// 当前本地时间，格式与货到时间选择器一致（YYYY-MM-DDTHH:mm:ss）
function nowLocal() {
  const pad = (n) => String(n).padStart(2, '0')
  const date = new Date()
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

function fillArrivalTimes() {
  if (!selectedReceipt.value) return
  const pending = selectedReceipt.value.items.filter((item) => !item.arrived_at)
  if (pending.length === 0) {
    ElMessage.info('所有材料均已填写货到时间')
    return
  }
  pending.forEach((item) => {
    item.arrived_at = nowLocal()
  })
  ElMessage.success(`已为 ${pending.length} 项材料填写当前时间，点击“保存修改”或“一键确认收货”生效`)
}

async function saveDetail() {
  if (!selectedReceipt.value) return
  saving.value = true
  try {
    selectedReceipt.value = await receiptsApi.update(selectedReceipt.value.receipt_id, {
      items: selectedReceipt.value.items,
    })
    await loadReceipts()
    ElMessage.success('收货信息已保存')
  } catch {
    // 保存失败由 axios 拦截器统一提示
  } finally {
    saving.value = false
  }
}

async function confirmAll() {
  if (!selectedReceipt.value) return
  try {
    await ElMessageBox.confirm('确认全部收货？确认后材料将进入长期记忆，且不可撤销。', '收货确认', {
      type: 'warning',
    })
  } catch {
    return
  }
  await doConfirm(selectedReceipt.value)
}

async function quickConfirm(row) {
  try {
    await ElMessageBox.confirm(
      `确认收货单 #${row.supplier_order_id} 的全部材料？确认后不可撤销。`,
      '收货确认',
      { type: 'warning' },
    )
  } catch {
    return
  }
  await doConfirm(JSON.parse(JSON.stringify(row)))
}

async function doConfirm(receipt) {
  saving.value = true
  try {
    // 未填写的货到时间自动补当前时间，一步完成收货
    const items = receipt.items.map((item) => ({
      ...item,
      arrived_at: item.arrived_at || nowLocal(),
    }))
    const updated = await receiptsApi.update(receipt.receipt_id, { items })
    await receiptsApi.confirm(updated.receipt_id)
    detailVisible.value = false
    await loadReceipts()
    ElMessage.success('已确认全部收货，材料已进入长期记忆')
  } catch {
    // 确认失败由 axios 拦截器统一提示
  } finally {
    saving.value = false
  }
}

async function removeReceipt(row) {
  try {
    await ElMessageBox.confirm(
      `确认删除收货单 #${row.receipt_id}？下单记录和长期材料历史会保留。`,
      '删除确认',
      { type: 'warning' },
    )
  } catch {
    return
  }
  try {
    await receiptsApi.remove(row.receipt_id)
    if (selectedReceipt.value?.receipt_id === row.receipt_id) detailVisible.value = false
    await loadReceipts()
    ElMessage.success('收货单已删除')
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
    gap: 6px;
  }
}
</style>
