# AI Hub 交接与当前进度

更新时间：2026-11-30。优先阅读本页，再读具体规范；不要把讨论草案当作已实现事实。

## 项目定位与边界

安静的个人 AI 门户，聚合维护优质公开来源，后续承载个人联系方式、群聊入口与广告合作。用户决定栏目与内容，逐个迭代；当前首先讨论重置监控。

- 仓库：https://github.com/anjing-le/ai-hub
- 正式站：https://ai-hub.anjing.cc/
- 技术：原生 HTML/CSS/JS，纯静态，无运行依赖、服务端、数据库或前端管理凭据。
- main 推送触发 Cloudflare Pages 发布。GitHub Actions 独立校验构建，不是 Pages 部署门禁。以线上 build-info.json commit 核对发布，不能仅看 push 成功。

## 已完成

- 双模块、7 栏目及横向扩展/收起框架，蜡笔视觉、手写字体、响应式、地址栏不变，详见 [当前规范](design.md)。
- 底部同一行社交入口与窄广告预留位。所有账号、群号、二维码、链接及广告内容仍空白。
- 独立正式域名、GitHub 自动部署链路、哈希静态资源、构建版本标记。
- 免费 Cloudflare Web Analytics，仅正式域名加载、spa=false。它记录站点流量，不提供现成的广告曝光/点击统计；详见 [统计说明](analytics.md)。保留 HTML no-transform，避免父域统计重复注入。
- 24 个来源对应7栏目：[人类清单](data-sources.md)、[机器清单](../public/data/sources.json)。已保存一次性 HTTP/GitHub 核验记录，构建会校验来源映射。
- 来源登记提交：a4310f7d953f4a21c8f7feefd1828eebc69b40d2；当时构建、CI 和正式域名 sources.json 均核对通过。

## 尚未完成

业务内容仍全部为空。没有自动采集、数据刷新、重置监控 UI、排行榜结果、文章、推荐条目、推送提醒或商业广告；24 个来源是候选登记，不是24个已运行的监控。

首次正式内容上线时需复核 noindex/robots 策略，当前占位页不收录。来源授权与长期稳定性未因 HTTP 200 而完成确认。

## 下一步范围

用户当前要求：先调查两个重置站的核心数据，讨论本栏目简述和详情展示什么。已给出 [内容设计草案](reset-monitoring.md)，用户尚未逐项确认；下一位 agent 可继续打磨内容、布局和状态文案，勿直接将建议全部当成固定需求。

用户本轮仅要求同步设计进度并交接，没有要求本轮实现重置监控或启用定时任务。

## 代码与验证入口

- index.html：页面壳与底部入口；public/app.js：栏目、内存状态与交互；public/app.css：样式。
- data-summary-slot / data-content-slot：后续简述与详情挂载位置，当前栏目 news/reset。
- public/data/sources.json：栏目来源登记；scripts/check-sources.mjs：校验。
- npm run build：校验来源并生成 dist；npm run dev：本地静态预览4173。
- 视觉或交互更改后验证桌面/手机、键盘、触屏、展开收起、Tab 保持与无横向溢出。静态构建通过不等于视觉验收。

## 建议阅读顺序

AGENTS.md → 本页 → docs/design.md → docs/reset-monitoring.md → docs/reference-sources.md → docs/data-sources.md；涉及发布或统计再读 deployment.md / analytics.md。

可复制给新 agent 的起始提示词见 [agent-prompt.md](agent-prompt.md)。
