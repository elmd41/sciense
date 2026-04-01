---
name: EXE 管理端访问修复
overview: 修复 EXE 模式无法进入管理端的问题，添加默认管理密钥和游戏端隐藏入口
todos:
  - id: add-admin-key-env
    content: 在 Electron main.js 后端启动环境变量中添加 ADMIN_API_KEY=admin123
    status: pending
  - id: add-title-click-detector
    content: 在 CanvasGame.tsx 添加标题点击计数器和时间窗口检测
    status: pending
  - id: test-admin-access
    content: 重新打包并测试管理端入口
    status: pending
    dependencies:
      - add-admin-key-env
      - add-title-click-detector
---

## 用户需求

解决 EXE 模式下无法进入管理端的问题。

## 问题分析

1. **管理密钥缺失**：EXE 打包后没有 .env 文件，`ADMIN_API_KEY` 环境变量为空，导致管理端 API 返回 503 错误
2. **无入口**：游戏界面没有进入管理端的入口

## 解决方案

1. 打包时固定默认管理密钥 `admin123`
2. 游戏界面添加隐藏入口：点击标题"知识拦截战"5次跳转管理端

## 核心功能

- 后端启动时注入默认管理密钥
- 菜单界面标题区域支持连续点击检测
- 5次点击后自动跳转到 `/admin` 路由

## 技术栈

- 后端：Python FastAPI + Electron 主进程
- 前端：React + TypeScript + Canvas 游戏渲染

## 实现方案

### 1. 默认管理密钥注入

修改 `electron/main.js`，在后端进程启动环境变量中添加：

```javascript
ADMIN_API_KEY: 'admin123'
```

### 2. 游戏端隐藏入口

修改 `src/game/CanvasGame.tsx`：

- 添加标题点击计数器 `titleClickCount` 和最后点击时间 `lastTitleClickTime`
- 在 `handlePointerDown` 中检测标题区域点击
- 标题区域：x: 122-522, y: 180-280（约 400x100 像素）
- 3 秒内点击 5 次则跳转 `/admin`

### 架构设计

```
Electron main.js
    ↓ 环境变量 ADMIN_API_KEY=admin123
后端进程启动
    ↓ seed_admin_key_if_missing()
数据库存储密钥
    ↓
管理端 API 正常工作
    ↓
游戏界面点击标题 5 次
    ↓
window.location.href = '/admin'
```

## 目录结构

```
project-root/
├── electron/main.js           # [MODIFY] 添加默认管理密钥环境变量
└── src/game/CanvasGame.tsx    # [MODIFY] 添加标题点击检测逻辑
```