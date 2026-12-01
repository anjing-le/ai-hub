
> 当前维护设计以 [数据采集与维护](docs/data-maintenance.md) 为准。下方早期搭建记录可能滞后：业务快照已接入、排行榜已切换到LLM Stats真实单来源参考，Mock已关闭；只有访问统计已自动采集，内容Agent定时维护尚未启用。

# 安静のAI小星站

安静的 AI 门户。当前为暖米白蜡笔风格的双 Tab 交互框架，业务内容留空，栏目及内容由用户逐步规划。重置监控是第一个候选模块，当前未接入。

- GitHub： https://github.com/anjing-le/ai-hub
- 本地目录：`/Users/lvxianghe/project/anjing/ai-hub.anjing.cc`
- 正式域名： https://ai-hub.anjing.cc
- Cloudflare Pages 项目：`ai-hub`
- Pages 默认地址： https://ai-hub-70l.pages.dev
- 生产分支：`main`；构建：`npm run build`；输出：`dist`；Node：22。

## 当前设计与交接

[设计与进度总览](docs/handoff.md) · [当前视觉规范](docs/design.md) · [重置监控草案（待确认）](docs/reset-monitoring.md) · [下一位 Agent 提示词](docs/agent-prompt.md)

## 开发

无第三方运行依赖，无需 npm install。

```sh
npm run build
npm run dev
```

访问 http://localhost:4173 。页面源文件为 `index.html`，静态资源放在 `public/`。

## 更新与发布

推送 `main` 后 Cloudflare Pages 从 GitHub 自动构建发布；GitHub Actions 同时执行独立构建检查并保留 7 天构建产物。Actions 检查并非部署门禁，首次部署和自动触发验收结果另见 `docs/deployment.md`。

每次构建写入 `/build-info.json`，包含 commit 和 builtAt；用它核对线上版本。HTML 每次重新验证，版本信息 no-store。回滚可在 Pages 选择历史成功部署；永久修复在 GitHub revert 后推送，不覆盖提交历史。部署失败时先看构建日志，避免盲目重复发布。

当前占位页通过 robots.txt 与 noindex 禁止收录；正式内容上线时同步调整。未安装广告或外部字体。已接入免费的 Cloudflare Web Analytics，统计加载器只在正式域名执行。后续群聊、推荐和广告由用户提供材料后接入。

## 数据更新

代码发布和监控数据刷新是两件事。当前已准备代码发布链路，数据采集、定时任务和监控 UI 均未启用。候选来源、限制和后续验收点见 `docs/reference-sources.md`。

视觉规范见 `docs/design.md`。包含 实时信息、经验库及分类空卡片，点击栏目标题横向扩宽并显示空白详情；广告、微信和二维码位已预留。无页头、页脚或虚构数据。

交互代码在 `public/app.js`，样式在 `public/app.css`。`data-summary-slot` 与 `data-content-slot` 为后续内容接入点；`data-slot` 标识广告和联系位置。Tab、详情与返回使用页面内状态，点击不改变地址栏，也不增加浏览器历史。旧 hash 链接首次打开时读取后清理。不支持 JS 时目前没有交互内容。

构建时为 CSS、JS 生成内容哈希文件名，更新后自动换 URL，避免旧资源缓存影响新版本交互。

访问统计配置、查看路径及对外口径见 `docs/analytics.md`。统计使用独立 AI Hub 站点，不将 Tab 切换当作新的整页浏览。

广告预留位位于主内容之后，标识为 `data-slot="bottom-ad"`；主内容不再为广告保留侧栏。

实时信息桌面默认三等宽栏目，经验库宽屏四栏、较窄屏两列。点击卡片内标题分割线，选中栏横向扩宽、相邻栏收窄，原位置切换为详情；再点恢复。手机单列显示。

## 数据源

当前收录用户指定的两个重置监控来源，其他栏目为空；后续在本聊天逐项积累。来源与栏目映射见 [数据源清单](docs/data-sources.md)，机器清单为 [public/data/sources.json](public/data/sources.json)。当前只登记来源，未启用自动采集。运行 `npm run check:sources` 校验；构建时也会执行。
