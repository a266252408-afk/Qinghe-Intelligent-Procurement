<template>
  <div class="page">
    <PageHeader title="待审批下单申请" subtitle="管理员审批通过后，方可生成供应商订单">
      <template #actions>
        <button class="btn" type="button" :disabled="loading" @click="load">刷新</button>
      </template>
    </PageHeader>

    <div class="card">
      <el-table
        v-if="canApprove"
        v-loading="loading"
        :data="approvalStore.pendingList"
        style="width: 100%"
      >
        <el-table-column label="采购单" min-width="190">
          <template #default="{ row }">
            <span class="row-link" @click="goDetail(row.order_id)">
              #{{ row.order_id }} {{ row.name || '未命名采购单' }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="提交人" prop="creator_name" width="110" />
        <el-table-column label="总金额" width="130" align="right">
          <template #default="{ row }">
            <b class="num">{{ formatCurrency(row.total_amount) }}</b>
          </template>
        </el-table-column>
        <el-table-column label="提交时间" width="120">
          <template #default="{ row }">
            <span class="cell-muted">{{ formatDate(row.updated_at, { assumeUtc: true }) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="备注" min-width="170" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="cell-muted">{{ row.remark || '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="160" align="right" fixed="right">
          <template #default="{ row }">
            <button class="btn sm primary" type="button" @click="handleApprove(row)">通过</button>
            <button class="btn sm danger" type="button" @click="openReject(row.order_id)">
              驳回
            </button>
          </template>
        </el-table-column>
        <template #empty>
          <div class="empty">暂无待审批下单申请</div>
        </template>
      </el-table>

      <div v-else class="empty">当前账号没有审批权限</div>
    </div>

    <el-dialog v-model="rejectDialogVisible" title="驳回下单申请" width="420px">
      <div class="field">
        <label>驳回原因（必填）</label>
        <textarea v-model="rejectReason" class="input" rows="4" placeholder="请填写驳回原因" />
      </div>
      <template #footer>
        <button class="btn" type="button" @click="rejectDialogVisible = false">取消</button>
        <button class="btn danger" type="button" @click="handleReject">确认驳回</button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { useApprovalStore } from '@/stores/approval'
import { formatCurrency, formatDate } from '@/utils/format'
import PageHeader from '@/components/PageHeader.vue'

const router = useRouter()
const authStore = useAuthStore()
const approvalStore = useApprovalStore()

const canApprove = computed(() => authStore.role === 'owner')
const loading = ref(false)
const rejectDialogVisible = ref(false)
const rejectReason = ref('')
const rejectTargetId = ref(null)

onMounted(async () => {
  if (canApprove.value) await load()
  else approvalStore.clearPending()
})

async function load() {
  if (!canApprove.value) {
    approvalStore.clearPending()
    return
  }
  loading.value = true
  try {
    await approvalStore.fetchPending()
  } catch {
    // 加载失败由 axios 拦截器统一提示
  } finally {
    loading.value = false
  }
}

function goDetail(orderId) {
  router.push(`/orders/${orderId}`)
}

async function handleApprove(row) {
  try {
    await ElMessageBox.confirm(
      `确认通过采购单 #${row.order_id} 的下单申请？通过后将生成供应商订单。`,
      '审批确认',
      { type: 'warning' },
    )
  } catch {
    return
  }
  loading.value = true
  try {
    await approvalStore.approve(row.order_id)
    ElMessage.success('下单申请已通过')
  } catch {
    // 审批失败由 axios 拦截器统一提示
  } finally {
    loading.value = false
  }
}

function openReject(id) {
  rejectTargetId.value = id
  rejectReason.value = ''
  rejectDialogVisible.value = true
}

async function handleReject() {
  if (!rejectReason.value.trim()) {
    ElMessage.warning('驳回原因不能为空')
    return
  }
  loading.value = true
  try {
    await approvalStore.reject(rejectTargetId.value, rejectReason.value.trim())
    rejectDialogVisible.value = false
    ElMessage.success('下单申请已驳回，可修改后重新提交')
  } catch {
    // 驳回失败由 axios 拦截器统一提示
  } finally {
    loading.value = false
  }
}
</script>
