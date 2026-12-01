# 公开访问概况与小时趋势

2026-12-01 用户确认：时间左侧一个蜡笔火苗，hover 展示「访问概况 · 近24小时」「访问次数」及无文字坐标的小时趋势图。触屏点击与键盘聚焦同样可展开，Escape/外侧点击关闭。

## 真实数据及时间口径

- 唯一来源：Cloudflare Web Analytics GraphQL 的 rumPageloadEventsAdaptiveGroups，使用 sum.visits；不是页面浏览 count，更不是去重人数或在线人数。
- 同时限定账户、AI Hub siteTag、requestHost=ai-hub.anjing.cc、bot=0。公开 JSON 仅有总次数和24个小时汇总，不包含来源、IP、个人轨迹或管理凭据。
- 同步查询最近24个**完整小时**，截至当前整点（UTC边界对应北京时间整点）；按15分钟分组后在同一个小时内求和。显示时间解释采用北京时间。
- 未出现的小时只有在整个查询成功且结构有效时补0；接口失败不会生成全零假数据。总次数等于24个桶之和。Cloudflare adaptive 数据存在抽样时记录 sampled=true，不自行再次乘采样比例。
- 曲线采用真实数据坐标，不做随机抖动、平滑插值或模拟峰值。全0时画水平线。

## 自动更新与纯前端发布

1. .github/workflows/traffic.yml 每小时第17分钟运行，也可手动触发。GitHub 定时任务可能延迟，不承诺准点或实时。
2. scripts/sync-traffic.mjs 使用仓库 Secret CF_WEB_ANALYTICS_TOKEN 读取统计，生成 /tmp/ai-hub-traffic.json。
3. scripts/publish-traffic.mjs 用本次 GITHUB_TOKEN 将汇总 JSON 发布到同仓库独立 traffic-data 分支，只包含 traffic.json。无强推。
4. 数据提交使用 [CF-Pages-Skip] 前缀，避免每小时触发 Cloudflare Pages 构建。代码仍由 main 正常构建发布。
5. 前端从 https://raw.githubusercontent.com/anjing-le/ai-hub/traffic-data/traffic.json 读取，失败时尝试公开 GitHub Contents API，不带凭据；每5分钟检查，卡片展开期间每分钟检查。展开卡片、切回网页、网络恢复时也后台检查；请求合并并限制最短间隔1分钟，网络恢复可立即重试。URL附带分钟版本，减少旧缓存影响；后台页暂停请求。
6. 首次并行读取同源 /data/traffic.json 的最近真实备份；备份同样必须通过时效、主机名、24小时完整性和总和校验。之后不重复读取固定备份。
7. 仅在收到更新快照或数据过期时重绘数字和曲线，刷新不关闭卡片、不显示加载占位、不刷新整页；失败保留有效旧数据，过期仍按下述规则处理。数据源依然每小时采集一次。

数据有效期3小时，过期或读取失败且无有效备份时显示「—」，隐藏曲线，使用中性灰色火苗。不会用旧数字继续宣称当前热度。卡片不额外添加坐标文字、来源列表或在线人数。

## 火苗等级

占位固定，不挤动时钟，不循环闪烁：0为淡色，1–99为小暖橙，100–999增加金色内焰，1000以上增加亮色内焰和高光。这只是视觉分档，不是行业热度评分。

## 权限与验证

用户已明确同意：创建仅用于读取 Cloudflare 统计的令牌，存入 ai-hub 的 GitHub Secret。账户级令牌 ai-hub-web-analytics-read 只含 Account Analytics Read，有效期至2027-12-01；该权限覆盖本账户统计，采集脚本再限定具体站点。没有 DNS、部署、写入或令牌管理权限。令牌不写源码、日志或公开数据。

测试：npm run test:traffic，覆盖小时边界、分组求和、缺失数据与越界拒绝、过期/未来数据、域名/总和校验、火苗分档、零访问图形。

相关入口：docs/analytics.md；Cloudflare 官方 GraphQL 说明 https://developers.cloudflare.com/analytics/graphql-api/；跳过数据提交构建 https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/。

## 本轮验收

首次真实同步工作流：https://github.com/anjing-le/ai-hub/actions/runs/46577233305，读取、测试、发布均成功。首份快照截至北京时间2026-12-01 12:00，前24个完整小时共61次，24桶总和一致，sampled=false。此前后台滚动窗口的78次含12:00后的未完成小时，因此不与本组件的完整小时口径混用。

专用账户令牌仅有 Account Analytics Read，2027-12-01到期；Cloudflare权限粒度为账户级，脚本另以siteTag与正式Host过滤。密钥仅存GitHub仓库Secret，不写入代码、日志或公开JSON。浏览器只读公开汇总快照。

## 2026-12-01 更新延迟修复

现场：12:41（北京时间）之后未见 schedule 运行，原快照于15:41失效；页面此前隐藏过期数字与曲线，表现为「—」。手动运行46604275657采集与发布成功，凭据和采集链路可用；调度未触发的具体原因尚未证实。

- 定时增加至每小时17、47分；main发布也触发采集，读接口失败最多重试3次。GitHub定时调度仍非准点保证。
- 有效数据正常显示「近24小时」；超时后可展示7天以内最后一次通过结构校验的历史快照，标题改为「最近统计」，标注统计截止时间与「更新延迟」，火苗中性化。超过7天或无可信数据才显示「—」。
- 浏览器保存最近成功快照作为断网备份，拒绝较旧快照覆盖较新快照；拿到新数据后自动恢复当前统计，无需刷新整页。
- 7项测试覆盖历史数据校验、时效、UI从新鲜到延迟再恢复、零访问和失败保留。
