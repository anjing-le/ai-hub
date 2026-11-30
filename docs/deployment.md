# 发布配置与验收

2026-11-30 初始化。

- GitHub：`anjing-le/ai-hub`（公开），生产分支 `main`。
- Cloudflare Pages：`ai-hub`，已连接上述 GitHub 仓库，生产自动构建开启。
- 构建命令：`npm run build`；输出：`dist`；Node：22。
- 默认地址：https://ai-hub-70l.pages.dev
- 正式域名：https://ai-hub.anjing.cc
- DNS 目标：`ai-hub` CNAME → `ai-hub-70l.pages.dev`，Cloudflare 代理开启、TTL Auto。

首次 API 发起部署成功，默认地址 HTTP 200，`build-info.json` 与提交 `eed7658dc6f999a9ee2a5f133bedae695a2463a9` 一致。GitHub Actions 构建成功。

正式域名 DNS CNAME 已保存并读回确认，2026-11-30 正式域名 HTTPS 返回 200，页面标题及 build-info.json 已核对。Cloudflare GitHub App 已新增 ai-hub 仓库授权。真实 push 提交 `aae64ad129ac7b41de26c5dce43b7e1bffa1aa59` 已于 2026-11-30 13:10（Asia/Shanghai）自动部署成功，trigger=`github:push`；正式域名 build-info.json 的 commit 与该提交一致。域名、DNS 校验及证书状态均为 active。

已在浏览器打开正式域名，核对空页面内容；已检查桌面截图。移动端有响应式样式，尚未做真实手机截图验收。
