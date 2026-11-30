# 发布配置与验收

2026-11-30 初始化。

- GitHub：`anjing-le/ai-hub`（公开），生产分支 `main`。
- Cloudflare Pages：`ai-hub`，已连接上述 GitHub 仓库，生产自动构建开启。
- 构建命令：`npm run build`；输出：`dist`；Node：22。
- 默认地址：https://ai-hub-70l.pages.dev
- 正式域名：https://ai-hub.anjing.cc
- DNS 目标：`ai-hub` CNAME → `ai-hub-70l.pages.dev`，Cloudflare 代理开启、TTL Auto。

首次 API 发起部署成功，默认地址 HTTP 200，`build-info.json` 与提交 `eed7658dc6f999a9ee2a5f133bedae695a2463a9` 一致。GitHub Actions 构建成功。

本记录的下一次提交用于验收真实 GitHub push 自动部署；验收时须确认 Pages trigger=github:push、commit 与线上 build-info.json 一致。域名状态与自动触发结果待本轮验收后记录。
