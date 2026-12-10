<template>
  <aside class="side">
    <div class="side-top">
      <div class="side-brand">
        <div class="mark">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#1F5C42"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M12 21V10" />
            <path d="M12 10C12 6 9 3.5 5 3.5c0 4 3 6.5 7 6.5z" />
            <path d="M12 13c0-3 2.5-5.5 7-5.5 0 3.5-3 5.5-7 5.5z" />
          </svg>
        </div>
        <b>青禾智采</b>
      </div>

      <div class="side-user">
        <div class="avatar">{{ initial }}</div>
        <div class="meta">
          <div class="name">
            <span class="username" :title="authStore.username">{{
              authStore.username || '未登录'
            }}</span>
            <span class="role">{{ roleLabel }}</span>
          </div>
          <div class="team" :title="authStore.teamName">
            {{ authStore.teamName || '未加入团队' }}
          </div>
        </div>
      </div>

      <div class="side-actions">
        <button v-if="isOwner" type="button" @click="showInviteDialog = true">邀请成员</button>
        <button v-if="authStore.hasTeam" type="button" @click="leaveTeam">退出团队</button>
        <button type="button" @click="handleLogout">退出登录</button>
      </div>

      <template v-if="isOwner && authStore.hasTeam">
        <button
          type="button"
          class="side-label member-toggle"
          :class="{ open: membersOpen }"
          :aria-expanded="membersOpen"
          @click="toggleMembers"
        >
          <span class="toggle-name">
            <svg
              width="10"
              height="10"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="3"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
            团队成员
          </span>
          <span class="count">{{ teamMembers.length }}</span>
        </button>
        <div v-if="membersOpen" class="side-list member-list">
          <div v-for="member in teamMembers" :key="member.user_id" class="member-row">
            <span class="member-avatar">{{ memberInitial(member) }}</span>
            <span class="txt" :title="member.username">{{ member.username }}</span>
            <span v-if="member.user_id === authStore.userId" class="self-tag">我</span>
            <span class="member-role" :class="member.role">{{ memberRoleLabel(member.role) }}</span>
          </div>
          <div v-if="teamMembers.length === 0" class="side-empty">暂无团队成员</div>
        </div>
      </template>
    </div>

    <div class="side-scroll">
      <nav class="nav">
        <button
          v-for="item in navItems"
          :key="item.path"
          type="button"
          :class="{ on: isActive(item) }"
          @click="router.push(item.path)"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          >
            <path :d="item.icon" />
          </svg>
          <span>{{ item.label }}</span>
          <span v-if="item.badge === 'approval' && approvalStore.total > 0" class="badge">
            {{ approvalStore.total }}
          </span>
        </button>
      </nav>

      <div class="side-label">
        <span>项目</span>
        <button type="button" title="新建项目" @click="showNewProject = true">＋</button>
      </div>
      <div class="side-list">
        <button
          v-for="project in projects"
          :key="project.project_id"
          type="button"
          :class="{ on: selectedProjectId === project.project_id }"
          @click="selectProject(project)"
        >
          <span class="dot" />
          <span class="txt" :title="project.name">{{ project.name }}</span>
          <span v-if="isOwner" class="remove" title="删除项目" @click.stop="removeProject(project)"
            >×</span
          >
        </button>
        <div v-if="projects.length === 0" class="side-empty">暂无项目，点击 ＋ 创建</div>
      </div>

      <template v-if="selectedProjectId">
        <div class="side-label">
          <span>对话</span>
          <button type="button" title="新建对话" @click="newSession">＋</button>
        </div>
        <div class="side-list">
          <button
            v-for="session in chatStore.sessions"
            :key="session.session_id"
            type="button"
            :class="{ on: chatStore.currentSessionId === session.session_id }"
            @click="selectSession(session)"
          >
            <span class="dot" />
            <span class="txt" :title="session.title">{{ session.title }}</span>
            <span class="remove" title="删除对话" @click.stop="removeSession(session)">×</span>
          </button>
          <div v-if="chatStore.sessions.length === 0" class="side-empty">点击 ＋ 新建对话</div>
        </div>
      </template>
    </div>
  </aside>

  <el-dialog v-model="showNewProject" title="新建项目" width="360px">
    <div class="field">
      <label>项目名称</label>
      <el-input
        v-model="newProjectName"
        placeholder="例如：城北绿道提升"
        @keyup.enter="createProject"
      />
    </div>
    <template #footer>
      <button class="btn" type="button" @click="showNewProject = false">取消</button>
      <button class="btn primary" type="button" @click="createProject">创建</button>
    </template>
  </el-dialog>

  <el-dialog v-model="showInviteDialog" title="邀请采购员加入团队" width="420px">
    <div class="field">
      <label>采购员用户名</label>
      <el-input
        v-model="inviteUsername"
        placeholder="输入已注册的采购员用户名"
        @keyup.enter="sendInvite"
      />
    </div>
    <div v-if="pendingInvitations.length" class="sent-invitations">
      <div class="sent-title">已发出的邀请</div>
      <div v-for="item in pendingInvitations" :key="item.invitation_id" class="sent-item">
        <span>{{ item.invitee_username }}</span>
        <span class="tag amber">等待确认</span>
      </div>
    </div>
    <template #footer>
      <button class="btn" type="button" @click="showInviteDialog = false">关闭</button>
      <button class="btn primary" type="button" @click="sendInvite">发送邀请</button>
    </template>
  </el-dialog>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { useChatStore } from '@/stores/chat'
import { useApprovalStore } from '@/stores/approval'
import { useProjectStore } from '@/stores/project'
import { projectsApi } from '@/api/projects'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()
const chatStore = useChatStore()
const approvalStore = useApprovalStore()
const projectStore = useProjectStore()

const showNewProject = ref(false)
const newProjectName = ref('')
const showInviteDialog = ref(false)
const inviteUsername = ref('')
const membersOpen = ref(false)

const projects = computed(() => projectStore.projects)
const selectedProjectId = computed(() => projectStore.selectedProjectId)
const isOwner = computed(() => authStore.role === 'owner')
const teamMembers = computed(() => authStore.teamMembers)
const roleLabel = computed(() => {
  if (authStore.role === 'owner') return '管理员'
  if (authStore.role === 'member') return '成员'
  return '待入队'
})
const initial = computed(() => (authStore.username || '我').slice(0, 1).toUpperCase())
const pendingInvitations = computed(() =>
  authStore.invitations.filter((item) => item.status === 'pending'),
)

const navItems = [
  { path: '/', label: '对话', icon: 'M21 12a8 8 0 1 1-3.2-6.4M8 12h.01M12 12h.01M16 12h.01' },
  {
    path: '/orders',
    label: '采购单',
    icon: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6',
  },
  { path: '/quotes', label: '报价管理', icon: 'M3 7h18M3 12h18M3 17h12' },
  { path: '/approvals', label: '审批', icon: 'M20 6 9 17l-5-5', badge: 'approval' },
  {
    path: '/supplier-orders',
    label: '下单管理',
    icon: 'M3 7h11v10H3zM14 10h4l3 3v4h-7',
  },
  {
    path: '/receipts',
    label: '收货管理',
    icon: 'M3 7h11v10H3zM14 10h4l3 3v4h-7M6 20a1.5 1.5 0 1 0 0-.01M17 20a1.5 1.5 0 1 0 0-.01',
  },
  {
    path: '/knowledge',
    label: '知识库',
    icon: 'M4 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4zM20 4h-7a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h8z',
  },
  {
    path: '/memory',
    label: '长期材料记忆',
    icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2',
  },
]

function isActive(item) {
  if (item.path === '/') return route.name === 'Home'
  if (item.path === '/orders') return ['Orders', 'OrderDetail'].includes(route.name)
  return route.path.startsWith(item.path)
}

onMounted(async () => {
  await authStore.refresh().catch(() => {})
  await authStore.fetchInvitations().catch(() => {})
  if (isOwner.value && authStore.hasTeam) await authStore.fetchTeamMembers().catch(() => {})
  await loadProjects()
  if (projects.value.length > 0) await restoreProject()
  if (isOwner.value) await approvalStore.fetchPending().catch(() => {})
  else approvalStore.clearPending()
})

async function loadProjects() {
  try {
    await projectStore.load(true)
  } catch {
    // 加载失败由 axios 拦截器统一提示
  }
}

async function restoreProject() {
  const savedId = sessionStorage.getItem(chatStore.storageKey('project'))
  const project = projects.value.find((item) => String(item.project_id) === savedId)
  await selectProject(project || projects.value[0])
}

async function selectProject(project) {
  if (!project) return
  projectStore.select(project.project_id)
  chatStore.saveSelection(project.project_id)
  chatStore.resetConversation()
  const savedSessionId = sessionStorage.getItem(chatStore.storageKey('session'))
  try {
    await chatStore.loadSessions(project.project_id, savedSessionId)
  } catch {
    chatStore.resetConversation()
  }
}

async function newSession() {
  if (!selectedProjectId.value) return
  try {
    await chatStore.createSession(selectedProjectId.value, '新对话')
    router.push('/')
  } catch {
    // 创建失败由 axios 拦截器统一提示
  }
}

async function selectSession(session) {
  try {
    await chatStore.loadMessages(session.session_id)
    router.push('/')
  } catch {
    // 加载失败由 axios 拦截器统一提示
  }
}

async function createProject() {
  const name = newProjectName.value.trim()
  if (!name) {
    ElMessage.warning('请输入项目名称')
    return
  }
  try {
    const data = await projectsApi.create(name)
    projectStore.upsert(data)
    await selectProject(data)
    showNewProject.value = false
    newProjectName.value = ''
    ElMessage.success('项目已创建')
  } catch {
    // 创建失败由 axios 拦截器统一提示
  }
}

async function toggleMembers() {
  membersOpen.value = !membersOpen.value
  if (!membersOpen.value) return
  try {
    await authStore.fetchTeamMembers()
  } catch {
    // 加载失败由 axios 拦截器统一提示
  }
}

function memberInitial(member) {
  return (member.username || '?').slice(0, 1).toUpperCase()
}

function memberRoleLabel(role) {
  return role === 'owner' ? '管理员' : '成员'
}

async function sendInvite() {
  const username = inviteUsername.value.trim()
  if (!username) {
    ElMessage.warning('请输入采购员用户名')
    return
  }
  try {
    await authStore.sendInvitation(username)
    inviteUsername.value = ''
    ElMessage.success('邀请已发送，等待采购员确认')
  } catch {
    // 发送失败由 axios 拦截器统一提示
  }
}

async function removeProject(project) {
  try {
    await ElMessageBox.confirm(`确认删除项目“${project.name}”？`, '删除确认', { type: 'warning' })
  } catch {
    return
  }
  try {
    await projectsApi.remove(project.project_id)
    projectStore.remove(project.project_id)
    if (selectedProjectId.value === null) {
      chatStore.resetConversation()
      if (projects.value.length > 0) await selectProject(projects.value[0])
      else chatStore.clearSelection()
    }
    ElMessage.success('项目已删除')
  } catch {
    // 删除失败由 axios 拦截器统一提示
  }
}

async function removeSession(session) {
  try {
    await ElMessageBox.confirm(`确认删除对话“${session.title}”？`, '删除确认', { type: 'warning' })
  } catch {
    return
  }
  try {
    await chatStore.deleteSession(session.session_id)
    ElMessage.success('对话已删除')
  } catch {
    // 删除失败由 axios 拦截器统一提示
  }
}

function handleLogout() {
  authStore.logout()
  router.push('/login')
}

async function leaveTeam() {
  try {
    await ElMessageBox.confirm(
      '退出团队后，当前账号需要重新接受邀请或加入其他团队。确认退出？',
      '退出团队',
      { type: 'warning' },
    )
  } catch {
    return
  }
  try {
    await authStore.leaveTeam()
    ElMessage.success('已退出团队')
    router.push('/login')
  } catch {
    // 失败信息由拦截器提示
  }
}
</script>

<style scoped>
.side {
  background: linear-gradient(180deg, #c0ecda 0%, #a3e0c7 100%);
  color: #123024;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  height: 100%;
}

.side button {
  border: none;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
}

.side-top {
  padding: 18px 16px 14px;
  border-bottom: 1px solid rgba(18, 48, 36, 0.1);
}

.side-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 16px;
}

.side-brand .mark {
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.62);
  border: 1px solid rgba(18, 48, 36, 0.1);
  display: grid;
  place-items: center;
}

.side-brand b {
  font-family: var(--serif);
  font-size: 16px;
  letter-spacing: 2px;
}

.side-user {
  display: flex;
  align-items: center;
  gap: 10px;
}

.avatar {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: #2c7d5b;
  color: #fff;
  display: grid;
  place-items: center;
  font-weight: 700;
  font-size: 14px;
  flex: none;
}

.side-user .meta {
  min-width: 0;
  flex: 1;
}

.side-user .name {
  font-size: 13px;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 6px;
}

.username {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.side-user .team {
  font-size: 11px;
  color: rgba(18, 48, 36, 0.62);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.side-user .role {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(18, 48, 36, 0.1);
  color: #1f5c42;
  font-weight: 600;
  flex: none;
}

.side-actions {
  display: flex;
  gap: 4px;
  margin-top: 12px;
}

.side-actions button {
  flex: 1;
  height: 28px;
  border-radius: 7px;
  font-size: 11px;
  color: rgba(18, 48, 36, 0.74);
  background: rgba(255, 255, 255, 0.5);
  font-weight: 600;
  text-align: center;
  padding: 0 4px;
}

.side-actions button:hover {
  background: rgba(255, 255, 255, 0.82);
  color: #123024;
}

.side-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 10px 10px 16px;
}

.side-scroll::-webkit-scrollbar {
  width: 5px;
}

.side-scroll::-webkit-scrollbar-thumb {
  background: rgba(18, 48, 36, 0.18);
  border-radius: 9px;
}

.nav {
  display: grid;
  gap: 2px;
}

.nav button {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 36px;
  padding: 0 10px;
  border-radius: 8px;
  color: rgba(18, 48, 36, 0.78);
  font-size: 13px;
  width: 100%;
}

.nav button:hover {
  background: rgba(255, 255, 255, 0.55);
  color: #123024;
}

.nav button.on {
  background: #fff;
  color: #1f5c42;
  font-weight: 700;
  box-shadow: 0 1px 2px rgba(18, 48, 36, 0.08);
}

.nav .badge {
  margin-left: auto;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--amber);
  color: #fff;
  font-size: 11px;
  display: grid;
  place-items: center;
  font-weight: 700;
}

.side-label {
  margin: 16px 6px 6px;
  font-size: 11px;
  letter-spacing: 1.5px;
  color: rgba(18, 48, 36, 0.58);
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-weight: 600;
}

.side-label button {
  color: rgba(18, 48, 36, 0.62);
  font-size: 14px;
  padding: 0 4px;
}

.side-label.member-toggle {
  width: 100%;
  margin: 12px 0 4px;
  padding: 3px 4px;
  border-radius: 7px;
  font-size: 11px;
  letter-spacing: 1.5px;
  font-weight: 600;
  color: rgba(18, 48, 36, 0.58);
  transition:
    background 0.15s,
    color 0.15s;
}

.side-label.member-toggle:hover {
  background: rgba(255, 255, 255, 0.5);
  color: #123024;
}

.member-toggle .toggle-name {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.member-toggle svg {
  transition: transform 0.18s ease;
}

.member-toggle.open svg {
  transform: rotate(90deg);
}

.member-toggle .count {
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: rgba(18, 48, 36, 0.1);
  color: #1f5c42;
  font-size: 10px;
  display: grid;
  place-items: center;
}

.member-list {
  margin-bottom: 0;
  max-height: 168px;
  overflow-y: auto;
}

.member-list::-webkit-scrollbar {
  width: 5px;
}

.member-list::-webkit-scrollbar-thumb {
  background: rgba(18, 48, 36, 0.18);
  border-radius: 9px;
}

.member-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 4px;
  border-radius: 7px;
  font-size: 12.5px;
  color: rgba(18, 48, 36, 0.74);
}

.member-row:hover {
  background: rgba(255, 255, 255, 0.4);
}

.member-avatar {
  width: 22px;
  height: 22px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.72);
  border: 1px solid rgba(18, 48, 36, 0.08);
  color: #1f5c42;
  display: grid;
  place-items: center;
  font-size: 10px;
  font-weight: 700;
  flex: none;
}

.member-row .txt {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.self-tag {
  font-size: 10px;
  color: rgba(18, 48, 36, 0.5);
  flex: none;
}

.member-role {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(18, 48, 36, 0.08);
  color: rgba(18, 48, 36, 0.62);
  font-weight: 600;
  flex: none;
}

.member-role.owner {
  background: rgba(44, 125, 91, 0.14);
  color: #1f5c42;
}

.side-list {
  display: grid;
  gap: 2px;
}

.side-list button {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 7px;
  font-size: 12.5px;
  color: rgba(18, 48, 36, 0.74);
  width: 100%;
}

.side-list button:hover {
  background: rgba(255, 255, 255, 0.55);
  color: #123024;
}

.side-list button.on {
  background: #fff;
  color: #1f5c42;
  font-weight: 700;
}

.side-list .dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: rgba(18, 48, 36, 0.32);
  flex: none;
}

.side-list button.on .dot {
  background: #2c7d5b;
}

.side-list .txt {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}

.side-list .remove {
  opacity: 0;
  flex: none;
  padding: 0 2px;
  font-size: 14px;
  line-height: 1;
  color: rgba(18, 48, 36, 0.5);
  transition: opacity 0.15s;
}

.side-list button:hover .remove,
.side-list .remove:focus {
  opacity: 1;
}

.side-list .remove:hover {
  color: var(--danger);
}

.side-empty {
  padding: 8px 10px;
  font-size: 12px;
  color: rgba(18, 48, 36, 0.45);
}

.sent-invitations {
  border-top: 1px solid var(--line-2);
  padding-top: 12px;
  margin-top: 14px;
}

.sent-title {
  color: var(--muted-2);
  font-size: 12px;
  margin-bottom: 8px;
}

.sent-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 0;
  font-size: 13px;
}
</style>
