# AI Hub 交接与当前进度

更新时间：2026-12-01。本页以下为早期交接记录；当前采集、排序、跳转与跨机运行方案以 [数据维护设计](data-maintenance.md) 为准，不能据本页旧描述恢复评分、外链或信号数。

早期更新时间：2026-11-30。优先阅读本页，再读具体规范；不要把讨论草案当作已实现事实。

## 项目定位与边界

安静的个人 AI 门户，聚合维护优质公开来源，后续承载个人联系方式、群聊入口与广告合作。用户决定栏目与内容，逐个迭代。

- 仓库：https://github.com/anjing-le/ai-hub
- 正式站：https://ai-hub.anjing.cc/
- 技术：原生 HTML/CSS/JS，纯静态，无运行依赖、服务端、数据库或前端管理凭据。
- `main` 推送触发 Cloudflare Pages 发布。GitHub Actions 独立校验构建，不是 Pages 部署门禁。以线上 `build-info.json` commit 核对发布，不能仅看 push 成功。

## 已完成

- 双模块、7 栏目及横向扩展/收起框架，蜡笔视觉、手写字体、响应式、地址栏不变，详见 [当前规范](design.md)。
- 底部同一行社交入口与窄广告预留位。所有账号、群号、二维码、链接及广告内容仍空白。
- 独立正式域名、GitHub 自动部署链路、哈希静态资源、构建版本标记、免费 Cloudflare Web Analytics（见 [统计说明](analytics.md)）。
- 数据源从 0 重新积累：当前累计收录 **4 个来源**（重置监控 2 个、AI 资讯 1 个、LLM 排行榜 1 个，经验库 4 栏目为 0），见 [最新积累进度](data-sources.md)。
- **「实时信息」三栏首屏全部落地（锁高一屏 + 淡色无框分区 + 左侧锁定零抖动、右侧渐进展开）**：
  - **重置监控**：同源静态快照 [public/data/reset.json](../public/data/reset.json)（`npm run sync:reset`，零原文引用），左侧状态主角与最近记录，展开右侧显示近 53 周分布热力图。
  - **AI 资讯**：同源静态快照 [public/data/updates.json](../public/data/updates.json)（`npm run sync:aihot`，不存摘要/评语正文，保留 `attribution` 与原文链接），收起态展示「热点风向」「模型发布」「产品与实战」三块主角信息与日报判词，展开右侧显示各块 Top 5 直达列表。
  - **LLM 排行榜**：同源静态快照 [public/data/rankings.json](../public/data/rankings.json)（`npm run sync:aihot`），收起态展示「编程实测」「办公与交付」「高性价比主力」三大实战赛道榜首与单价，展开右侧显示各赛道 Top 5 对比条与价格。

## 尚未完成

- 「经验库」4 个栏目（提示词、Skill、工具、开源项目）来源仍为 0，内容保持留空。
- 尚未启用后台定时自动采集（`monitoringEnabled: false`）。
- 全站保持 `noindex` / `robots.txt` 不收录策略，底部推广与社交位仍为空；注意 `aihot.news` 来源在正式开启搜索收录、广告、赞助或导流前须取得对方书面授权（详见 [最新积累进度](data-sources.md)）。

## 代码与验证入口

- `index.html`：页面壳与底部入口；`public/app.js`：栏目、实时信息三栏渲染与横向渐进展开；`public/app.css`：样式。
- `public/data/sources.json`：栏目来源登记；`public/data/reset.json`、`public/data/updates.json`、`public/data/rankings.json`：静态快照。
- `npm run sync:reset`、`npm run sync:aihot`：按需同步快照；`npm run build`：校验来源与快照并预渲染首屏生成 `dist`；`npm run dev`：本地静态预览 `4173`。
- 视觉或交互更改后验证桌面/手机、邻栏挤压、键盘、触屏、展开收起零抖动、Tab 保持与无横向溢出。
