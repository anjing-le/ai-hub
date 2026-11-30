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
- 来源登记结构和校验保留。2026-11-30 按用户最新要求清空此前全部24个来源及核验记录，之后用户明确重新指定两个重置站点，当前累计2（其余栏目0）；见 [最新积累进度](data-sources.md)。

## 尚未完成

业务内容仍全部为空。没有自动采集、数据刷新、重置监控 UI、排行榜结果、文章、推荐条目、推送提醒或商业广告；已登记两个用户指定来源，但均未接入。

首次正式内容上线时需复核 noindex/robots 策略，当前占位页不收录。来源授权与长期稳定性未因 HTTP 200 而完成确认。

## 下一步范围

用户最新要求：本聊天用于逐次搜集与积累数据源，旧来源全部清空，每次新增收录后展示最新进度。仅重新收录用户明确指定的 Did Codex Reset 和 Agy Reset，不得自动恢复其他旧来源，也不擅自开启定时采集。每次更新后在聊天直接贴完整清单，并推送核对线上。

[重置监控草案](reset-monitoring.md)保留供另一个 agent 打磨，但它不是已确认规格，来源相关事实需重新核对。

## 代码与验证入口

- index.html：页面壳与底部入口；public/app.js：栏目、内存状态与交互；public/app.css：样式。
- data-summary-slot / data-content-slot：后续简述与详情挂载位置，当前栏目 news/reset。
- public/data/sources.json：栏目来源登记；scripts/check-sources.mjs：校验。
- npm run build：校验来源并生成 dist；npm run dev：本地静态预览4173。
- 视觉或交互更改后验证桌面/手机、键盘、触屏、展开收起、Tab 保持与无横向溢出。静态构建通过不等于视觉验收。

## 建议阅读顺序

AGENTS.md → 本页 → docs/design.md → docs/reset-monitoring.md → docs/reference-sources.md → docs/data-sources.md；涉及发布或统计再读 deployment.md / analytics.md。

可复制给新 agent 的起始提示词见 [agent-prompt.md](agent-prompt.md)。
