<template>
  <div class="message-bubble" :class="message.role">
    <div v-if="message.role === 'user'" class="who me">我</div>
    <div v-else class="who bot">禾</div>

    <div v-if="message.role === 'user'" class="bubble user-bubble">
      <div v-if="message.metadata?.file_name" class="attachment-name file-chip">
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
        <span>{{ message.metadata.file_name }}</span>
      </div>
      <div v-if="message.content" class="user-text">{{ message.content }}</div>
    </div>

    <div v-else class="bubble assistant-bubble">
      <div class="md-content" v-html="renderedContent" />
      <span v-if="message.streaming" class="cursor">▍</span>

      <div v-if="structured" class="result-card">
        <div class="rh">
          <span>{{ structuredTitle }}</span>
          <span v-if="structured.type === 'list' && confidence !== null" class="tag green">
            置信度 {{ confidence }}
          </span>
          <span v-else-if="structured.type === 'quote'" class="tag blue">{{ quoteCount }} 项</span>
          <span v-else class="tag blue">{{ sourceCount }} 个来源</span>
        </div>

        <div v-if="structured.type === 'list'" class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>品种</th>
                <th>规格</th>
                <th>数量</th>
                <th>单位</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(item, index) in listItems" :key="index">
                <td>{{ item.species }}</td>
                <td>{{ item.spec || '-' }}</td>
                <td class="num">{{ item.quantity }}</td>
                <td>{{ item.unit }}</td>
              </tr>
            </tbody>
          </table>
          <div v-if="listOverflow" class="more-hint">仅展示前 5 项，查看全部请打开结果面板</div>
        </div>

        <div v-else-if="structured.type === 'quote'" class="card-summary">
          已解析 <b>{{ quoteCount }}</b> 项供应商报价
          <span v-if="fileName" class="cell-muted"> · {{ fileName }}</span>
        </div>

        <div v-else class="card-summary">
          <template v-if="sources.length">
            <span v-for="source in sources" :key="source" class="src-chip">{{ source }}</span>
          </template>
          <span v-else class="cell-muted">已生成知识库回答，可展开查看检索依据</span>
        </div>

        <div class="rf">
          <button class="btn sm primary" type="button" @click="$emit('open-result')">
            {{ actionLabel }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import MarkdownIt from 'markdown-it'

const md = new MarkdownIt({ breaks: true, linkify: true })

const props = defineProps({
  message: { type: Object, required: true },
})

defineEmits(['open-result'])

const renderedContent = computed(() => {
  if (props.message.role === 'assistant') {
    return md.render(props.message.content || '')
  }
  return ''
})

const structured = computed(() => {
  const inline = props.message.structured
  const meta = props.message.metadata
  const value =
    inline ||
    (meta?.structured_type && meta?.structured_data
      ? { type: meta.structured_type, data: meta.structured_data }
      : null)
  if (!value || value.type === 'route_confirm') return null
  return ['list', 'quote', 'knowledge'].includes(value.type) ? value : null
})

const structuredTitle = computed(
  () =>
    ({
      list: '结构化结果 · 采购明细草稿',
      quote: '结构化结果 · 供应商报价',
      knowledge: '知识库回答 · 检索来源',
    })[structured.value?.type] || '结构化结果',
)

const listItems = computed(() => (structured.value?.data?.items ?? []).slice(0, 5))
const listOverflow = computed(() => (structured.value?.data?.items?.length ?? 0) > 5)
const quoteCount = computed(() => structured.value?.data?.items?.length ?? 0)
const fileName = computed(() => structured.value?.data?.file_name || '')
const sources = computed(() => structured.value?.data?.sources ?? [])
const sourceCount = computed(() => sources.value.length)
const confidence = computed(() => {
  const value = structured.value?.data?.confidence
  return value === null || value === undefined ? null : Number(value).toFixed(2)
})
const actionLabel = computed(() => {
  if (structured.value?.type === 'knowledge') return '查看依据'
  if (structured.value?.type === 'quote') return '查看 / 保存报价'
  return '查看 / 编辑'
})
</script>

<style scoped>
.message-bubble {
  display: flex;
  gap: 12px;
  max-width: 820px;
  align-items: flex-start;
}

.message-bubble.user {
  margin-left: auto;
  flex-direction: row-reverse;
}

.who {
  width: 32px;
  height: 32px;
  border-radius: 9px;
  flex: none;
  display: grid;
  place-items: center;
  background: var(--forest-2);
  color: #fff;
  font-size: 13px;
  font-weight: 700;
}

.who.me {
  background: #afcabf;
}

.bubble {
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 12px 14px;
  font-size: 14px;
  line-height: 1.75;
  box-shadow: var(--shadow);
  min-width: 0;
  word-break: break-word;
}

.user-bubble {
  background: var(--forest-2);
  border-color: var(--forest-2);
  color: #fff;
}

.user-text {
  white-space: pre-wrap;
}

.attachment-name {
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: 320px;
  margin-bottom: 8px;
  font-size: 12px;
  overflow-wrap: anywhere;
}

.file-chip {
  padding: 8px 12px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.14);
}

.md-content :deep(p) {
  margin: 0 0 6px;
}

.md-content :deep(p:last-child) {
  margin-bottom: 0;
}

.md-content :deep(ul),
.md-content :deep(ol) {
  padding-left: 20px;
  margin: 4px 0;
}

.md-content :deep(code) {
  background: var(--line-2);
  padding: 1px 4px;
  border-radius: 3px;
  font-size: 13px;
}

.md-content :deep(pre) {
  background: #2b2b2b;
  color: #f8f8f2;
  padding: 10px;
  border-radius: 6px;
  overflow-x: auto;
  font-size: 13px;
}

.cursor {
  animation: blink 1s step-end infinite;
  color: var(--leaf);
}

@keyframes blink {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0;
  }
}

.result-card {
  margin-top: 10px;
  border: 1px solid var(--line);
  border-radius: 10px;
  overflow: hidden;
}

.result-card .rh {
  background: var(--leaf-soft);
  padding: 9px 12px;
  font-size: 12px;
  font-weight: 700;
  color: var(--forest-2);
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.table-wrap {
  overflow-x: auto;
}

.result-card table {
  width: 100%;
  border-collapse: collapse;
}

.result-card th {
  text-align: left;
  font-size: 11px;
  font-weight: 600;
  color: var(--muted);
  padding: 8px 12px;
  background: #fff;
  border-bottom: 1px solid var(--line-2);
  white-space: nowrap;
}

.result-card td {
  padding: 8px 12px;
  font-size: 12.5px;
  border-bottom: 1px solid var(--line-2);
}

.result-card tbody tr:last-child td {
  border-bottom: none;
}

.more-hint {
  padding: 6px 12px;
  color: var(--muted-2);
  font-size: 11px;
}

.card-summary {
  padding: 12px;
  font-size: 13px;
  color: var(--ink);
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.src-chip {
  font-size: 11px;
  padding: 3px 9px;
  border-radius: 6px;
  background: var(--paper);
  border: 1px solid var(--line);
  color: var(--muted);
}

.rf {
  padding: 10px 12px;
  display: flex;
  gap: 8px;
  background: #f8fbfa;
}
</style>
