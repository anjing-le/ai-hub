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

## 小红书与抖音迁移（2026-12-01）

用户授权从 anjing.cc 迁移现有联系方式。已读取正式站首页，核对公开 data-copy-value；二维码直接下载自正式站同路径并保留原始像素。

| 入口 | 复制内容 | 原站图片 | 本站资源 |
| --- | --- | --- | --- |
| 小红书 | 8973452455 | https://anjing.cc/assets/social/xiaohongshu-qr.png | public/assets/contact/xiaohongshu-qr-v1.png |
| 抖音 | 49799361621 | https://anjing.cc/assets/social/douyin-qr.png | public/assets/contact/douyin-qr-v1.png |

沿用已生成的 wechat-paper-v1.png 纸纹背景，统一标题、号码、二维码按钮布局。未使用生成模型重画二维码。图标和图片均复制各自 ID，成功/失败提示随对应平台变化。微信保留用户最新确认的 daxingbomei 和「来意请备注」，不采用主站旧号码。未找到微信群、QQ群资料，两入口继续空白。

## 紧凑样式更新（2026-12-01）

三张卡片统一缩至208px，内边距12px，缩小标题和微信头像。账号只保存在复制数据中，不显示在卡片、按钮可访问名称或提示里。二维码按钮去掉额外白底与内边距，使用 multiply 混合，让原图白色融入纸纹底色；保留原始图片与二维码完整区域。点击图标、图片复制不变，成功提示为「微信号已复制 / 小红书号已复制 / 抖音号已复制」；失败提示明确告知重试，不引导复制已隐藏的号码。

## 中央头像与去标题（2026-12-01）

按截图指示将微信头像从标题行移至二维码原有中心 Logo 区域；只以 CSS 叠加，不重画二维码点阵。移除五个弹出卡的重复可视标题，保留按钮及卡片可访问名称。恢复此前紧凑纸纹联系卡样式，复制逻辑不变。微信实机扫码仍需本人核对。

## 统一框体与码区（2026-12-01）

五个弹出框统一为 208×236px，10px 内边距、方形码区与一行提示。小红书通过 CSS 窗口收掉原图额外留白，保留完整码点与边缘静区；抖音保留完整圆形码，不裁码点。微信保留中心头像和备注。群入口未提供二维码，继续留空。清理重复样式。
