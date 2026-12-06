# Cutout Pass · Rembg 抠图卡片社区 (`cutout.lilyco42.top`)

以「**银行卡 / 月卡正反面 3D 翻转卡片**」为核心交互的 Pinterest 瀑布流抠图作品社区（复用 `moji-site` 同款 Vite + React 19 + Tailwind v4 + Hono + Zod + Cloudflare Pages / D1 / R2 架构）：

- **卡面正面**：月卡质感光泽边框、作品序列号、模型徽章、漫画网点/棋盘格/展台/霓虹 4 种底纹、作者头像与快捷点赞/收藏/评论计数；
- **卡面背面（3D 翻转）**：磁条顶栏、推理模型/分辨率/耗时/底纹 2×2 参数格、作品简介、可点击风格标签与无损原图 PNG 下载；
- **云端 & 本地双模式**：本地纯 `npm run dev` 自动启用带持久化示例卡的 Local Demo 模式，部署至 Cloudflare Pages 自动切换 D1 + R2 生产数据库。

## 本地运行与 Cloudflare 部署

```bash
# 本地开发预览
npm install
npm run dev

# Cloudflare D1 + R2 生产部署
wrangler d1 create cutout-gallery
wrangler r2 bucket create cutout-gallery-media
# 将生成的 database_id 填入 wrangler.toml 后执行：
wrangler d1 migrations apply cutout-gallery --remote
npm run deploy
```
