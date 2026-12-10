<template>
  <div class="chat-input-area">
    <div class="quick">
      <button
        v-for="item in QUICK_PROMPTS"
        :key="item.label"
        type="button"
        @click="fillPrompt(item.text)"
      >
        {{ item.label }}
      </button>
    </div>

    <Transition name="slide-up">
      <div v-if="showSlashMenu" class="slash-menu">
        <button
          v-for="(cmd, index) in filteredCommands"
          :key="cmd.value"
          type="button"
          class="slash-item"
          :class="{ on: index === highlighted }"
          @mousedown.prevent="insertCommand(cmd)"
        >
          <span class="cmd-value">{{ cmd.value }}</span>
          <span class="cmd-desc">{{ cmd.desc }}</span>
        </button>
      </div>
    </Transition>

    <div v-if="attachedFile" class="file-preview">
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
      >
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6" />
      </svg>
      <span>{{ attachedFile.name }}</span>
      <button type="button" class="file-close" title="移除附件" @click="attachedFile = null">
        ×
      </button>
    </div>

    <div class="composer">
      <div class="composer-tools">
        <el-upload
          :show-file-list="false"
          :before-upload="handleFileSelect"
          accept=".xlsx,.xls,.csv,.txt"
        >
          <button class="btn ghost sm" type="button" :disabled="inputDisabled">＋ 附件</button>
        </el-upload>
        <select v-model="fileType" class="select file-type" :disabled="inputDisabled">
          <option value="list">采购清单</option>
          <option value="quote">供应商报价</option>
        </select>
      </div>

      <textarea
        ref="composerRef"
        v-model="inputText"
        class="composer-text"
        rows="2"
        :placeholder="placeholder"
        :disabled="inputDisabled"
        @input="checkSlashCommand"
        @keydown="handleKeydown"
      />

      <button
        class="btn primary send-btn"
        type="button"
        :disabled="sendDisabled"
        @click="handleSend"
      >
        {{ chatStore.isStreaming ? '生成中…' : '发送' }}
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { useChatStore } from '@/stores/chat'
import { uploadChatFile } from '@/api/chat'

const chatStore = useChatStore()
const inputText = ref('')
const attachedFile = ref(null)
const fileType = ref('list')
const showSlashMenu = ref(false)
const slashToken = ref('')
const highlighted = ref(0)
const composerRef = ref(null)

const QUICK_PROMPTS = [
  { label: '解析清单', text: '解析清单并生成采购明细' },
  { label: '比价建议', text: '对比本单各供应商报价' },
  { label: '查历史价格', text: '查询香樟近半年成交价' },
  { label: '生成询价单', text: '生成询价单' },
]

const SLASH_COMMANDS = [
  { value: '/比价', desc: '对已有报价单进行比价分析' },
  { value: '/询价', desc: '生成询价单 Excel' },
  { value: '/知识', desc: '查询行业知识库：规范、养护、验收' },
  { value: '/历史', desc: '查询团队长期材料价格记录' },
  { value: '/总结', desc: '总结本轮对话要点' },
]

const noSession = computed(() => !chatStore.currentSessionId)
const inputDisabled = computed(
  () => chatStore.isStreaming || Boolean(chatStore.pendingRouteConfirm) || noSession.value,
)
const sendDisabled = computed(
  () => inputDisabled.value || (!inputText.value.trim() && !attachedFile.value),
)
const placeholder = computed(() => {
  if (noSession.value) return '请先在左侧选择或新建对话'
  if (chatStore.isStreaming) return '正在生成回复…'
  return '输入需求，例如：把桂花数量改成 40 株'
})

const filteredCommands = computed(() => {
  if (!slashToken.value) return SLASH_COMMANDS
  return SLASH_COMMANDS.filter((cmd) => cmd.value.startsWith(slashToken.value))
})

/** 只在 `/` 位于开头或空白之后时识别为命令，避免“胸径15cm/株”误触发。 */
function parseSlashToken() {
  const match = inputText.value.match(/(^|\s)(\/[^\s]*)$/)
  return match ? match[2] : ''
}

function checkSlashCommand() {
  slashToken.value = parseSlashToken()
  const matches = slashToken.value
    ? SLASH_COMMANDS.filter((cmd) => cmd.value.startsWith(slashToken.value))
    : []
  showSlashMenu.value = Boolean(slashToken.value && matches.length)
  if (highlighted.value >= matches.length) highlighted.value = 0
}

function insertCommand(cmd) {
  const match = inputText.value.match(/(^|\s)(\/[^\s]*)$/)
  if (match) {
    const start = inputText.value.length - match[2].length
    inputText.value = `${inputText.value.slice(0, start)}${cmd.value} `
  } else {
    inputText.value = `${inputText.value}${cmd.value} `
  }
  showSlashMenu.value = false
  slashToken.value = ''
  nextTick(() => composerRef.value?.focus())
}

function fillPrompt(text) {
  inputText.value = text
  showSlashMenu.value = false
  slashToken.value = ''
  nextTick(() => composerRef.value?.focus())
}

function handleKeydown(event) {
  if (showSlashMenu.value) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      highlighted.value = (highlighted.value + 1) % filteredCommands.value.length
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      highlighted.value =
        (highlighted.value - 1 + filteredCommands.value.length) % filteredCommands.value.length
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      const command = filteredCommands.value[highlighted.value]
      if (command) insertCommand(command)
      return
    }
    if (event.key === 'Escape') {
      showSlashMenu.value = false
      return
    }
  }
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault()
    handleSend()
  }
}

function handleFileSelect(file) {
  attachedFile.value = file
  return false // 阻止 el-upload 自动上传
}

async function handleSend() {
  const text = inputText.value.trim()
  if (!text && !attachedFile.value) return

  if (!chatStore.currentSessionId) {
    ElMessage.warning('请先在左侧创建一个对话会话')
    return
  }
  if (inputDisabled.value) return

  inputText.value = ''
  showSlashMenu.value = false
  slashToken.value = ''

  let fileInfo = null
  try {
    if (attachedFile.value) {
      const stored = await uploadChatFile(attachedFile.value, fileType.value)
      fileInfo = {
        file_id: stored.path,
        file_type: fileType.value,
        file_name: stored.original_name,
        upload_id: stored.upload_id,
      }
    }
    await chatStore.sendMessage(text, fileInfo)
  } catch (error) {
    ElMessage.error(error.message || '文件处理失败')
  }

  attachedFile.value = null
}
</script>

<style scoped>
.chat-input-area {
  position: relative;
  padding: 14px 26px 20px;
  background: var(--paper);
  border-top: 1px solid var(--line-2);
  flex-shrink: 0;
}

.quick {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}

.quick button {
  height: 28px;
  padding: 0 12px;
  border-radius: 999px;
  background: #fff;
  border: 1px solid var(--line);
  font-size: 12px;
  color: var(--muted);
}

.quick button:hover {
  border-color: var(--leaf);
  color: var(--forest-2);
}

.slash-menu {
  position: absolute;
  bottom: 100%;
  left: 26px;
  right: 26px;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 10px;
  box-shadow: var(--shadow);
  overflow: hidden;
  z-index: 20;
}

.slash-item {
  display: flex;
  gap: 12px;
  width: 100%;
  padding: 8px 14px;
  border: none;
  background: transparent;
  text-align: left;
  transition: background 0.15s;
}

.slash-item:hover,
.slash-item.on {
  background: var(--leaf-soft);
}

.cmd-value {
  font-weight: 600;
  color: var(--forest-2);
  min-width: 60px;
  font-size: 13px;
}

.cmd-desc {
  color: var(--muted);
  font-size: 13px;
}

.file-preview {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  background: var(--leaf-soft);
  border-radius: 8px;
  margin-bottom: 8px;
  font-size: 12px;
  color: var(--forest-2);
  width: fit-content;
  max-width: 100%;
}

.file-preview span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-close {
  border: none;
  background: transparent;
  color: var(--forest-2);
  font-size: 15px;
  line-height: 1;
}

.composer {
  display: flex;
  align-items: flex-end;
  gap: 10px;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 10px 12px;
  box-shadow: var(--shadow);
}

.composer-tools {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: none;
  padding-bottom: 2px;
}

.composer-tools :deep(.el-upload) {
  display: block;
}

.file-type {
  height: 28px;
  width: 104px;
  padding: 0 24px 0 8px;
  font-size: 12px;
}

.composer-text {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  resize: none;
  min-height: 44px;
  max-height: 132px;
  font-size: 14px;
  line-height: 1.6;
  background: transparent;
  color: var(--ink);
  padding: 4px 0;
}

.composer-text:disabled {
  color: var(--muted-2);
}

.composer-text::placeholder {
  color: var(--muted-2);
}

.send-btn {
  flex: none;
  height: 36px;
}

.slide-up-enter-active,
.slide-up-leave-active {
  transition: all 0.15s ease;
}

.slide-up-enter-from,
.slide-up-leave-to {
  opacity: 0;
  transform: translateY(6px);
}

@media (max-width: 900px) {
  .chat-input-area {
    padding: 10px 14px 16px;
  }

  .slash-menu {
    left: 14px;
    right: 14px;
  }

  .composer {
    padding: 8px 10px;
  }

  .composer-tools {
    display: none;
  }
}
</style>
