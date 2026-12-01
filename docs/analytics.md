# AI Hub 访问统计

2026-11-30 接入免费的 Cloudflare Web Analytics，项目继续为纯静态前端。

## 配置

- 独立统计站点主机名：`ai-hub.anjing.cc`。
- Site ID：`a090866f0d144347b8bb36fd78c74aa4`。
- 使用手动安装，未改动父域名 `anjing.cc` 的现有统计配置。父域名已开启自动注入，本页面 HTML 设置 `Cache-Control: no-transform` 阻止继承注入，确保只有独立 beacon；不要再开启 Pages 自动注入或重复插入。依据 Cloudflare Web Analytics FAQ 的 automatic setup 说明。
- `public/analytics.js` 仅在 `location.hostname === 'ai-hub.anjing.cc'` 时加载官方脚本。本地、Pages 默认域名与预览地址不加载。
- 官方 beacon 中的 token 是公开站点标识，不是可管理账户的 API 凭据。项目不保存 Cloudflare 管理凭据。
- `spa: false`：采用整页浏览口径，不把 Tab/详情切换重复计作页面浏览。当前不提供按分类的访问报表或广告曝光、点击统计。
- 构建自动为统计加载器生成哈希文件名，避免更新缓存问题。

## 查看和对外使用

登录 Cloudflare → Analytics → Web analytics → 选择 `ai-hub.anjing.cc`。查看报表时同时限定 Host 等于 `ai-hub.anjing.cc`，避免把其他主机名纳入合作材料。

对广告主展示同一时间窗口（建议近 30 天）的 Page views、Visits、来源和国家/地区，并注明统计平台、时区、日期和过滤条件。保留排除 bot 的过滤。Visits 不等同于去重自然人数，站点浏览量不等同于广告曝光或点击。

从安装生效后开始积累，不能补录此前历史。验收访问本身会产生少量流量；广告拦截、禁用 JS 或网络失败可能漏报。不要把测试访问包装成真实受众增长。

## 验证与限制

已用本地运行验证加载器只针对正式域名执行，并确认使用 spa=false；正式发布后核对构建 SHA、浏览器 beacon 加载与上报响应。后台报表存在处理延迟，HTTP 成功不等于已经产生完整的长期报表。

官方文档：
- https://developers.cloudflare.com/web-analytics/about/
- https://developers.cloudflare.com/web-analytics/get-started/web-analytics-spa/
- https://developers.cloudflare.com/web-analytics/data-metrics/high-level-metrics/
- https://developers.cloudflare.com/web-analytics/faq/

## 公开概况

2026-12-01 增加时间左侧火苗：仅公开真实访问次数与24小时分时汇总，按最近24个完整小时统计。专用只读凭据放在仓库 Secret，由 GitHub Actions 每小时同步；数据走独立 traffic-data 分支，页面依然纯前端。实现与时效规则见 [traffic-widget.md](traffic-widget.md)。
