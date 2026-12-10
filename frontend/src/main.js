import { createApp } from 'vue'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import {
  ArrowDown,
  ChatDotRound,
  ChatLineRound,
  Checked,
  Clock,
  Collection,
  DataLine,
  Document,
  FolderOpened,
  ShoppingCart,
  Tickets,
  Cherry,
  Upload,
  Van,
} from '@element-plus/icons-vue'
import 'element-plus/dist/index.css'
import './styles/theme.css'
import zhCn from 'element-plus/es/locale/lang/zh-cn'

import App from './App.vue'
import router from './router'

const app = createApp(App)

// 只注册模板中直接使用的图标，避免打包全量图标库
const globalIcons = {
  ArrowDown,
  ChatDotRound,
  ChatLineRound,
  Checked,
  Clock,
  Collection,
  DataLine,
  Document,
  FolderOpened,
  ShoppingCart,
  Tickets,
  Cherry,
  Upload,
  Van,
}

for (const [key, component] of Object.entries(globalIcons)) {
  app.component(key, component)
}

app.use(createPinia())
app.use(router)
app.use(ElementPlus, { locale: zhCn })

app.mount('#app')
