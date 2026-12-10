<template>
  <div ref="scrollEl" class="chat-window" @scroll="onScroll">
    <div v-if="chatStore.messages.length === 0" class="empty-state">
      <svg
        width="48"
        height="48"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#a9b8b2"
        stroke-width="1.4"
      >
        <path d="M21 12a8 8 0 1 1-3.2-6.4" />
        <path d="M8 12h.01M12 12h.01M16 12h.01" />
      </svg>
      <p>发送消息开始对话</p>
      <p class="hint">支持斜杠命令：/比价、/询价、/知识、/历史</p>
    </div>

    <MessageBubble
      v-for="(msg, idx) in chatStore.messages"
      :key="idx"
      :message="msg"
      @open-result="$emit('open-result')"
    />

    <div v-if="chatStore.isStreaming" class="streaming-indicator">
      <span class="dot" /><span class="dot" /><span class="dot" />
    </div>

    <Transition name="fade">
      <button v-if="!atBottom" class="back-bottom" type="button" @click="scrollToBottom">
        回到底部
      </button>
    </Transition>
  </div>
</template>

<script setup>
import { nextTick, onMounted, ref, watch } from 'vue'
import { useChatStore } from '@/stores/chat'
import MessageBubble from './MessageBubble.vue'

defineEmits(['open-result'])

const chatStore = useChatStore()
const scrollEl = ref(null)
const atBottom = ref(true)

function isNearBottom() {
  const el = scrollEl.value
  if (!el) return true
  return el.scrollHeight - el.scrollTop - el.clientHeight < 120
}

function scrollToBottom() {
  nextTick(() => {
    const el = scrollEl.value
    if (el) el.scrollTop = el.scrollHeight
    atBottom.value = true
  })
}

function onScroll() {
  atBottom.value = isNearBottom()
}

function followIfNeeded() {
  // 用户上翻阅读时不打断；只有原本贴近底部才跟随新内容
  const follow = isNearBottom()
  if (follow) scrollToBottom()
}

watch(() => chatStore.messages.length, followIfNeeded)
watch(() => chatStore.messages[chatStore.messages.length - 1]?.content, followIfNeeded)

onMounted(scrollToBottom)
</script>

<style scoped>
.chat-window {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 24px 26px;
  display: flex;
  flex-direction: column;
  gap: 18px;
  align-content: start;
}

.empty-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: var(--muted-2);
  font-size: 14px;
}

.hint {
  font-size: 12px;
  color: var(--muted-2);
}

.streaming-indicator {
  display: flex;
  gap: 4px;
  padding: 4px 12px;
}

.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--leaf);
  animation: bounce 1.2s infinite;
}

.dot:nth-child(2) {
  animation-delay: 0.2s;
}

.dot:nth-child(3) {
  animation-delay: 0.4s;
}

@keyframes bounce {
  0%,
  80%,
  100% {
    transform: scale(0.8);
    opacity: 0.5;
  }
  40% {
    transform: scale(1.2);
    opacity: 1;
  }
}

.back-bottom {
  position: sticky;
  bottom: 8px;
  align-self: center;
  height: 28px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: #fff;
  color: var(--muted);
  font-size: 12px;
  box-shadow: var(--shadow);
}

.back-bottom:hover {
  border-color: var(--leaf);
  color: var(--forest-2);
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
