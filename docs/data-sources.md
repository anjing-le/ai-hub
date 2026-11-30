# AI Hub 数据源清单

核对日期：2026-11-30。第一批共 24 个来源，对应页面现有 7 个栏目。当前为来源登记，未启用自动采集，也未将候选条目标为本站推荐。页面内容继续留空。

机器清单：[sources.json](../public/data/sources.json)。它是栏目与来源的唯一维护入口，修改后运行 `npm run check:sources`。

## 核验状态怎么读

- `http_json_verified` / `http_feed_verified`：本轮 HTTP 请求得到可解析 JSON / RSS，不代表浏览器接入、长期稳定性或再发布许可已经验收。
- `http_page_verified`：本轮网页请求成功；正文解析与变更检测尚未实现。
- `http_shell_only`：只得到动态应用外壳，不能据此声称已抓到正文。
- `web_read_verified`：浏览工具可读取页面；直连失败或重定向等差异见备注。
- `github_metadata_verified`：GitHub API 确认仓库及更新时间；未执行其中代码，也未验证每条内容。

## 重置监控

| 来源 | 用途 | 更新入口与核验状态 | 限制 |
| --- | --- | --- | --- |
| [Did Codex Reset](https://didcodexreset.com/zh.html) | Codex 重置公告、排期与完成信号 | [api](https://didcodexreset.com/openapi/v1/records/latest?lang=zh-CN) · `http_json_verified` | 第三方信号不等于个人账户额度；保留适用范围与原公告。 |
| [Agy Reset](https://agyreset.com/zh) | Antigravity 重置公告、排期与完成信号 | [api](https://agyreset.com/openapi/v1/records/latest?lang=zh-CN) · `http_json_verified` | 第三方信号不等于个人账户额度；排期不能当作已重置。 |

## AI 资讯

| 来源 | 用途 | 更新入口与核验状态 | 限制 |
| --- | --- | --- | --- |
| [OpenAI News](https://openai.com/news/) | OpenAI 产品、模型与研究公告 | [rss](https://openai.com/news/rss.xml) · `http_feed_verified` | 厂商自己的公告；不作为独立测评结论。 |
| [Anthropic News](https://www.anthropic.com/news) | Claude 产品、研究与公司公告 | [web](https://www.anthropic.com/news) · `http_page_verified` | 本轮只确认网页；未确认公开 RSS。 |
| [Google DeepMind Blog](https://deepmind.google/blog/) | 模型与研究发布 | [rss](https://deepmind.google/blog/rss.xml) · `http_feed_verified` | RSS 本轮可读取；网页直连曾失败。 |
| [Hugging Face Blog](https://huggingface.co/blog) | 模型、数据集和工程文章 | [web](https://huggingface.co/blog) · `web_read_verified` | 包含社区作者；须保留作者身份。直连及 feed.xml 本轮失败，订阅入口待复核。 |
| [Qwen Blog](https://qwen.ai/blog) | Qwen 模型与产品发布候选 | [web](https://qwen.ai/blog) · `http_shell_only` | 动态页面仅确认可访问，正文采集待验证；先作补充来源。 |

## LLM 排行榜

| 来源 | 用途 | 更新入口与核验状态 | 限制 |
| --- | --- | --- | --- |
| [Arena](https://arena.ai/leaderboard) | 按赛道查看模型或系统偏好排行 | [web](https://arena.ai/leaderboard) · `web_read_verified` | 原 lmarena.ai 已跳转；保留赛道、方法和榜单时间，不合并成万能总榜。 |
| [Artificial Analysis](https://artificialanalysis.ai/leaderboards/models) | 模型能力、价格、速度和延迟比较 | [web](https://artificialanalysis.ai/leaderboards/models) · `http_page_verified` | API 权限与条件待核实；不同指标不能直接混成统一名次。 |
| [LiveBench](https://livebench.ai/) | 模型基准结果与评测方法 | [github](https://github.com/LiveBench/LiveBench) · `github_metadata_verified` | 网站为动态应用；仓库更新不代表榜单分数发生变化。 |
| [SWE-bench](https://www.swebench.com/) | 代码任务评测与排行榜 | [web](https://www.swebench.com/) · `http_page_verified` | 结果涉及 agent、模型及运行环境；区分 Verified 等子集。 |

## 提示词

| 来源 | 用途 | 更新入口与核验状态 | 限制 |
| --- | --- | --- | --- |
| [OpenAI Cookbook](https://github.com/openai/openai-cookbook) | 提示词模式与应用实践示例 | [github](https://github.com/openai/openai-cookbook) · `github_metadata_verified` | 仓库层面 MIT；具体依赖、数据及示例效果仍需逐项检查。 |
| [Claude Cookbooks](https://github.com/anthropics/claude-cookbooks) | Claude 提示与应用实践示例 | [github](https://github.com/anthropics/claude-cookbooks) · `github_metadata_verified` | 仓库层面 MIT；示例不自动等于经过本站验证的推荐。 |
| [prompts.chat](https://github.com/f/prompts.chat) | 提示词发现与分类素材 | [github](https://github.com/f/prompts.chat) · `github_metadata_verified` | 原 awesome-chatgpt-prompts 已迁移；许可 API 未能给出明确标识，复制前逐项核对。 |

## Skill

| 来源 | 用途 | 更新入口与核验状态 | 限制 |
| --- | --- | --- | --- |
| [Anthropic Skills](https://github.com/anthropics/skills) | Skill 结构、示例与候选技能 | [github](https://github.com/anthropics/skills) · `github_metadata_verified` | 仓库 API 未返回统一许可；逐个 Skill 核实许可与脚本，不自动执行。 |
| [OpenAI Skills](https://github.com/openai/skills) | Codex Skill 示例与候选技能 | [github](https://github.com/openai/skills) · `github_metadata_verified` | 仓库 API 未返回统一许可；逐个 Skill 核实许可与脚本，不自动执行。 |
| [Agent Skills](https://agentskills.io/home) | Skill 格式与生态规范 | [web](https://agentskills.io/home) · `http_page_verified` | 规范用于理解与兼容，不是技能推荐榜或安全背书。 |
| [skills.sh](https://www.skills.sh/) | Skill 发现与热度线索 | [web](https://www.skills.sh/) · `http_page_verified` | 安装热度不等于质量或安全；回到原仓库检查。 |

## 工具

| 来源 | 用途 | 更新入口与核验状态 | 限制 |
| --- | --- | --- | --- |
| [MCP Registry](https://registry.modelcontextprotocol.io/) | MCP 服务元数据与原仓库入口 | [api](https://registry.modelcontextprotocol.io/v0.1/servers?limit=1) · `http_json_verified` | 已验证单页 JSON；分页、变更判断待接入。登记不等于安全或质量认证。 |
| [Hugging Face Spaces](https://huggingface.co/spaces) | 可体验的 AI 应用与演示 | [web](https://huggingface.co/spaces) · `web_read_verified` | 本轮直连失败；应用可用性、收费和许可各不相同，不是全部开源。 |
| [Future Tools](https://futuretools.io/) | AI 工具发现与分类线索 | [web](https://futuretools.io/) · `http_page_verified` | 目录条目仅作线索；回到产品官网确认功能、价格和状态。 |

## 开源项目

| 来源 | 用途 | 更新入口与核验状态 | 限制 |
| --- | --- | --- | --- |
| [GitHub Trending](https://github.com/trending) | 热门仓库发现 | [web](https://github.com/trending) · `web_read_verified` | 本轮直连超时；含非 AI 项目，需筛选。热度不等于质量或推荐。 |
| [Awesome LLM Apps](https://github.com/Shubhamsaboo/awesome-llm-apps) | Agent、RAG 等应用示例与项目线索 | [github](https://github.com/Shubhamsaboo/awesome-llm-apps) · `github_metadata_verified` | 仓库层面 Apache-2.0；子项目依赖、数据与可运行性另行核实。 |
| [Hugging Face Models](https://huggingface.co/models) | 模型仓库与模型卡发现 | [web](https://huggingface.co/models) · `web_read_verified` | 本轮直连失败；开放权重不等于开源，必须逐项核实许可证与使用限制。 |

## 每条内容必须能追溯到来源

后续每条内容保存：本站内容 ID、栏目 ID、标题、本站摘要、`sources` 引用列表，以及审核状态。每个引用至少包含 `sourceId`、原文 `url`、来源发布时间 `publishedAt`（未知填 null）和实际读取时间 `fetchedAt`。榜单额外保留赛道、评测方法/版本与数据日期；重置信号额外保留 signalId、适用范围与来源快照时间。原站二次汇总时尽量继续追溯原始公告或仓库。

状态分为：已收集、已审核、已实测。只有本站确实完成实测才标记实测，推荐还需要明确的人工判断。来源更新时间、读取时间和本站更新时间分别保留；失败或过期不能显示为当前有效。

来源与栏目通过 `categories[].sourceIds` 对应。单条内容可以引用多个已登记来源；跨栏目引用要记录实际用途，不能为凑栏目复制同一篇内容。新增来源先登记、核对再引用。所有来源默认只收录自写摘要、必要元数据和原文链接；公开访问不等于可以复制全文、图片或整份排行榜。

## 后续接入顺序（尚未启用）

1. 重置监控优先接入两个公开 API；资讯先接通 OpenAI 与 DeepMind 已实测的 RSS。
2. GitHub 来源按默认分支提交、release 或指定路径判断变化；单纯 pushedAt 变化不直接当作值得推荐的新内容。
3. 排行榜保留来源维度独立展示；动态网站先解决稳定读取与使用条件，再安排采集。
4. 可用 GitHub Actions 定时生成同源静态 JSON，门户继续纯前端。抓取去重后、有实质变化才发布；轮询不应每次触发部署。频率、失败重试和过期阈值待首次接入时确定。

本轮未创建定时任务，未启用通知。详细 HTTP 与 GitHub 核验记录在 [sources/](sources/README.md)。重置接口的特殊规则见 [reference-sources.md](reference-sources.md)。
