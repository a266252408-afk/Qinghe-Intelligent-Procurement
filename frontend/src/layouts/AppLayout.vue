<template>
  <div class="app-shell">
    <div class="sidebar-slot" :class="{ open: mobileOpen }">
      <AppSidebar />
    </div>
    <div v-if="mobileOpen" class="sidebar-mask" @click="mobileOpen = false" />

    <div class="main">
      <header class="mobile-bar">
        <button class="menu-btn" type="button" aria-label="打开导航" @click="mobileOpen = true">
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          >
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        <span class="mobile-brand">青禾智采</span>
        <span class="mobile-page">{{ pageTitle }}</span>
      </header>
      <div class="content">
        <router-view />
      </div>
    </div>

    <RouteConfirmDialog />
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import AppSidebar from '@/components/AppSidebar.vue'
import RouteConfirmDialog from '@/components/chat/RouteConfirmDialog.vue'

// 窄屏下的侧栏抽屉开关；桌面端始终展开、不使用该状态
const mobileOpen = ref(false)
const route = useRoute()
const pageTitle = computed(() => PAGE_TITLES[route.name] || '青禾智采')

const PAGE_TITLES = {
  Home: '对话',
  Orders: '采购单',
  OrderDetail: '采购单详情',
  Quotes: '报价管理',
  Approvals: '审批',
  SupplierOrders: '下单管理',
  Receipts: '收货管理',
  Knowledge: '知识库',
  MaterialMemory: '长期材料记忆',
}

// 抽屉内点击导航跳转后自动收起；选择项目/会话不跳转时保持打开
watch(
  () => route.fullPath,
  () => {
    mobileOpen.value = false
  },
)
</script>

<style scoped>
.app-shell {
  display: grid;
  grid-template-columns: 264px 1fr;
  height: 100vh;
  overflow: hidden;
  background: var(--paper);
}

.sidebar-slot {
  min-width: 0;
  min-height: 0;
  height: 100%;
}

.main {
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
}

.content {
  flex: 1;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
}

.mobile-bar {
  display: none;
  align-items: center;
  gap: 10px;
  height: 52px;
  padding: 0 14px;
  border-bottom: 1px solid var(--line);
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(6px);
  flex: none;
}

.menu-btn {
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: #fff;
  color: var(--ink);
}

.mobile-brand {
  font-family: var(--serif);
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 2px;
}

.mobile-page {
  margin-left: auto;
  font-size: 12px;
  color: var(--muted);
}

@media (max-width: 900px) {
  .app-shell {
    grid-template-columns: 1fr;
  }

  .mobile-bar {
    display: flex;
  }

  .sidebar-slot {
    position: fixed;
    inset: 0 auto 0 0;
    width: 264px;
    z-index: 60;
    transform: translateX(-100%);
    transition: transform 0.22s ease;
    box-shadow: 0 12px 40px rgba(18, 48, 38, 0.22);
  }

  .sidebar-slot.open {
    transform: none;
  }

  .sidebar-mask {
    position: fixed;
    inset: 0;
    z-index: 50;
    background: rgba(18, 48, 38, 0.35);
  }
}
</style>
