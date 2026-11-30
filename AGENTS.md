# AI Hub

- GitHub 仓库：anjing-le/ai-hub；本地目录：ai-hub.anjing.cc；域名：ai-hub.anjing.cc。
- 纯前端静态门户。内容和栏目规划由用户逐步提供，未确认前不要擅自扩展。
- 当前交付双模块 Tab、简况卡片与空白详情框架。重置监控是第一个候选模块，尚未接入；不显示虚构数据或假装监控已运行。
- 群聊、推广和广告入口等待用户提供内容与链接；不填造二维码、联系方式、收益或流量数字。
- npm run build 输出 dist；Cloudflare Pages 从 GitHub main 自动构建。部署结果核对 build-info.json 的 commit。
- 不引入服务端、数据库或前端密钥。数据接口接入前验证 CORS、限制、来源标注及再发布条件。
- 新增正式内容时同步考虑 robots.txt 和 noindex；占位期保持不收录。

- 视觉以 docs/design.md 为准：当前业务内容留空，允许模块、分类和导航必要文字；预留广告与微信位置，不填造内容；不添加 Logo 或页头页脚；后续仅在真实内容需要时应用条件组件规则。

- 访问统计见 docs/analytics.md；保留独立主机名、正式域名加载限制与 spa=false，不重复注入，不将公开 beacon 站点 ID 当作管理密钥。不更改其他站点统计。
