# UI-035 PLAYFORM

## 项目定位

将用户确认的 Figma UI-035 PLAYFORM 设计实现为真实、可运行、可交互、可部署的网站。本项目独立于 AI UI 资产管理中心，不承担其他 UI 作品的归档和开发任务。

## 当前阶段

七页桌面 Web App 已完成第七阶段的本地交付。以 1440 × 960 为视觉基准，最终视觉签收待确认。

可创建项目草稿、查看规则、编辑初始棋盘、维护组件母版参数、运行本地试玩、分析记录并预览打印拼版。编辑草稿、已保存版本和试玩状态彼此独立。试玩支持二至三人、六轮、合法落子、计分、撤销和刷新恢复。

- [七页展示](https://www.figma.com/design/T4UJpJCXhUP4puWiyrScwS?node-id=6-306)
- [正式高保真编辑源](https://www.figma.com/design/T4UJpJCXhUP4puWiyrScwS?node-id=1-26)
- [原创棋盘与游戏资产](https://www.figma.com/design/T4UJpJCXhUP4puWiyrScwS?node-id=1-31)
- [组件与变量](https://www.figma.com/design/T4UJpJCXhUP4puWiyrScwS?node-id=1-27)

## 目录用途

- `docs/01_Design_Brief/`：设计任务卡。
- `docs/02_Development_Plan/`：开发计划。
- `docs/03_Task_Records/`：任务记录。
- `docs/04_Acceptance/`：验收资料。
- `figma-screens/`：Figma 设计稿及关键页面视觉参考。
- `assets/source/`：原始图片、插画、图标等视觉素材。
- `src/`：正式业务代码。
- `public/`：网站运行所需的静态资源。
- `tests/`：Vitest 规则验证和 Playwright 浏览器验收。

## 后续资料

后续设计参考、原始素材和文档分别放入上述对应目录，也可在任务中提供链接或文件。新增规则需要版本化，现有试玩仍使用创建时的快照。

## 技术与部署

应用采用 Vue 3、TypeScript、Vite、Pinia、Vue Router、自定义 CSS 与 SVG。数据保存在浏览器 localStorage。

在项目目录用 Node.js 22.12+ 或 24 和 npm 执行：

```powershell
npm ci
npm run dev
```

打开终端显示的地址（默认 http://localhost:5173），从项目库进入「编辑棋盘」或「继续 TEST-004」。试玩由当前浏览器的 localStorage 保存，使用原来的地址和端口重新进入即可恢复。

```powershell
npm test
npm run build
npm run test:e2e
```

浏览器测试默认使用已安装的 Microsoft Edge，并在 4176 端口自动启动 Vite。也可通过 `PLAYFORM_BROWSER_CHANNEL` 指定已安装的 Chrome。

## GitHub Pages 部署

在线演示入口：[PLAYFORM](https://gielensras471-creator.github.io/PLAYFORM/)。

仓库 **Settings → Pages → Source** 选择 **GitHub Actions**。推送到 `main` 会自动触发 **Deploy PLAYFORM to GitHub Pages**，也可在 **Actions** 页选择该工作流并用 **Run workflow** 手动运行。工作流在 Node.js 24 上安装锁定依赖、运行规则测试、构建并发布 `dist/`。

生产构建使用 `/PLAYFORM/`，本地开发仍从根路径启动。Vue Router 使用哈希路由。线上试玩数据保存在访问者当前浏览器，和本地开发地址的存储各自独立。

本地验收覆盖 8 项 Vitest 规则测试和 7 项 Edge 浏览器测试。详见[验收报告](docs/04_Acceptance/本地验收报告.md)。

原型导出提供已保存版本、清单和拼版预览。真实 PDF/PNG 生成、完整单实例属性编辑和逐层矢量编辑尚未实现。
