import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        // 固定 IPv4：部分环境下 localhost 会解析到 ::1，而后端只监听 127.0.0.1
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
  build: {
    // Element Plus 作为单个 vendor 库压缩后约 810KB（gzip 263KB），
    // 按需引入需额外插件，先用 900KB 阈值避免噪音警告。
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        // 拆出体积较大的第三方库，避免单个 chunk 过大并提升缓存命中
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('echarts') || id.includes('zrender')) return 'echarts'
          if (id.includes('element-plus')) return 'element-plus'
          if (
            id.includes('vue-router') ||
            id.includes('pinia') ||
            id.includes('@vue/') ||
            id.includes('/vue/')
          ) {
            return 'vue'
          }
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      // 覆盖率门禁聚焦可单元测试的逻辑层（api/stores/utils）；
      // 页面与组件由组件测试 + 构建验证，后续可逐步纳入。
      include: ['src/api/**/*.js', 'src/stores/**/*.js', 'src/utils/**/*.js'],
      exclude: ['src/**/*.test.js'],
      thresholds: {
        statements: 85,
        branches: 80,
        functions: 85,
        lines: 85,
      },
    },
  },
})
