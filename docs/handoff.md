# AI Hub 交接与当前进度

更新时间：2026-11-30。优先阅读本页，再读具体规范；不要把讨论草案当作已实现事实。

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
- 数据源从 0 重新积累：当前收录用户指定的 2 个重置监控来源（其余 6 栏目为 0），见 [最新积累进度](data-sources.md)。
- **「重置监控」第一版落地**：同源静态快照 [public/data/reset.json](../public/data/reset.json)（由 `npm run sync:reset` 拉取归并，严格零原文引用）+ 收起态差异化双产品摘要（含窄栏容器查询适配）+ 展开态双产品并排定论卡与归并事件时间线（详见 [重置监控说明](reset-monitoring.md)）。

## 尚未完成

- 其余 6 个栏目（AI 资讯、LLM 排行榜、提示词、Skill、工具、开源项目）来源仍为 0，内容保持留空。
- 重置监控尚未开启后台定时自动刷新（快照超过 6 小时会自动显式切换为 `数据已过期` 状态，不伪装实时运行）。
- 全站多数栏目与底部推广/社交位仍为空，当前继续保持 `noindex` / `robots.txt` 不收录策略，待主要栏目充实后复核。

## 代码与验证入口

- `index.html`：页面壳与底部入口；`public/app.js`：栏目、重置监控渲染、内存状态与交互；`public/app.css`：样式。
- `public/data/sources.json`：栏目来源登记；`public/data/reset.json`：重置监控无原文结构化快照。
- `npm run sync:reset`：按需同步重置监控快照；`npm run build`：校验来源与快照并生成 `dist`；`npm run dev`：本地静态预览 `4173`。
- 视觉或交互更改后验证桌面/手机、邻栏挤压、键盘、触屏、展开收起、Tab 保持与无横向溢出。
