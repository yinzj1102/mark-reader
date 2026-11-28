# 马克阅读

[![CI](https://github.com/yinzj1102/mark-reader/actions/workflows/ci.yml/badge.svg)](https://github.com/yinzj1102/mark-reader/actions/workflows/ci.yml)

浏览器里的 EPUB 阅读器。第一版只做一件事：**导入一本书，读完它，下次打开还在原处。**

- 技术方案：[docs/技术方案.md](docs/技术方案.md)
- 仓库约束：[AGENTS.md](AGENTS.md)（每次改动必须提交 commit，且必须附带并跑通测试）

## 克隆与运行

```bash
git clone https://github.com/yinzj1102/mark-reader.git
cd mark-reader
npm install
npm run dev
```

推送与拉取请求都会触发 GitHub Actions，自动跑 `typecheck` → `test` → `build`，红则阻断合并。

## 当前进度

**M0（能读）已完成**：

- Vite + React + TypeScript 工程，`dev` / `build` / `test` / `typecheck` 全部可用
- 数据层：书籍、进度、阅读设置的 IndexedDB 存取（`src/core/`）
- 书籍指纹：SHA-256 去重，非安全上下文自动降级
- 导入：文件选择 + 拖拽，提取书名 / 作者 / 封面
- 书库页：封面网格、空状态、移除书籍
- 阅读页：epubjs 分页渲染，书内容隔离在 iframe 内且禁用脚本、注入 CSP
- 测试：139 个用例（数据层、导入、存储配额、目录匹配、安全加固、引擎契约、触摸手势、位置记忆、目录面板、阅读设置、架构边界）

**M0 已在真实浏览器验证通过**（Chrome 158，文字版 EPUB）：导入 → 书库 → 打开 → 左右点击区与方向键翻页均正常。

控制台会常驻两条无害日志，属预期行为：

- `Permissions policy violation: unload is not allowed` —— epubjs 内部注册 unload 监听所致；
- `Blocked script execution ... 'allow-scripts' permission is not set` —— 沙箱正在拦截书内脚本，是安全防护生效的证据。

**M1（好用）进行中**：

- [x] 位置记忆：CFI 精确定位、重开自动恢复、CFI 失效时退回开头并提示
- [x] 目录侧栏与章节跳转（Esc / 点遮罩关闭，当前章节高亮）
- [x] 字号 / 行距 / 日夜间主题（实时生效、持久化、主题同时作用于界面）
- [x] 全书进度按章节内位置加权（章内连续增长，不再是台阶）
- [ ] 用 locations 做精确进度（M2）
- [ ] Playwright 端到端回归

**M2（稳）进行中**：

- [x] 导入前预检存储配额，不够时给出可读提示而不是抛底层异常
- [x] 首次导入成功后申请持久化存储，降低书被浏览器回收的概率
- [x] 大文件（>50MB）导入后提示体积与首次打开的耗时预期
- [x] 窄屏 / 触摸适配：两侧点击区加宽到 25%、内容区左右滑动翻页、顶栏收纳、安全区与 dvh 高度
- [ ] 大书性能验证

**PWA（可安装 / 离线）已完成**：

- [x] 可安装到桌面：应用图标（192 / 512 / maskable）、standalone 全屏、显式「安装到桌面」按钮
- [x] 离线可用：Service Worker 预缓存应用外壳（14 个文件），断网仍能打开并读已导入的书
- [x] SPA 回退：直接访问 `/read/xxx` 不会 404
- [ ] 安装对话框截图（可选，见「部署（PWA）」一节）

## 常用命令

```bash
npm install          # 安装依赖
npm run dev          # 本地开发（默认 http://localhost:5173）
npm run test         # 单元测试
npm run typecheck    # 类型检查
npm run build        # 生产构建
node tests/fixtures/make-fixture.mjs   # 重新生成测试用最小 EPUB
```

## 部署（PWA）

构建产物是纯静态文件，任何静态托管都能跑。

### 方式一：Cloudflare Workers（当前使用）

仓库根目录的 `wrangler.json` 已把 `dist` 声明为静态资源目录，所以 Cloudflare 的
`npx wrangler deploy` 有明确目标，不需要任何 Worker 脚本。

1. Cloudflare Dashboard → Workers & Pages → **Create application** → **Workers** → Connect to Git
2. 选仓库 `yinzj1102/mark-reader`
3. 构建配置：Build command `npm run build`，Deploy command `npx wrangler deploy`
4. Save and Deploy

`assets.not_found_handling = "single-page-application"` 与 `public/_redirects` 一起负责前端路由回退。

> ⚠️ `_redirects` 里**不要**写 `/*  /index.html  200`。目标 `/index.html` 自身也匹配 `/*`，
> Cloudflare 会判定为无限循环并拒绝部署（错误码 `100324`）。本项目只回退真实使用的路径：
> `/read/*  /index.html  200`。

### 方式二：Cloudflare Pages

1. Workers & Pages → Create application → **Pages** → Connect to Git
2. 选仓库，Framework preset `Vite`，Build command `npm run build`，Output `dist`
3. Save and Deploy（SPA 回退由 `public/_redirects` 保证）

Vercel / Netlify 配置相同（构建命令 `npm run build`，输出目录 `dist`）。

之后每次推送到 `main` 都会自动重新构建部署。

### 为什么必须 HTTPS

PWA 的 Service Worker、安装提示、以及 `crypto.subtle` 都只在**安全上下文**（https 或 localhost）下可用。
用局域网 `http://192.168.x.x:5173` 在手机上访问时：

- 装不了主屏幕、没有离线缓存；
- 书籍指纹降级为「文件名 + 大小 + 修改时间」，同一本书改名后会被当成两本。

### 安装到手机

手机浏览器打开部署后的 https 地址：

- **Android Chrome**：菜单 →「安装应用」或「添加到主屏幕」
- **iOS Safari**：分享 →「添加到主屏幕」

装好后全屏运行、没有地址栏；断网也能读**已导入**的书（书本来就存在本机 IndexedDB 里）。

### 图标

`public/icons/` 下的图标由脚本生成，改配色或图形后重跑：

```bash
python scripts/generate-icons.py
```

### 安装对话框的截图（可选）

Chrome 的「更丰富的安装界面」需要 manifest 里带应用截图。把**真实截图**放进 `public/screenshots/`，
构建时会自动读取图片真实尺寸写入 manifest，不需要改代码：

| 文件 | 用途 | 建议尺寸 |
|---|---|---|
| `desktop.png` | 桌面宽屏（`form_factor: wide`） | 1280×720 |
| `mobile.png` | 手机竖屏 | 720×1280 或手机实际分辨率 |

文件不存在时不会写进 manifest —— 只是安装对话框样式朴素，不会产生 404 或报错。

## 数据存在哪里

书籍、进度、设置都保存在浏览器的 **IndexedDB**（库名 `mark-reader`）。

> 清空浏览器站点数据 = 书库清空。M0 不提供导出备份，这是纯 Web 形态的已知代价，
> 已记录在技术方案的风险表中；备份功能列入 P1。

## 已知限制

- 只支持标准无 DRM 的 EPUB 2 / 3，不支持 PDF / MOBI / AZW3
- 只有分页阅读，没有滚动模式
- 单机，无账号、无云同步
- 无高亮、笔记、全文搜索
- **进度百分比是估算值**：按「已读章节数 + 章节内位置」加权折算，章内会连续增长，但各章篇幅不等时仍有偏差。
  位置记忆用的是 CFI（精确到段落），不受此影响。精确进度需要 epubjs 的 locations 生成，列入 M2。

## 受限环境下的安装说明

若 `npm install` 报 `spawn EPERM`（受限沙箱禁止 npm 派生子进程执行 `postinstall`），改用：

```bash
npm install --ignore-scripts --no-fund --no-audit
```

若缓存目录不在可写范围，追加 `--cache ./.npm-cache`。测试使用 `threads` 池运行
（见 `vitest.config.ts`），同样是为了避开子进程限制。
