# AI 星舰馆长挑战站

给科技馆触屏一体机准备的 Web demo。主题是“宇宙指挥舱”，核心体验是 AI 馆长带游客完成三段科学答题任务，并在每次作答后给出实时点评，最后生成专属勋章。

## 功能

- 横屏 16:9、触屏优先的展项式界面
- 飞船拦截 + Boss 战 + AI 问题门的主循环
- `/admin` 管理端，可直接维护题库与语音配置
- `/admin` 管理端支持 AI 批量出题并直接写入 SQLite 题库
- SQLite 持久化题库、TTS profile 与语音缓存历史
- 阿里 DashScope Qwen-TTS 接入，可本地缓存语音文件后回放
- `backend_py/` 目录中的 FastAPI 代理调用真实 AI
- `1.5s` 超时降级到本地保底文案，保证现场演示不中断
- 游戏端优先使用远端 TTS，失败时自动退回浏览器 TTS
- 游戏端开局不再临时向 AI 生成题目，只消费管理端已经配置好的题库

## 目录

```text
backend_py/
  app.py                 FastAPI 装配
  main.py                Uvicorn 入口
  config.py              AI 与端口配置
  api/                   public/admin/game 三组接口
  services/              OpenAI 兼容调用、题库装填、TTS、日志、SQLite 服务
  data/                  默认题库与兜底内容
  db.py                  SQLite 初始化
  utils/

docs/
  progress.md            阶段记录
  playwright-actions.json

src/
  game/                  战斗循环、渲染、场景流
  admin/                 题库与 TTS 管理界面
  components/            弹窗等 UI 组件
  data/                  关卡和兜底题目种子
  lib/                   前端 AI 请求
```

根目录只保留运行入口和工具配置，比如 `package.json`、`vite.config.ts`、`tsconfig*`、`start-demo.*`。  
`dist/`、`output/` 这类目录属于生成物，不是源码目录。

## 运行

1. 安装依赖：

```bash
npm install
```

2. 安装 Python 后端依赖：

```bash
python -m pip install -r requirements.txt
```

3. 配置环境变量：

```bash
copy .env.example .env
```

把 `.env` 里的 `AI_API_KEY` 改成真实值。若不单独填写 `ALI_TTS_API_KEY`，TTS 会默认复用这把 key。
如果你要启用 `/admin` 管理端，还需要额外设置 `ADMIN_API_KEY`，管理页面会要求输入这把密钥后才能访问后台接口。

如果你要接千问，默认模板已经可以直接用，只需要填 `AI_API_KEY`。

如果你要接 OpenAI，可以改成：

```env
AI_PROVIDER=openai
AI_API_KEY=你的 OpenAI 密钥
AI_MODEL=gpt-4.1-mini
AI_BASE_URL=
```

如果你要保持阿里 Qwen-TTS，建议保留：

```env
ALI_TTS_MODEL=qwen3-tts-flash
ALI_TTS_BASE_URL=https://dashscope.aliyuncs.com/api/v1
ADMIN_API_KEY=请自定义一串管理密钥
```

4. 启动前后端：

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
后端入口文件在 `backend_py/main.py`。
管理端入口是 `http://localhost:6500/admin`。

## 其他命令

```bash
npm run build
npm run install:py
npm run server
```

## 说明

- 没有配置 `AI_API_KEY` 时，界面仍可运行，但 AI 会退回本地保底模式
- 正误判断和题目流程都在前端本地完成，AI 只负责个性化点评和结算称号
- 题库管理端写入 SQLite 后，游戏下次启动会直接读取新的后台题库种子
- 管理端可以按关卡标签、奖励偏好和主题提示让 AI 批量生成新题，后端会自动跳过与现有题库重复的题
- TTS 预览生成的音频会缓存在 `output/tts-cache/`，游戏端会优先复用这些本地文件
- `/admin` 管理端需要后端配置 `ADMIN_API_KEY` 后才能解锁
- 为了后续自动化测试，页面还暴露了 `window.render_game_to_text()` 和 `window.advanceTime(ms)`
- 当前项目只保留 FastAPI 后端目录 `backend_py/`
- 服务端支持 OpenAI 和 OpenAI 兼容接口；Qwen-TTS 配置参考阿里云 Model Studio 官方文档
