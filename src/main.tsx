import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { registerSW } from 'virtual:pwa-register'
import App from './app/App'
import './ui/theme.css'

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('缺少 #root 挂载点')

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
)

// 只注册一次，且不阻塞首屏渲染。
// 离线能力是纯优化：不支持的浏览器（或 http 环境）里 registerSW 会静默失败，
// 不能因为注册失败影响正常使用。
if ('serviceWorker' in navigator) {
  registerSW({ immediate: true })
}
