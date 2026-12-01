# 微信联系卡片

2026-12-01 用户提供二维码截图和公开联系 ID：daxingbomei，备注「来意请备注」。本次只接入个人微信，其余联系方式没有补造。

- 鼠标悬停、键盘聚焦显示卡片；点击微信图标或二维码图片均尝试复制微信 ID。触屏点击图标时同时展开卡片，点外侧/Escape 关闭。
- 复制成功后显示已复制；失败明确提示手动选中复制，不假报成功。微信号可选中。
- 原图：public/assets/contact/wechat-original-v1.jpg。二维码和头像仅通过 CSS 显示窗口裁取，原文件不改动；原图自带头像按用户材料保留。
- 纸纹背景：public/assets/contact/wechat-paper-v1.png，使用内置 image_gen 生成，不含二维码、头像或文字。二维码另用原始图层，备注由 HTML 呈现。
- 二维码与 ID 为用户提供的两种联系入口，二维码不等同于可解析出 ID。未用生成模型重画码点。正式微信扫码识别仍需用户用微信实机核对。

## 生成提示词

Use case: stylized-concept. Create a production web asset: a very quiet portrait paper background for a personal WeChat QR contact card, aspect ratio 4:5. Warm ivory #FBFAF6 paper fibers, subtle crayon grain. Sparse hand-rubbed low saturation sage green and pale egg-yolk yellow crayon patches ONLY along outer corners and edges, a few imperfect short black pencil edge dashes. Broad clean unmarked ivory center occupying 85% of the canvas, for placing an original QR code later. Flat scanned handmade paper, calm simple personal digital garden aesthetic. No text, no letters, no digits, no QR code, no logos, no people, no characters, no face, no stickers, no shadows, no 3D, no frame within frame. Very restrained, most of image blank warm white.

2026-12-01：五个社交图标移除外层灰色底框，默认、悬停和展开状态均保持透明；保留原点击范围、键盘焦点及卡片交互。
