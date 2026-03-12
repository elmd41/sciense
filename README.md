# AI 星舰馆长挑战站

给科技馆触屏一体机准备的 Web demo。主题是“宇宙指挥舱”，核心体验是 AI 馆长带游客完成三段科学答题任务，并在每次作答后给出实时点评，最后生成专属勋章。

## 功能

- 横屏 16:9、触屏优先的展项式界面
- 四段流程：吸引页、任务简报、三关挑战、结算页
- 三种代表性交互：单选、拖动排序、热点点击
- Node/Express 代理调用真实 AI
- `1.5s` 超时降级到本地保底文案，保证现场演示不中断
- 浏览器 TTS 朗读 AI 点评

## 运行

1. 安装依赖：

```bash
npm install
```

2. 配置环境变量：

```bash
copy .env.example .env
```

把 `.env` 里的 `AI_API_KEY` 改成真实值。

如果你要接 OpenAI，保持默认即可。

如果你要接千问兼容接口，可以这样填：

```env
AI_PROVIDER=qwen
AI_API_KEY=你的千问新密钥
AI_MODEL=qwen-plus
AI_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
```

3. 启动前后端：

```bash
npm run dev
```

或者在 Windows 下直接运行：

```bat
start-demo.bat
```

只检查环境、不真正启动时：

```bat
start-demo.bat --check
```

如果你更习惯 PowerShell，也可以执行：

```powershell
.\start-demo.ps1
```

前端默认在 `http://localhost:6500`，代理服务在 `http://localhost:8787`。

## 其他命令

```bash
npm run build
npm run server
```

## 说明

- 没有配置 `AI_API_KEY` 时，界面仍可运行，但 AI 会退回本地保底模式
- 正误判断和题目流程都在前端本地完成，AI 只负责个性化点评和结算称号
- 为了后续自动化测试，页面还暴露了 `window.render_game_to_text()` 和 `window.advanceTime(ms)`
- 服务端现在支持 OpenAI 和 OpenAI 兼容接口；千问兼容模式的 `base_url` 与模型名参考阿里云官方文档
