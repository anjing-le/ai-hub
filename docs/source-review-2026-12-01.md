# 公开整理型来源核验：2026-12-01

本轮原则：优先别人已经做过整理的资讯/榜单，维护我们自己的少量清晰入口；不复制全文，不把站点页面顺序一律当排名，不把多个转载当多份独立证据。采集来源与点击去向分离，本轮所有内容条目仍不外跳。

## 当前已登记完整清单：5个入口

| 栏目 | 来源 | 公开入口 | 本轮状态 |
| --- | --- | --- | --- |
| 重置/Codex | Did Codex Reset | https://didcodexreset.com/zh.html | 已重新采集 |
| 重置/Antigravity | Agy Reset | https://agyreset.com/zh | 已重新采集 |
| AI资讯 | AIHOT资讯与热点 | https://aihot.news/ | 已重新采集，保留原有范围 |
| 榜单参考 | AIHOT大模型排行榜 | https://aihot.news/leaderboard | 已重新采集；独立原始参考，不覆盖新榜单快照 |
| 当前页面五方向榜单 | LLM Stats | https://llm-stats.com/llms.txt | 已接入，手动同步；来源为用户声明其本人项目并授权无可见署名复用 |

来源登记5个入口，重置2、资讯1、榜单2；不是5家独立机构，AIHOT两入口属于同源。经验库四类仍无来源。本轮没有启用新的定时任务。

## LLM Stats接入范围

| 页面方向 | 实际读取入口 | 取值 |
| --- | --- | --- |
| 编程开发 | /leaderboards/best-ai-for-coding | 正式排名表，忽略顶部编辑推荐卡 |
| 通用助理 | /leaderboards/llm-leaderboard | 整体模型榜；不把聊天产品推荐表当成模型榜 |
| 写作 | /research/best-ai-for-writing/evidence.json | records及其rank；保留源站自述核验标记 |
| 生图 | /leaderboards/best-ai-for-image-generation | 页面携带的topModels结构化排行 |
| 生视频 | /leaderboards/best-ai-for-video-creation | 页面携带的topModels结构化排行 |

页面JSON只做JSON.parse，不执行抓取页面的JavaScript。脚本限制llm-stats.com固定路径、匿名GET、不跟随重定向，网络/解析失败不覆盖旧快照。快照记录抓取时间、来源地址和内容hash，各方向最多8条；排序取源站名次，未进行多源共识排序。不保存站点评语或评分正文。

编程与通用助理价格仅按同模型ID匹配来源整体榜的输入/输出字段，未知留空；不把混合价、每张图或每分钟视频价格混成Token单价。创作不展示价格。条目destinationUrl全部null。writing记录若未被源站独立复现，保留verifiedBySource=false，不声称本站已实测。

抓取路径对比发现：生图/视频页面的推荐卡顺序与正式topModels不一致；编程推荐卡也不同于排名表。因此不能“第一个出现的模型就是第一名”。该分离已有解析测试。

复用依据：LLM Stats公开条款允许复用并要求可见回链；用户在本聊天明确声明为本人项目，并授权本次不署名使用。按用户的授权执行，同时保留内部出处。没有从任意其他网站推定相同授权。

## 新增候选：4个，尚未接入

| 优先级 | 来源 | 适合我们哪块 | 公开入口与核验 | 仍需确认 |
| --- | --- | --- | --- | --- |
| 高 | TLDR AI | 海外资讯、研究与工具精选 | https://tldr.tech/ai/archives 可直接读归档和单期，正文带原始出处 | 转载/自动采集范围；初期只考虑标题、时间与自写简述，不搬运摘要 |
| 高 | AIBase日报 | 中文热点、模型和产品动态 | https://news.aibase.com/daily 可公开读取，已经按日报整理 | 语言入口、字段稳定性、请求预算与复用条件；产品流量榜不能当模型能力榜 |
| 中 | EQ-Bench | 写作方向的独立交叉参考 | https://eqbench.com/creative_writing；官网仓库README标注MIT，提供公开站点数据 | 确认具体结果文件版本、数据适用许可与模型裁判偏差，英文创作测试不能等同中文写作能力 |
| 中 | SWE-bench | 编程方向的交叉参考 | https://www.swebench.com/；官网仓库明确公开data/leaderboards.json | 区分Agent系统与底层模型、同一测试设置及数据复用条件，不能把不同环境直接混成一个模型名次 |

这四个只存入source-candidates.json，不进入已启用来源列表，不自动给它们采集或生成公开跳转。

## 暂缓/排除自动采集

- Arena： https://help.arena.ai/articles/5629909088-terms-of-use 的使用限制明确涉及自动访问和抓取，不纳入本轮自动采集。
- Artificial Analysis： https://artificialanalysis.ai/data-api/docs/reference 的正式API需要x-api-key； https://artificialanalysis.ai/data-api 区分探索/内部与商业再分发路径，不满足当前匿名采集直接接入条件。
- LiveBench： https://livebench.ai/ 当前文本读取仅得到JavaScript壳；其榜单结果复用问题有公开待核验讨论。不绕过页面，不把可见首页当作数据接入成功。

## 当前复现命令

```sh
npm run sync:reset
npm run sync:aihot
npm run sync:llmstats
npm run test:llmstats
npm run build
```

sync:aihot继续维护原始rankings.json；sync:llmstats写独立rankings-llmstats.json。构建优先读取新快照，旧来源刷新不会覆盖新榜单。RANKINGS_PREVIEW已关闭，页面为单来源真实参考，不再显示Mock。

这里只完成本机单轮采集、解析、测试、Git提交与上线核验；不是24小时Agent维护系统已经部署。
