# 数据源积累与最新进度

## 2026-12-07 模型发布补充后最新清单（15入口，以本节为准）

本轮新增3个公开渠道，已完成单轮采集并接入news任务，随配置周期更新；不新增另一套定时器。

- 重置2：Did Codex Reset、Agy Reset。
- 资讯与模型发布6：AIHOT资讯、TLDR AI、AIBase日报、MiniMax官方发布、Hugging Face模型发布博客、Vercel AI Gateway模型上架。
- 排行榜7：AIHOT榜单、LLM Stats、EQ-Bench、SWE-bench、Artificial Analysis、Arena、Megaton。
- 经验库：提示词0、Skill 0、工具0、开源项目0。

入口：MiniMax https://ir.minimax.io/news-events/new-releases ，HF https://huggingface.co/blog/feed.xml ，Vercel https://vercel.com/atom 。MiniMax为官方发布索引；HF含官方编辑和发布者/社区作者文章，不统称HF官方模型；Vercel是平台接入公告。只有Vercel原帖才是其上架事件原始出处，不当作模型首次发布。模型保留14天，其他资讯48小时，参数见config/news-policy.json。以下为历史进度。

## 2026-12-02 当前完整清单（12入口，以本节为准）

- 重置监控2：Did Codex Reset、Agy Reset。
- AI资讯3：AIHOT资讯、TLDR AI、AIBase日报。
- 排行榜7：AIHOT榜单、LLM Stats、EQ-Bench Creative Writing、SWE-bench、Artificial Analysis、Arena、Megaton V-Benchmark。
- 经验库：提示词0、Skill 0、工具0、开源项目0。

本轮新增Megaton人工核对快照，已用于正式视频展示；写作切换到已有Arena的写作/文学/语言分榜，不重复计数。AA/Arena/Megaton自动采集未启用。EQ/AA视频留作交叉参考，不覆盖新主榜。最新规则与比较依据见source-review-2026-12-02.md，下文为历史进度。

更新时间：2026-11-30。当前累计 **4 个来源**：涵盖「重置监控」（2 个）、「AI 资讯」（1 个）与「LLM 排行榜」（1 个），均已完成公开入口核验并接入同源最小化静态快照（保留 `attribution` / `canonical` 与原文入口，不搬运原文、摘要正文或整份榜单，尚未启用后台定时采集）。「经验库」下四个栏目仍保持清空。

## 栏目进度

| 栏目 | 已收录 | 待核验 | 已接入 |
| --- | ---: | ---: | ---: |
| 重置监控 | 2 | 0 | 2 |
| AI 资讯 | 1 | 0 | 1 |
| LLM 排行榜 | 1 | 0 | 1 |
| 提示词 | 0 | 0 | 0 |
| Skill | 0 | 0 | 0 |
| 工具 | 0 | 0 | 0 |
| 开源项目 | 0 | 0 | 0 |

## 积累方式

在本聊天逐次搜集、讨论和积累。每次实际收录后同步 [机器清单](../public/data/sources.json)，并向用户展示本次新增、所属栏目、用途和核验状态，以及全部栏目的最新累计数量；每次直接在聊天里贴出完整最新清单，不只发送链接。每次修改推送并核对线上清单，不要求用户本地预览。没有新收录时不虚增进度，不未经要求开启后台定时搜索。

每个来源记录：稳定 ID、名称、网址、栏目、可提供内容、更新入口、核验状态、限制和再发布条件。已登记、已核验、已接入分别统计；登记不代表已启用自动定时监控或值得推荐。

内容引用已登记来源 ID、原文链接、发布时间（未知留空）和读取时间。展示结构化客观短述与原文入口；不引用原帖全文、译文、图片或整份榜单。

## 本次变更

- 2026-11-30：清空此前 24 个来源与对应核验记录，保留 7 个栏目、校验机制和页面框架。
- 2026-11-30：收录用户指定的 Did Codex Reset 与 Agy Reset，完成「重置监控」同源静态快照（`public/data/reset.json`）。
- 2026-11-30：按用户明确要求收录 AIHOT 资讯与热点（`aihot-updates`）及 AIHOT 大模型排行榜（`aihot-leaderboard`），生成 `public/data/updates.json` 与 `public/data/rankings.json` 最小化静态快照，完成「实时信息」三栏首屏呈现与横向展开交互；同时如实标注限流与后续开启搜索收录、广告、赞助或导流前的书面授权要求。

## 当前来源

| 栏目 | 来源 | 链接 | 更新入口 | 状态 |
| --- | --- | --- | --- | --- |
| 重置监控 | Did Codex Reset | https://didcodexreset.com/zh.html | `https://didcodexreset.com/openapi/v1/status?lang=zh-CN` | `http_json_verified` · 已接入静态快照（未开定时采集） |
| 重置监控 | Agy Reset | https://agyreset.com/zh | `https://agyreset.com/openapi/v1/status?lang=zh-CN` | `http_json_verified` · 已接入静态快照（未开定时采集） |
| AI 资讯 | AIHOT 资讯与热点 | https://aihot.news/ | `https://aihot.news/api/v1/items?mode=selected&window=7d&limit=20` | `http_json_verified` · 已接入静态快照（未开定时采集；商用/广告/公开收录前须书面授权） |
| LLM 排行榜 | AIHOT 大模型排行榜 | https://aihot.news/leaderboard | `https://aihot.news/leaderboard.md` | `web_read_verified` · 已接入静态快照（未开定时采集；商用/广告/公开收录前须书面授权） |

「经验库」四个栏目（提示词、Skill、工具、开源项目）暂无来源。

## 2026-12-01 新一轮更新（以本节为当前状态）

已登记入口增至5个：Did Codex Reset、Agy Reset、AIHOT资讯、AIHOT榜单、LLM Stats。重置2、资讯1、榜单2；经验库四类仍为0。LLM Stats已按用户声明的作者授权接入五方向真实参考榜，Mock已关闭；内容条目仍无跳转。

新增候选4个：TLDR AI、AIBase日报、EQ-Bench写作、SWE-bench。候选尚未启用，不混入已登记计数。完整入口、逐站核验与暂缓原因见 [本轮来源核验](source-review-2026-12-01.md)，机器候选表为public/data/source-candidates.json。

## 2026-12-01 最新完整清单（9个入口）

- 重置监控2：Did Codex Reset；Agy Reset。
- AI资讯3：AIHOT资讯；TLDR AI归档；AIBase日报。
- 排行榜4：AIHOT榜单；LLM Stats；EQ-Bench Creative Writing；SWE-bench。
- 经验库：提示词0、Skill 0、工具0、开源项目0。

以上均已完成本轮采集，综合快照已接入页面；未启用内容定时更新。图像与视频目前单来源；SWE与EQ属于不同方法的位置参考，不是评分合并。跳转只开放核验过的资讯原始出处，其余保持空。

## 2026-12-01 最新清单（11个入口）

- 重置监控2：Did Codex Reset、Agy Reset。
- AI资讯3：AIHOT资讯、TLDR AI、AIBase日报。
- 排行榜6：AIHOT榜单、LLM Stats、EQ-Bench、SWE-bench、Artificial Analysis、Arena。
- 经验库：提示词0、Skill 0、工具0、开源项目0。

本轮新增AA/Arena是人工核对参考，未开启自动采集。当前页面采用专项主榜，不再加权融合；其余来源保留为价格或交叉核对参考。写作沿用最近已采集EQ快照。原榜日期、人工核对日期、构建时间严格分开。

## 2026-12-01 调度状态更新（清单仍为11入口）

资讯3源（AIHOT资讯、TLDR AI、AIBase）已配置本机Codex每小时维护，尚待首次定时触发验证；来源更新频率各异，不承诺每小时有新消息。重置2源（Did Codex Reset、Agy Reset）与排行榜6源（AIHOT榜单、LLM Stats、EQ-Bench、SWE-bench、Artificial Analysis、Arena）本次未新增定时任务，AA/Arena仍为人工参考。经验库各栏均0。自动配置与来源授权、内容实际更新是不同状态。

## 常开电脑执行方式

清单仍为11个来源入口，不新增来源。统一频次见config/maintenance.json，跨机执行见docs/executor-handoff.md，启动提示词见docs/new-machine-prompt.md。开发机旧小时任务已暂停；新电脑创建调度后才有新的执行端，当前不能宣称新电脑已开始运行。AA/Arena自动采集仍关闭。
