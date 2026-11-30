# 重置监控候选数据源

核对日期：2026-11-30。已纳入[全站数据源清单](data-sources.md)，本轮登记来源，不启用监控。

| 来源 | 用户提供的页面 | API 文档 | 基础地址 |
| --- | --- | --- | --- |
| Did Codex Reset | https://didcodexreset.com/zh.html | https://didcodexreset.com/zh/api.html | https://didcodexreset.com/openapi/v1 |
| Agy Reset | https://agyreset.com/zh | https://agyreset.com/api | https://agyreset.com/openapi/v1 |

两者提供匿名只读 `/status`、`/records/latest`、`/records`，文档限额均为每出口 IP 每小时 60 次，与 MCP 共享额度。后续优先使用公开 API，不抓取网页 DOM。

这些是第三方依据公开信息整理的重置信号，并非官方账户额度接口，不能据此断言某位用户已重置或剩余额度。页面有群聊、通知及产品引流入口，不构成其实际营收的证据。

## 后续接入前检查

- 在正式浏览器验证 CORS；文档可用不等于浏览器跨域读取已验收。
- 核实再发布、缓存及商业使用条件，保留原站和原始公告来源。公开可访问不等于已确认商用授权。
- 推荐定时任务读取并生成同源静态 JSON，前端仍为纯静态；具体频率由内容需求确定，不在本轮启用采集。
- 区分来源快照时间 `meta.generatedAt`、本次抓取时间及公告/生效时间；`currentTime` 不是来源更新时间。
- `null` 表示未知，不当作 0；排期不当作已完成；`elapsed` 不当作已兑现。
- 用 `signalId` 去重，保留版本与原始来源；发生 429 按 Retry-After 退避；失败时显示未知/过期，不沿用绿色成功状态。
- 全局重置、banked 重置与个人账户额度分别展示；套餐、模型与适用窗口不丢失。

本轮已验证：两站 `/status` 与 `/records/latest?lang=zh-CN` 均返回有效 JSON，响应携带 Access-Control-Allow-Origin: *；latest 含 meta.generatedAt 与信号字段。记录见 [HTTP 快照](sources/http-checks-2026-11-30.json)。字段以实际响应为准，不假定每次都有版本号。

暂未验证：正式浏览器 CORS、完整分页、长期可用性、再发布及商业授权。未配置任何自动监控或消息推送。
