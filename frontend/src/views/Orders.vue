<template>
  <div class="page">
    <PageHeader title="采购单" subtitle="按项目与状态管理采购单草稿、审批与执行进度">
      <template #actions>
        <button class="btn" type="button" :disabled="loading" @click="load">刷新</button>
        <button class="btn primary" type="button" @click="openCreate">＋ 新建采购单</button>
      </template>
    </PageHeader>

    <div class="stats">
      <div class="card stat">
        <div class="k">全部采购单</div>
        <div class="v num">{{ stats.total }}</div>
        <div class="d">本月新增 {{ stats.monthlyCount }} 单</div>
      </div>
      <div class="card stat">
        <div class="k">待审批</div>
        <div class="v num" style="color: var(--amber)">{{ stats.pending }}</div>
        <div class="d">提交后等待管理员处理</div>
      </div>
      <div class="card stat">
        <div class="k">执行中</div>
        <div class="v num" style="color: var(--forest-2)">{{ stats.inProgress }}</div>
        <div class="d">已通过、已下单与已收货</div>
      </div>
      <div class="card stat">
        <div class="k">本月采购额</div>
        <div class="v num">{{ formatCurrency(stats.monthlyAmount) }}</div>
        <div class="d">按创建时间统计</div>
      </div>
    </div>

    <div class="filters">
      <div class="seg">
        <button
          v-for="item in ORDER_STATUS_FILTERS"
          :key="item.value"
          type="button"
          :class="{ on: statusFilter === item.value }"
          @click="statusFilter = item.value"
        >
          {{ item.label }}
        </button>
      </div>
      <select v-model="filterProject" class="select" @change="load">
        <option value="">全部项目</option>
        <option v-for="project in projects" :key="project.project_id" :value="project.project_id">
          {{ project.name }}
        </option>
      </select>
      <input v-model.trim="keyword" class="input grow" placeholder="搜索采购单名称 / 备注" />
    </div>

    <div class="card">
      <el-table v-loading="loading" :data="filteredOrders" style="width: 100%">
        <el-table-column label="采购单" min-width="190">
          <template #default="{ row }">
            <span class="row-link" @click="goDetail(row.order_id)">
              #{{ row.order_id }} {{ row.name || '未命名采购单' }}
            </span>
          </template>
        </el-table-column>
        <el-table-column
          label="所属项目"
          prop="project_name"
          min-width="150"
          show-overflow-tooltip
        />
        <el-table-column label="状态" width="110">
          <template #default="{ row }">
            <span class="tag" :class="orderStatusTag(row.status)">
              {{ orderStatusLabel(row.status) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="总金额" width="130" align="right">
          <template #default="{ row }">
            <b class="num">{{ formatCurrency(row.total_amount) }}</b>
          </template>
        </el-table-column>
        <el-table-column label="备注" min-width="170" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="cell-muted">{{ row.remark || '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" width="120">
          <template #default="{ row }">
            <span class="cell-muted">{{ formatDate(row.created_at, { assumeUtc: true }) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120" align="right" fixed="right">
          <template #default="{ row }">
            <button class="btn sm" type="button" @click="goDetail(row.order_id)">详情</button>
            <button
              v-if="isOwner"
              class="btn sm ghost"
              type="button"
              title="删除采购单"
              @click="removeOrder(row)"
            >
              删除
            </button>
          </template>
        </el-table-column>
        <template #empty>
          <div class="empty">
            <span>该条件下暂无采购单</span>
            <button class="btn sm primary" type="button" @click="openCreate">新建采购单</button>
          </div>
        </template>
      </el-table>
    </div>
  </div>

  <el-dialog v-model="showCreate" title="新建采购单" width="420px">
    <div class="dialog-fields">
      <div class="field">
        <label>采购单名称</label>
        <el-input
          v-model="newForm.name"
          maxlength="120"
          show-word-limit
          placeholder="例如：滨河景观苗木采购"
        />
      </div>
      <div class="field">
        <label>所属项目</label>
        <select v-model="newForm.project_id" class="select">
          <option :value="null" disabled>选择项目</option>
          <option v-for="project in projects" :key="project.project_id" :value="project.project_id">
            {{ project.name }}
          </option>
        </select>
      </div>
      <div class="field">
        <label>备注</label>
        <textarea v-model="newForm.remark" class="input" rows="3" placeholder="可选" />
      </div>
    </div>
    <template #footer>
      <button class="btn" type="button" @click="showCreate = false">取消</button>
      <button class="btn primary" type="button" @click="handleCreate">创建</button>
    </template>
  </el-dialog>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useOrderStore } from '@/stores/order'
import { useAuthStore } from '@/stores/auth'
import { useProjectStore } from '@/stores/project'
import { ordersApi } from '@/api/orders'
import { ORDER_STATUS_FILTERS, orderStatusLabel, orderStatusTag } from '@/constants/status'
import { formatCurrency, formatDate } from '@/utils/format'
import PageHeader from '@/components/PageHeader.vue'

const route = useRoute()
const router = useRouter()
const orderStore = useOrderStore()
const authStore = useAuthStore()
const projectStore = useProjectStore()

const loading = ref(false)
const filterProject = ref('')
const statusFilter = ref('all')
const keyword = ref('')
const showCreate = ref(false)
const newForm = reactive({ project_id: null, name: '', remark: '' })

const isOwner = computed(() => authStore.role === 'owner')
const projects = computed(() => projectStore.projects)

const filteredOrders = computed(() => {
  const term = keyword.value.toLowerCase()
  return orderStore.orders.filter((order) => {
    const statusMatched = statusFilter.value === 'all' || order.status === statusFilter.value
    if (!statusMatched) return false
    if (!term) return true
    return `${order.name || ''} ${order.remark || ''} ${order.project_name || ''}`
      .toLowerCase()
      .includes(term)
  })
})

const stats = computed(() => {
  const now = new Date()
  const orders = orderStore.orders
  const monthly = orders.filter((order) => {
    const date = new Date(order.created_at)
    return (
      !Number.isNaN(date.getTime()) &&
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth()
    )
  })
  return {
    total: orders.length,
    pending: orders.filter((order) => order.status === 'pending_approval').length,
    inProgress: orders.filter((order) => ['approved', 'ordered', 'received'].includes(order.status))
      .length,
    monthlyCount: monthly.length,
    monthlyAmount: monthly.reduce((sum, order) => sum + Number(order.total_amount || 0), 0),
  }
})

onMounted(async () => {
  await projectStore.load().catch(() => {})
  if (route.query.project_id) filterProject.value = Number(route.query.project_id)
  await load()
})

async function load() {
  loading.value = true
  try {
    await orderStore.fetchOrders({ project_id: filterProject.value || undefined })
  } catch {
    // 加载失败由 axios 拦截器统一提示
  } finally {
    loading.value = false
  }
}

function goDetail(id) {
  router.push(`/orders/${id}`)
}

function openCreate() {
  newForm.project_id = filterProject.value || projectStore.selectedProjectId || null
  newForm.name = ''
  newForm.remark = ''
  showCreate.value = true
}

async function handleCreate() {
  if (!newForm.project_id) {
    ElMessage.warning('请选择项目')
    return
  }
  try {
    const data = await orderStore.createOrder(
      newForm.project_id,
      newForm.name.trim(),
      newForm.remark.trim(),
    )
    showCreate.value = false
    ElMessage.success('采购单已创建')
    router.push(`/orders/${data.order_id}`)
  } catch {
    // 创建失败由 axios 拦截器统一提示
  }
}

async function removeOrder(row) {
  try {
    await ElMessageBox.confirm(
      `确认删除采购单 #${row.order_id}？关联报价管理记录也会删除，但长期材料历史会保留。`,
      '删除确认',
      { type: 'warning' },
    )
  } catch {
    return
  }
  try {
    await ordersApi.remove(row.order_id)
    ElMessage.success('采购单已删除')
    await load()
  } catch {
    // 删除失败由 axios 拦截器统一提示
  }
}
</script>

<style scoped>
.dialog-fields {
  display: grid;
  gap: 14px;
}

:deep(.el-table .row-link) {
  white-space: nowrap;
}
</style>
