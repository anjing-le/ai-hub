# 重置监控：第一版设计与实现说明

更新：2026-11-30。状态：**第一版前端与同源静态快照已落地，严格不引用任何原文或译文正文；后台定时采集尚未启用。**

## 1. 数据接入与零原文引用原则

- 来源：[Did Codex Reset](https://didcodexreset.com/zh.html)（`/openapi/v1`）、[Agy Reset](https://agyreset.com/zh)（`/openapi/v1`）。
- 同步脚本：`npm run sync:reset`（[scripts/sync-reset.mjs](../scripts/sync-reset.mjs)）拉取 `/status`、`/records?kind=all` 与 `/records?kind=reset_scheduled`，输出同源静态快照 [public/data/reset.json](../public/data/reset.json)。
- **零原文引用**：同步阶段直接丢弃 `text` 与 `translatedText` 字段，构建校验（[scripts/check-sources.mjs](../scripts/check-sources.mjs)）强制断言快照不含这两个字段。界面所有说明均由结构化枚举字段（重置类型、套餐、模型范围、排期精度、确认来源）拼装客观中文短句，并通过外链追溯至 X 原帖与汇总站记录。

## 2. 收起态（简况）设计

- 固定顺序：上 `Codex`、下 `Antigravity`、底部共用快照时间与公开信号声明。
- `Codex` 同时展示 `最近重置卡`（注明存入可用次数、不自动清零）与 `最近全局重置`，有活跃排期时置顶显示。
- `Antigravity` 展示 `最近全局重置` 并突出模型适用范围（如 `仅 Gemini 配额`、`指定模型：Gemini · Argon`、`全部模型`）。
- 使用容器查询适配相邻栏展开时的窄栏挤压（`minmax(150px, 1fr)`），自动折行不溢出。

## 3. 展开态（详情）设计

- 点击栏目标题横向展开至 `2.8fr`，原位替换简述，不修改地址栏 hash、路径或查询参数。
- **顶部说明条**：提示公开公告不等于个人账户常规 5 小时 / 每周窗口，标注 `北京时间 (UTC+8)` 与来源快照时间；超过 6 小时未同步自动升级为过期提示条。
- **双产品当前定论卡**：桌面双列并排、窄屏单列堆叠，直出两款产品的当前结论、待执行排期、最近重置卡 / 全局重置（Agy 额外补充上次全模型重置）。
- **归并事件时间线**：通过 `completionRecordId` 与 `relatedRecordIds` 将同一事件的「排期预告 → 完成确认」合并为单条事件卡，支持 `全部 / Codex / Antigravity` 内存筛选与每次 `+8` 条加载更多，每条附原帖或人工确认追溯标记。

## 4. 关键语义边界

- 公开公告 ≠ 个人账户额度；重置卡（`banked`）≠ 当前窗口自动清零；排期过窗（`elapsed`）≠ 已确认完成。
- 按日排期不伪造精确秒数，不设秒级倒计时；发帖确认记录未提供后台生效秒数时如实标注。
- 快照新鲜度以来源 `meta.generatedAt` 为准（不把 `/status.currentTime` 当作更新时间）：`≥ 2 小时` 提示快照较旧，`≥ 6 小时` 显式切换为 `数据已过期`，读取失败显示 `暂不可用`。
