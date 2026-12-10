<template>
  <div class="page">
    <PageHeader title="知识库" subtitle="行业规范、苗木栽植与养护资料，混合检索并附来源">
      <template #actions>
        <button v-if="isOwner" class="btn primary" type="button" @click="uploadVisible = true">
          ＋ 上传资料
        </button>
      </template>
    </PageHeader>

    <div class="split knowledge-split">
      <div class="knowledge-main">
        <div class="card search-card">
          <div class="card-b">
            <div class="search-row">
              <input
                v-model.trim="query"
                class="input"
                placeholder="输入园林工程问题或关键词检索行业知识"
                @keyup.enter="handleSearch"
              />
              <button class="btn primary" type="button" :disabled="searching" @click="handleSearch">
                {{ searching ? '检索中…' : '检索' }}
              </button>
            </div>
            <div class="quick">
              <button
                v-for="item in QUICK_QUESTIONS"
                :key="item"
                type="button"
                @click="askQuick(item)"
              >
                {{ item }}
              </button>
            </div>
          </div>
        </div>

        <div class="card answer-card">
          <div class="card-h">
            <h3>知识问答</h3>
            <span class="tag blue">混合检索 · BM25 + 向量</span>
          </div>
          <div class="card-b">
            <div v-if="answer" class="answer-content" v-html="answerHtml" />
            <div v-else-if="searched && !searching" class="empty">未找到相关结果</div>
            <div v-else class="empty">输入问题或点击上方快捷问题，开始检索行业知识</div>
            <div v-if="sources.length" class="src">
              <span v-for="source in sources" :key="source">{{ source }}</span>
            </div>
          </div>
        </div>

        <div v-if="results.length" class="card evidence-card">
          <div class="card-h">
            <h3>检索依据</h3>
            <span class="tag grey">{{ results.length }} 个分块</span>
          </div>
          <div class="card-b evidence-list">
            <div v-for="(item, index) in results" :key="index" class="evidence-item">
              <div class="evidence-head">
                <span class="evidence-source">{{ item.source_file || '未知来源' }}</span>
                <span class="cell-muted">相关度 {{ percent(item.score) }}</span>
              </div>
              <p class="evidence-content">{{ item.content }}</p>
            </div>
          </div>
        </div>
      </div>

      <div class="card docs-card">
        <div class="card-h">
          <h3>已入库资料</h3>
          <span class="tag grey">{{ industryDocs.length }} 份</span>
        </div>
        <div v-loading="docsLoading" class="docs-body">
          <el-table :data="industryDocs" style="width: 100%">
            <el-table-column label="资料名称" min-width="200" show-overflow-tooltip>
              <template #default="{ row }">{{ row.source_file }}</template>
            </el-table-column>
            <el-table-column label="分块" width="90" align="right">
              <template #default="{ row }">
                <span class="num">{{ row.chunks }}</span>
              </template>
            </el-table-column>
            <template #empty>
              <div class="empty">暂无已上传的行业文档</div>
            </template>
          </el-table>
        </div>
      </div>
    </div>

    <el-dialog v-model="uploadVisible" title="上传行业资料" width="520px">
      <div class="upload-body">
        <el-upload
          drag
          :before-upload="handleUpload"
          :show-file-list="false"
          accept=".txt,.pdf,.xlsx,.md"
        >
          <div class="drop-inner">
            <svg
              width="26"
              height="26"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#2C7D5B"
              stroke-width="1.7"
            >
              <path d="M12 16V4" />
              <path d="m7 9 5-5 5 5" />
              <path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
            </svg>
            <b>点击选择或拖拽文件到此处</b>
            <span>支持 .txt / .pdf / .xlsx / .md，解析后写入行业知识库</span>
          </div>
        </el-upload>

        <div v-if="uploadTasks.length" class="task-list">
          <div v-for="task in uploadTasks" :key="task.id" class="task-item">
            <div class="task-head">
              <span class="task-name">{{ task.name }}</span>
              <span
                class="tag"
                :class="
                  task.status === 'success' ? 'green' : task.status === 'error' ? 'red' : 'amber'
                "
              >
                {{
                  task.status === 'success' ? '已完成' : task.status === 'error' ? '失败' : '处理中'
                }}
              </span>
            </div>
            <el-progress
              :percentage="task.progress"
              :status="
                task.status === 'success'
                  ? 'success'
                  : task.status === 'error'
                    ? 'exception'
                    : undefined
              "
              :indeterminate="task.status === 'processing' || !task.progressKnown"
              :duration="2"
            />
            <div class="task-message" :class="{ 'task-error': task.status === 'error' }">
              {{ task.message }}
            </div>
          </div>
        </div>
      </div>
      <template #footer>
        <button class="btn" type="button" @click="uploadVisible = false">关闭</button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import MarkdownIt from 'markdown-it'
import { knowledgeApi } from '@/api/knowledge'
import { useAuthStore } from '@/stores/auth'
import PageHeader from '@/components/PageHeader.vue'

const authStore = useAuthStore()

const QUICK_QUESTIONS = ['香樟冬季栽植注意事项', '苗木进场验收标准', '草坪卷铺设后养护']

const query = ref('')
const answer = ref('')
const results = ref([])
const searched = ref(false)
const searching = ref(false)
const industryDocs = ref([])
const docsLoading = ref(false)
const uploadVisible = ref(false)
const uploadTasks = ref([])
const markdown = new MarkdownIt({ html: false, breaks: true, linkify: false })

const answerHtml = computed(() => markdown.render(answer.value))
const isOwner = computed(() => authStore.role === 'owner')
const sources = computed(() => [
  ...new Set(results.value.map((item) => item.source_file).filter(Boolean)),
])

onMounted(() => {
  authStore.refresh().catch(() => {})
  loadIndustryDocs()
})

async function loadIndustryDocs() {
  docsLoading.value = true
  try {
    industryDocs.value = await knowledgeApi.listIndustryDocs()
  } catch {
    industryDocs.value = []
  } finally {
    docsLoading.value = false
  }
}

async function handleSearch() {
  if (!query.value.trim()) return
  searching.value = true
  searched.value = true
  answer.value = ''
  results.value = []
  try {
    const data = await knowledgeApi.search(query.value.trim())
    answer.value = data?.answer || ''
    results.value = Array.isArray(data) ? data : (data?.results ?? [])
  } catch {
    answer.value = ''
    results.value = []
  } finally {
    searching.value = false
  }
}

function askQuick(text) {
  query.value = text
  handleSearch()
}

async function handleUpload(file) {
  // 使用 reactive 保留插入列表后的响应式引用，确保上传回调能实时驱动进度条
  const task = reactive({
    id: `${Date.now()}-${file.uid || file.name}`,
    name: file.name,
    progress: 0,
    progressKnown: false,
    status: 'uploading',
    message: '正在上传文件...',
  })
  uploadTasks.value.unshift(task)
  const formData = new FormData()
  formData.append('file', file)
  try {
    const data = await knowledgeApi.uploadIndustry(formData, (event) => {
      if (!event.total) return
      task.progressKnown = true
      const percent = Math.round((event.loaded / event.total) * 100)
      task.progress = Math.min(99, percent)
      task.status = percent >= 100 ? 'processing' : 'uploading'
      task.message =
        percent >= 100
          ? '文件已上传，正在解析、清洗并写入向量库...'
          : `文件上传中（${task.progress}%）...`
    })
    task.progress = 100
    task.status = 'success'
    task.message = `已完成解析并写入知识库，共生成 ${data?.chunks ?? 0} 个知识分块。`
    ElMessage.success(`已上传：${file.name}`)
    await loadIndustryDocs()
  } catch (error) {
    task.status = 'error'
    task.message = getUploadError(error)
  }
  return false
}

function getUploadError(error) {
  return (
    error.response?.data?.msg ||
    error.response?.data?.detail ||
    error.message ||
    '上传失败，请查看后端日志。'
  )
}

function percent(value) {
  const num = Number(value)
  return Number.isNaN(num) ? '—' : `${(num * 100).toFixed(0)}%`
}
</script>

<style scoped>
.knowledge-split {
  grid-template-columns: 1.55fr 1fr;
}

.knowledge-main {
  display: grid;
  gap: 16px;
  min-width: 0;
}

.search-card .card-b {
  padding: 14px 18px;
}

.search-row {
  display: flex;
  gap: 10px;
}

.quick {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 12px;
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

.answer-content {
  line-height: 1.9;
  font-size: 14px;
}

.answer-content :deep(p) {
  margin: 0 0 10px;
}

.answer-content :deep(p:last-child) {
  margin-bottom: 0;
}

.answer-content :deep(ul),
.answer-content :deep(ol) {
  margin: 0 0 10px;
  padding-left: 22px;
}

.src {
  margin-top: 14px;
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.src span {
  font-size: 11px;
  padding: 3px 9px;
  border-radius: 6px;
  background: var(--paper);
  border: 1px solid var(--line);
  color: var(--muted);
}

.evidence-list {
  display: grid;
  gap: 12px;
}

.evidence-item {
  border: 1px solid var(--line-2);
  border-radius: 8px;
  padding: 10px 12px;
}

.evidence-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.evidence-source {
  font-size: 12px;
  font-weight: 600;
  color: var(--forest-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.evidence-content {
  margin-top: 6px;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--muted);
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.docs-body {
  padding: 4px 8px 8px;
}

.upload-body {
  display: grid;
  gap: 14px;
}

.drop-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.drop-inner b {
  font-size: 14px;
  color: var(--ink);
  margin-top: 4px;
}

.drop-inner span {
  font-size: 12px;
  color: var(--muted-2);
}

.task-list {
  display: grid;
  gap: 12px;
}

.task-item {
  border: 1px solid var(--line-2);
  border-radius: 8px;
  padding: 10px 12px;
}

.task-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 6px;
}

.task-name {
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.task-message {
  margin-top: 6px;
  color: var(--muted-2);
  font-size: 12px;
}

.task-error {
  color: var(--danger);
}

@media (max-width: 1180px) {
  .knowledge-split {
    grid-template-columns: 1fr;
  }
}
</style>
