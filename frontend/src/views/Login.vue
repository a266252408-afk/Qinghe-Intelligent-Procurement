<template>
  <div class="login-page">
    <LandscapeBackdrop />

    <div class="login-brand">
      <div class="mark">
        <svg
          width="22"
          height="22"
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

    <div class="auth-card">
      <div class="auth-title">
        <template v-if="!loggedInNoTeam">
          <div :class="{ on: activeTab === 'login' }">
            <h2>欢迎回来</h2>
            <p>登录后进入你的团队工作台</p>
          </div>
          <div :class="{ on: activeTab === 'register' }">
            <h2>创建账号</h2>
            <p>选择你的角色，开启团队采购协作</p>
          </div>
        </template>
        <div v-else class="on">
          <h2>等待团队邀请</h2>
          <p>当前账号已登录，接受邀请后即可进入工作台</p>
        </div>
      </div>

      <div v-if="!loggedInNoTeam" class="auth-tabs" :data-active="activeTab">
        <span class="glider"></span>
        <button type="button" :class="{ on: activeTab === 'login' }" @click="switchTab('login')">
          登录
        </button>
        <button
          type="button"
          :class="{ on: activeTab === 'register' }"
          @click="switchTab('register')"
        >
          注册
        </button>
      </div>

      <div v-if="!loggedInNoTeam" ref="stageRef" class="auth-stage">
        <form
          ref="loginFormRef"
          class="auth-form"
          :class="{ on: activeTab === 'login' }"
          @submit.prevent="handleLogin"
        >
          <div class="field">
            <label>用户名</label>
            <input
              v-model="loginForm.username"
              class="input"
              placeholder="输入用户名"
              autocomplete="username"
            />
          </div>
          <div class="field">
            <label>密码</label>
            <input
              v-model="loginForm.password"
              class="input"
              type="password"
              placeholder="输入密码"
              autocomplete="current-password"
            />
          </div>
          <button class="btn primary block" type="submit" :disabled="loading">
            {{ loading ? '登录中…' : '登录' }}
          </button>
        </form>

        <form
          ref="registerFormRef"
          class="auth-form"
          :class="{ on: activeTab === 'register' }"
          @submit.prevent="handleRegister"
        >
          <div class="field">
            <label>用户名</label>
            <input
              v-model="loginForm.username"
              class="input"
              placeholder="设置用户名"
              autocomplete="username"
            />
          </div>
          <div class="field">
            <label>密码</label>
            <input
              v-model="loginForm.password"
              class="input"
              type="password"
              placeholder="至少 6 位"
              autocomplete="new-password"
            />
          </div>
          <div class="field">
            <label>账号类型</label>
            <div class="radio-row">
              <button
                type="button"
                class="radio-card"
                :class="{ on: loginForm.accountType === 'admin' }"
                @click="loginForm.accountType = 'admin'"
              >
                <b>管理员</b><span>创建团队、邀请成员</span>
              </button>
              <button
                type="button"
                class="radio-card"
                :class="{ on: loginForm.accountType === 'purchaser' }"
                @click="loginForm.accountType = 'purchaser'"
              >
                <b>采购员</b><span>加入已有团队</span>
              </button>
            </div>
          </div>
          <div class="field-collapsible" :class="{ on: loginForm.accountType === 'admin' }">
            <div>
              <div class="field">
                <label>团队名称</label>
                <input
                  v-model="loginForm.teamName"
                  class="input"
                  placeholder="管理员注册时创建团队"
                />
              </div>
            </div>
          </div>
          <button class="btn primary block" type="submit" :disabled="loading">
            {{ loading ? '注册中…' : '注册' }}
          </button>
        </form>
      </div>

      <div v-if="loggedInNoTeam" class="invite-box">
        <div class="hd">
          <span class="tag amber">待入队</span>
          <span>
            当前账号：<b>{{ authStore.username || '未登录' }}</b>
          </span>
        </div>
        <div v-if="!authStore.invitations.length" class="invite-empty">
          暂无待处理的团队邀请。管理员发出邀请后会自动显示，也可手动刷新。
        </div>
        <div v-for="item in authStore.invitations" :key="item.invitation_id" class="invite-item">
          <span>
            <b>{{ item.inviter_username }}</b> 邀请你加入「{{ item.team_name }}」
          </span>
          <span class="invite-actions">
            <button
              class="btn sm primary"
              type="button"
              :disabled="loading"
              @click="acceptInvitation(item)"
            >
              同意
            </button>
            <button class="btn sm" type="button" @click="rejectInvitation(item)">拒绝</button>
          </span>
        </div>
        <div class="invite-footer">
          <button class="btn sm" type="button" :disabled="loading" @click="refreshInvitations">
            刷新邀请
          </button>
          <button class="btn sm" type="button" @click="switchAccount">退出登录</button>
        </div>
      </div>

      <p class="auth-hint">AI 辅助 · 让每一次询价比价更从容</p>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import LandscapeBackdrop from '@/components/LandscapeBackdrop.vue'

const router = useRouter()
const authStore = useAuthStore()

const activeTab = ref('login')
const loading = ref(false)
const loggedInNoTeam = ref(false) // 已登录但未绑定团队
const stageRef = ref(null)
const loginFormRef = ref(null)
const registerFormRef = ref(null)

const loginForm = reactive({ username: '', password: '', accountType: 'purchaser', teamName: '' })

// 切换登录/注册时同步卡片表单区高度，保证高度过渡平滑
function syncStageHeight() {
  const form = activeTab.value === 'login' ? loginFormRef.value : registerFormRef.value
  if (stageRef.value && form) stageRef.value.style.height = `${form.offsetHeight}px`
}

function switchTab(tab) {
  activeTab.value = tab
}

watch(activeTab, () => nextTick(syncStageHeight))

let resizeObserver = null
let inviteTimer = null
const INVITE_POLL_MS = 10000

onMounted(async () => {
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(syncStageHeight)
    if (loginFormRef.value) resizeObserver.observe(loginFormRef.value)
    if (registerFormRef.value) resizeObserver.observe(registerFormRef.value)
  }
  nextTick(syncStageHeight)
  document.addEventListener('visibilitychange', handleVisibilityChange)

  if (!authStore.token) return
  try {
    await authStore.refresh()
    if (authStore.hasTeam) router.push('/')
    else {
      loggedInNoTeam.value = true
      await authStore.fetchInvitations()
      startInvitePolling()
    }
  } catch {
    // 未登录或刷新失败时停留在登录页
  }
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  document.removeEventListener('visibilitychange', handleVisibilityChange)
  stopInvitePolling()
})

// 页面重新可见时立即补一次拉取，避免后台标签页错过邀请
function handleVisibilityChange() {
  if (!document.hidden && loggedInNoTeam.value) pollInvitations()
}

function startInvitePolling() {
  stopInvitePolling()
  inviteTimer = window.setInterval(pollInvitations, INVITE_POLL_MS)
}

function stopInvitePolling() {
  if (inviteTimer !== null) {
    window.clearInterval(inviteTimer)
    inviteTimer = null
  }
}

async function pollInvitations() {
  if (document.hidden || !loggedInNoTeam.value || !authStore.token) return
  const before = authStore.invitations.length
  try {
    await authStore.fetchInvitations({ silent: true })
    if (authStore.invitations.length > before) ElMessage.success('收到新的团队邀请')
  } catch {
    // 轮询失败保持静默，用户可手动刷新
  }
}

async function refreshInvitations() {
  loading.value = true
  try {
    await loadPendingInvitations()
  } catch {
    // 错误已由 axios 拦截器展示
  } finally {
    loading.value = false
  }
}

function switchAccount() {
  stopInvitePolling()
  authStore.logout()
  loggedInNoTeam.value = false
  loginForm.username = ''
  loginForm.password = ''
  loginForm.teamName = ''
  activeTab.value = 'login'
  ElMessage.info('已退出当前账号，可重新登录')
}

async function handleLogin() {
  if (!loginForm.username || !loginForm.password) {
    ElMessage.warning('请填写用户名和密码')
    return
  }
  loading.value = true
  try {
    await authStore.login(loginForm.username, loginForm.password)
    if (authStore.hasTeam) {
      router.push('/')
    } else {
      loggedInNoTeam.value = true
      await loadPendingInvitations()
      startInvitePolling()
      ElMessage.info('登录成功，请等待管理员邀请')
    }
  } catch {
    // 错误已由 axios 拦截器展示
  } finally {
    loading.value = false
  }
}

async function handleRegister() {
  if (!loginForm.username || !loginForm.password) {
    ElMessage.warning('请填写用户名和密码')
    return
  }
  if (loginForm.accountType === 'admin' && !loginForm.teamName.trim()) {
    ElMessage.warning('管理员注册必须填写团队名称')
    return
  }
  if (loginForm.password.length < 6) {
    ElMessage.warning('密码至少需要 6 位')
    return
  }
  loading.value = true
  try {
    await authStore.register(
      loginForm.username,
      loginForm.password,
      loginForm.accountType,
      loginForm.teamName.trim(),
    )
    if (authStore.hasTeam) {
      ElMessage.success('管理员注册成功，团队已创建')
      router.push('/')
    } else {
      loggedInNoTeam.value = true
      await loadPendingInvitations()
      startInvitePolling()
      ElMessage.success('采购员注册成功，请等待管理员邀请')
    }
  } catch {
    // 错误已由 axios 拦截器展示
  } finally {
    loading.value = false
  }
}

async function loadPendingInvitations() {
  await authStore.fetchInvitations()
}

async function acceptInvitation(item) {
  loading.value = true
  try {
    await authStore.acceptInvitation(item.invitation_id)
    stopInvitePolling()
    ElMessage.success(`已加入团队「${item.team_name}」`)
    router.push('/')
  } catch {
    // 错误已由 axios 拦截器展示
  } finally {
    loading.value = false
  }
}

async function rejectInvitation(item) {
  try {
    await authStore.rejectInvitation(item.invitation_id)
  } catch {
    // 错误已由 axios 拦截器展示
  }
}
</script>

<style scoped>
.login-page {
  --ink: #123024;
  --forest-2: #2c7d5b;
  --deep: #1f5c42;
  --leaf: #3dae7f;
  --leaf-soft: #e4f6ef;
  --line: #d7eae2;
  --line-2: #e7f3ee;
  --muted: #5a7268;
  --muted-2: #849a91;
  --amber: #b9742a;
  --amber-soft: #fbf0e0;
  --serif: 'Songti SC', 'Noto Serif SC', 'Source Han Serif SC', 'STSong', 'SimSun', serif;

  position: relative;
  min-height: 100vh;
  overflow: hidden;
  display: grid;
  place-items: center;
  padding: 96px 24px;
  color: var(--ink);
  font-size: 14px;
  line-height: 1.55;
}

/* :where 降低 reset 权重，避免压过 .btn / .radio-card 等组件样式 */
.login-page :where(button, input) {
  font: inherit;
  color: inherit;
}

.login-page :where(button) {
  cursor: pointer;
  border: none;
  background: none;
}

/* 品牌标识 */
.login-brand {
  position: absolute;
  top: 34px;
  left: 44px;
  z-index: 3;
  display: flex;
  align-items: center;
  gap: 12px;
}

.login-brand .mark {
  width: 40px;
  height: 40px;
  border-radius: 11px;
  background: rgba(255, 255, 255, 0.7);
  border: 1px solid rgba(18, 48, 36, 0.12);
  display: grid;
  place-items: center;
  box-shadow: 0 2px 8px rgba(18, 48, 36, 0.08);
}

.login-brand b {
  font-family: var(--serif);
  font-size: 20px;
  letter-spacing: 3px;
  color: var(--ink);
}

/* 登录卡片 */
.auth-card {
  position: relative;
  z-index: 2;
  width: 100%;
  max-width: 420px;
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(14px);
  border: 1px solid rgba(18, 48, 36, 0.1);
  border-radius: 18px;
  padding: 34px 34px 26px;
  box-shadow:
    0 2px 4px rgba(18, 48, 36, 0.05),
    0 26px 64px rgba(18, 48, 36, 0.15);
}

.auth-title {
  position: relative;
  height: 58px;
}

.auth-title > div {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  opacity: 0;
  transform: translateY(6px);
  transition:
    opacity 0.28s ease,
    transform 0.28s ease;
  pointer-events: none;
}

.auth-title > div.on {
  opacity: 1;
  transform: none;
  pointer-events: auto;
}

.auth-title h2 {
  font-family: var(--serif);
  font-size: 24px;
  letter-spacing: 1px;
  color: var(--ink);
}

.auth-title p {
  color: var(--muted);
  font-size: 13px;
  margin-top: 4px;
}

/* 分段切换 */
.auth-tabs {
  position: relative;
  display: grid;
  grid-template-columns: 1fr 1fr;
  padding: 4px;
  background: #e1efe9;
  border-radius: 10px;
  margin: 20px 0;
}

.auth-tabs .glider {
  position: absolute;
  top: 4px;
  bottom: 4px;
  left: 4px;
  width: calc(50% - 4px);
  background: #fff;
  border-radius: 7px;
  box-shadow: 0 1px 3px rgba(18, 48, 36, 0.12);
  transition: transform 0.34s cubic-bezier(0.4, 0, 0.2, 1);
}

.auth-tabs[data-active='register'] .glider {
  transform: translateX(100%);
}

.auth-tabs button {
  position: relative;
  z-index: 1;
  height: 36px;
  border-radius: 7px;
  font-size: 13px;
  font-weight: 600;
  color: var(--muted);
  transition: color 0.25s;
}

.auth-tabs button.on {
  color: var(--deep);
}

/* 表单区：高度平滑过渡，两套表单叠放 */
.auth-stage {
  position: relative;
  overflow: hidden;
  transition: height 0.38s cubic-bezier(0.4, 0, 0.2, 1);
}

.auth-form {
  display: grid;
  gap: 16px;
  opacity: 0;
  visibility: hidden;
  transform: translateY(10px);
  transition:
    opacity 0.26s ease,
    transform 0.26s ease,
    visibility 0s linear 0.26s;
}

.auth-form.on {
  opacity: 1;
  visibility: visible;
  transform: none;
  transition:
    opacity 0.3s ease 0.1s,
    transform 0.3s ease 0.1s,
    visibility 0s;
}

.auth-form:not(.on) {
  position: absolute;
  inset: 0 0 auto 0;
  width: 100%;
}

/* 字段错峰入场 */
.auth-form.on > * {
  animation: field-in 0.42s cubic-bezier(0.22, 1, 0.36, 1) both;
}
.auth-form.on > *:nth-child(1) {
  animation-delay: 0.1s;
}
.auth-form.on > *:nth-child(2) {
  animation-delay: 0.16s;
}
.auth-form.on > *:nth-child(3) {
  animation-delay: 0.22s;
}
.auth-form.on > *:nth-child(4) {
  animation-delay: 0.28s;
}
.auth-form.on > *:nth-child(5) {
  animation-delay: 0.34s;
}

@keyframes field-in {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

/* 团队名称字段展开 */
.field-collapsible {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  transition:
    grid-template-rows 0.32s cubic-bezier(0.4, 0, 0.2, 1),
    opacity 0.24s ease,
    margin 0.32s ease;
  margin-bottom: -16px;
}

.field-collapsible.on {
  grid-template-rows: 1fr;
  opacity: 1;
  margin-bottom: 0;
}

.field-collapsible > div {
  overflow: hidden;
  min-height: 0;
}

.field-collapsible .field {
  padding-bottom: 2px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field label {
  font-size: 12px;
  color: var(--muted);
  font-weight: 600;
  letter-spacing: 0.3px;
}

.input {
  height: 36px;
  padding: 0 12px;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: #fff;
  width: 100%;
  transition: 0.15s;
  font-size: 13px;
}

.input:focus {
  outline: none;
  border-color: var(--leaf);
  box-shadow: 0 0 0 3px rgba(52, 141, 104, 0.16);
}

.radio-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.radio-card {
  border: 1px solid var(--line);
  border-radius: 9px;
  padding: 10px 12px;
  background: #fff;
  text-align: left;
  transition:
    border-color 0.18s,
    background 0.18s,
    box-shadow 0.18s;
}

.radio-card b {
  display: block;
  font-size: 13px;
  color: var(--ink);
}

.radio-card span {
  font-size: 11px;
  color: var(--muted-2);
}

.radio-card.on {
  border-color: var(--leaf);
  background: var(--leaf-soft);
  box-shadow: 0 0 0 3px rgba(52, 141, 104, 0.16);
}

/* 按钮 */
.btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 14px;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: #fff;
  color: var(--ink);
  font-size: 13px;
  font-weight: 500;
  transition: 0.15s;
}

.btn:hover {
  border-color: var(--leaf);
  color: var(--forest-2);
  background: #fcfdfd;
}

.btn.primary {
  background: var(--forest-2);
  border-color: var(--forest-2);
  color: #fff;
}

.btn.primary:hover:not(:disabled) {
  background: var(--deep);
  border-color: var(--deep);
  color: #fff;
}

.btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.btn.sm {
  height: 28px;
  padding: 0 10px;
  font-size: 12px;
  border-radius: 6px;
}

.btn.block {
  width: 100%;
  justify-content: center;
  height: 40px;
  font-size: 14px;
}

/* 待处理邀请 */
.invite-box {
  margin-top: 20px;
  padding: 14px;
  border-radius: 10px;
  background: #f6fbf9;
  border: 1px dashed var(--line);
  display: grid;
  gap: 10px;
}

.invite-box .hd {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--muted);
}

.tag {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 8px;
  border-radius: 5px;
  font-size: 11px;
  font-weight: 600;
}

.tag.amber {
  background: var(--amber-soft);
  color: var(--amber);
}

.invite-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 8px;
  background: #fff;
  border: 1px solid var(--line-2);
  font-size: 13px;
}

.invite-actions {
  display: flex;
  flex: none;
  gap: 6px;
}

.invite-empty {
  padding: 8px 2px 4px;
  font-size: 12px;
  color: var(--muted-2);
}

.invite-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--line-2);
}

.auth-hint {
  margin-top: 16px;
  font-size: 12px;
  color: var(--muted-2);
  text-align: center;
}

@media (max-width: 900px) {
  .login-brand {
    top: 22px;
    left: 22px;
  }
  .login-page {
    padding: 76px 16px 48px;
  }
  .auth-card {
    padding: 24px 20px 20px;
  }
  .auth-title {
    height: 52px;
  }
  .auth-title h2 {
    font-size: 21px;
  }
  .auth-tabs {
    margin: 16px 0;
  }
  .auth-form {
    gap: 13px;
  }
  .invite-box {
    margin-top: 16px;
    padding: 12px;
  }
  .auth-hint {
    margin-top: 12px;
  }
}
</style>
