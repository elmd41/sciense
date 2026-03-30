# Sciense 桌面应用

科学博物馆互动展示应用 - Windows 桌面版

## 功能特性

- 🖥️ 全屏 Kiosk 模式展示
- 🚀 开机自启动
- 💾 本地数据库存储
- 🎮 互动游戏体验
- 🤖 AI 对话功能

## 系统要求

- Windows 7 或更高版本
- Python 3.8.x (64-bit) + Python Launcher (`py.exe`)
- 内存: 4GB RAM (推荐)
- 硬盘: 500MB 可用空间

## 安装说明

### 开发环境构建

1. **安装依赖**
```bash
# Node.js 依赖
npm install

# 初始化 Python 3.8 专用虚拟环境
npm run py38:setup
```

2. **构建应用**
```bash
# 一键构建(前端 + 后端 + Electron)
build-electron.bat

# 或分步构建
npm run build:client       # 构建前端
npm run build:backend      # 用 .venv-py38 打包后端
npm run electron:build     # 仅执行 Electron 打包
npm run electron:build:all # 分步命令的一键串联
```

3. **开发模式运行**
```bash
# 启动后端
npm run server

# 新终端启动前端
npm run dev:client

# 新终端启动 Electron
npm run electron:dev
```

### 生产环境部署

1. 运行 `build-electron.bat` 生成安装包
2. 在 `release-electron/` 目录找到 `Sciense-1.0.0-Setup.exe`
3. 在目标机器上运行安装程序
4. 安装完成后自动创建桌面快捷方式

## 后续更新流程

每次发新版建议按下面顺序执行：

1. 修改代码后先跑前端构建
```bash
npm run build:client
```
2. 若变更了后端依赖，先更新 `requirements.txt`，再同步 3.8 虚拟环境
```bash
npm run py38:setup
```
3. 重新打包后端与安装包
```bash
npm run build:backend
npm run electron:build
```
4. 最终交付 `release-electron/Sciense-1.0.0-Setup.exe`

## 目录结构

```
Sciense/
├── electron/              # Electron 应用代码
│   ├── main.js           # 主进程
│   └── assets/           # 应用图标
├── src/                  # React 前端代码
├── backend_py/           # Python 后端代码
├── deploy/               # 部署配置
│   └── backend.spec      # PyInstaller 配置
├── dist/                 # 构建产物
│   ├── index.html        # 前端
│   └── backend/          # 后端 exe
└── release-electron/     # 安装包输出
```

## 技术栈

- **前端**: React + Vite + TypeScript
- **后端**: Python + FastAPI + SQLite
- **桌面**: Electron 22.x
- **打包**: PyInstaller + electron-builder

## 故障排查

### 后端启动失败
- 检查端口 8787 是否被占用
- 查看日志文件 `logs/backend.log`
- 确认数据库文件权限

### 浏览器无法访问
- 确认后端进程正在运行
- 检查防火墙设置
- 尝试访问 http://127.0.0.1:8787

### 内存占用过高
- 重启应用
- 清理浏览器缓存
- 检查是否有内存泄漏

## 开发团队

Science Museum Development Team

## 许可证

MIT License
