# 马克阅读

浏览器里的 EPUB 阅读器。第一版只做一件事：**导入一本书，读完它，下次打开还在原处。**

- 技术方案：[docs/技术方案.md](docs/技术方案.md)
- 仓库约束：[AGENTS.md](AGENTS.md)（每次改动必须提交 commit，且必须附带并跑通测试）

## 当前进度

**M0（能读）已完成**：

- Vite + React + TypeScript 工程，`dev` / `build` / `test` / `typecheck` 全部可用
- 数据层：书籍、进度、阅读设置的 IndexedDB 存取（`src/core/`）
- 书籍指纹：SHA-256 去重，非安全上下文自动降级
- 导入：文件选择 + 拖拽，提取书名 / 作者 / 封面
- 书库页：封面网格、空状态、移除书籍
- 阅读页：epubjs 分页渲染，书内容隔离在 iframe 内且禁用脚本、注入 CSP
- 测试：100 个用例（数据层、导入、目录匹配、安全加固、引擎契约、位置记忆、目录面板、阅读设置、架构边界）

**M0 已在真实浏览器验证通过**（Chrome 158，文字版 EPUB）：导入 → 书库 → 打开 → 左右点击区与方向键翻页均正常。

控制台会常驻两条无害日志，属预期行为：

- `Permissions policy violation: unload is not allowed` —— epubjs 内部注册 unload 监听所致；
- `Blocked script execution ... 'allow-scripts' permission is not set` —— 沙箱正在拦截书内脚本，是安全防护生效的证据。

**M1（好用）进行中**：

- [x] 位置记忆：CFI 精确定位、重开自动恢复、CFI 失效时退回开头并提示
- [x] 目录侧栏与章节跳转（Esc / 点遮罩关闭，当前章节高亮）
- [x] 字号 / 行距 / 日夜间主题（实时生效、持久化、主题同时作用于界面）
- [ ] 进度百分比精确化（当前仍是章节粗估）
- [ ] Playwright 端到端回归

## 常用命令

```bash
npm install          # 安装依赖
npm run dev          # 本地开发（默认 http://localhost:5173）
npm run test         # 单元测试
npm run typecheck    # 类型检查
npm run build        # 生产构建
node tests/fixtures/make-fixture.mjs   # 重新生成测试用最小 EPUB
```

## 数据存在哪里

书籍、进度、设置都保存在浏览器的 **IndexedDB**（库名 `mark-reader`）。

> 清空浏览器站点数据 = 书库清空。M0 不提供导出备份，这是纯 Web 形态的已知代价，
> 已记录在技术方案的风险表中；备份功能列入 P1。

## 已知限制

- 只支持标准无 DRM 的 EPUB 2 / 3，不支持 PDF / MOBI / AZW3
- 只有分页阅读，没有滚动模式
- 单机，无账号、无云同步
- 无高亮、笔记、全文搜索
- **进度百分比是台阶式粗估**：按「第几章 / 共几章」折算，同一章内不变化，两章的书打开即显示 50%。
  位置记忆用的是 CFI（精确到段落），不受此影响。已确认「先跑通再迭代」，M1 改为按章节内位置加权，
  精确进度等 locations 生成后再替换。

## 受限环境下的安装说明

若 `npm install` 报 `spawn EPERM`（受限沙箱禁止 npm 派生子进程执行 `postinstall`），改用：

```bash
npm install --ignore-scripts --no-fund --no-audit
```

若缓存目录不在可写范围，追加 `--cache ./.npm-cache`。测试使用 `threads` 池运行
（见 `vitest.config.ts`），同样是为了避开子进程限制。
