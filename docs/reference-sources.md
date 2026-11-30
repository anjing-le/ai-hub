# 重置监控来源

核对日期：2026-11-30。用户明确指定以下两个站点作为重置监控来源：

| 来源 | 页面地址 | 公开接口基础地址 |
| --- | --- | --- |
| Did Codex Reset | https://didcodexreset.com/zh.html | `https://didcodexreset.com/openapi/v1` |
| Agy Reset | https://agyreset.com/zh | `https://agyreset.com/openapi/v1` |

## 实测要点

- 两站提供只读 `/status`、`/records/latest`、`/records`（单页 `pageSize` 最大为 `10`）。
- `/status` 不含 `meta.generatedAt`（`currentTime` 仅为查询时间）；新鲜度以 `/records` 返回的 `meta.generatedAt` 为准。
- `/records?kind=all` 不返回已兑现（`fulfilled`）的排期记录，需结合 `/records?kind=reset_scheduled` 并按 `completionRecordId` / `relatedRecordIds` 归并事件链。
- 请求需携带明确 `User-Agent`；无标识默认脚本请求可能触发 Cloudflare `403`。
- 本项目仅提取结构化元数据与原帖/汇总站详情外链，不保存或展示任何 `text` / `translatedText` 原文与译文内容。当前通过 `npm run sync:reset` 生成同源静态快照，尚未开启后台定时任务。
