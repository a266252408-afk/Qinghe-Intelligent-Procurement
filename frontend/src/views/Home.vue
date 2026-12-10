<template>
  <div class="page chat-page">
    <div class="chat-wrap">
      <div class="chat-head">
        <div class="title">
          <b>{{ sessionTitle }}</b>
          <span v-if="projectName" class="tag green">{{ projectName }}</span>
          <span v-if="currentProjectId" class="tag grey">项目 #{{ currentProjectId }}</span>
        </div>
        <div class="head-actions">
          <button class="btn sm primary" type="button" @click="openNewOrder">＋ 新建采购单</button>
        </div>
      </div>

      <ChatWindow @open-result="drawerVisible = true" />
      <ChatInput />
    </div>

    <ResultDrawer v-model="drawerVisible" />

    <el-dialog v-model="showNewOrder" title="新建采购单" width="420px">
      <div class="dialog-fields">
        <div class="field">
          <label>采购单名称</label>
          <el-input
            v-model="newOrder.name"
            maxlength="120"
            placeholder="例如：滨河景观苗木采购"
            @keyup.enter="createOrder"
          />
        </div>
        <div class="field">
          <label>所属项目</label>
          <select v-model="newOrder.project_id" class="select">
            <option :value="null" disabled>选择项目</option>
            <option
              v-for="project in projects"
              :key="project.project_id"
              :value="project.project_id"
            >
              {{ project.name }}
            </option>
          </select>
        </div>
        <div class="field">
          <label>备注</label>
          <textarea v-model="newOrder.remark" class="input" rows="3" placeholder="可选" />
        </div>
      </div>
      <template #footer>
        <button class="btn" type="button" @click="showNewOrder = false">取消</button>
        <button class="btn primary" type="button" @click="createOrder">创建</button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useChatStore } from '@/stores/chat'
import { useProjectStore } from '@/stores/project'
import { ordersApi } from '@/api/orders'
import ChatWindow from '@/components/chat/ChatWindow.vue'
import ChatInput from '@/components/chat/ChatInput.vue'
import ResultDrawer from '@/components/chat/ResultDrawer.vue'

const router = useRouter()
const chatStore = useChatStore()
const projectStore = useProjectStore()

const drawerVisible = ref(false)
const showNewOrder = ref(false)
const newOrder = reactive({ project_id: null, name: '', remark: '' })

const projects = computed(() => projectStore.projects)
const currentSession = computed(
  () => chatStore.sessions.find((item) => item.session_id === chatStore.currentSessionId) ?? null,
)
const sessionTitle = computed(() => currentSession.value?.title || '对话')
const currentProjectId = computed(
  () => currentSession.value?.project_id ?? projectStore.selectedProjectId ?? null,
)
const projectName = computed(
  () => projects.value.find((item) => item.project_id === currentProjectId.value)?.name || '',
)

onMounted(async () => {
  if (!projects.value.length) await projectStore.load().catch(() => {})
})

function openNewOrder() {
  newOrder.project_id = currentProjectId.value
  newOrder.name = ''
  newOrder.remark = ''
  showNewOrder.value = true
}

async function createOrder() {
  if (!newOrder.project_id) {
    ElMessage.warning('请选择项目')
    return
  }
  try {
    const data = await ordersApi.create(
      newOrder.project_id,
      newOrder.name.trim(),
      newOrder.remark.trim(),
    )
    showNewOrder.value = false
    ElMessage.success('采购单已创建')
    router.push(`/orders/${data.order_id}`)
  } catch {
    // 创建失败由 axios 拦截器统一提示
  }
}
</script>

<style scoped>
.chat-page {
  height: 100%;
  padding: 0;
  display: flex;
  min-height: 0;
}

.chat-wrap {
  display: grid;
  grid-template-rows: auto 1fr auto;
  height: 100%;
  width: 100%;
  min-height: 0;
}

.chat-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 12px 26px;
  border-bottom: 1px solid var(--line-2);
  background: #fff;
}

.chat-head .title {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.chat-head .title b {
  font-family: var(--serif);
  font-size: 16px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.head-actions {
  display: flex;
  gap: 8px;
  flex: none;
}

.dialog-fields {
  display: grid;
  gap: 14px;
}

@media (max-width: 900px) {
  .chat-head {
    padding: 10px 14px;
  }
}
</style>
