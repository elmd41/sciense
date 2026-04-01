---
name: 修复EXE管理端入口问题
overview: 添加游戏失败后的返回主菜单按钮，设置默认管理密钥为njkjgdls，在主菜单添加隐藏入口进入管理端
todos:
  - id: add-back-to-menu-button
    content: 在游戏失败和通关界面添加"返回主菜单"按钮
    status: completed
  - id: inject-admin-key
    content: 在 Electron main.js 注入管理端密码环境变量
    status: completed
  - id: add-title-click-detector
    content: 在主菜单添加标题点击检测，5次跳转管理端
    status: completed
  - id: test-exe-admin-access
    content: 重新打包 EXE 并测试完整流程
    status: completed
    dependencies:
      - add-back-to-menu-button
      - inject-admin-key
      - add-title-click-detector
---

## 产品概述

解决 EXE 模式下无法进入管理端的问题，核心是让用户能够从游戏失败界面返回主菜单，进而通过隐藏入口进入管理端。

## 核心功能

- **游戏失败界面添加"返回主菜单"按钮**：用户失败后可以返回主菜单，不再被卡住
- **管理端密码固定为 `njkjgdls`**：EXE 打包后自动注入默认管理密钥
- **主菜单隐藏入口**：点击标题"知识拦截战"5次跳转到管理端

## 技术栈

- 后端：Python FastAPI + Electron 主进程
- 前端：React + TypeScript + Canvas 游戏渲染

## 实现方案

### 1. 游戏失败界面添加"返回主菜单"按钮

**问题**：当前游戏失败和通关界面只有一个"重新发射"/"再来一局"按钮，用户无法返回主菜单。

**解决方案**：

- 在失败界面添加第二个按钮"返回主菜单"
- 按钮布局：两个按钮水平排列，左侧"返回主菜单"，右侧"重新发射"
- 点击后设置 `runtime.scene = 'menu'` 返回主菜单

**修改文件**：

1. `src/game/config.ts`：添加 `BACK_TO_MENU_BUTTON` 常量
2. `src/game/rendering/overlays.ts`：在 `drawGameOver` 和 `drawFinale` 函数中绘制第二个按钮
3. `src/game/CanvasGame.tsx`：添加按钮点击处理逻辑

### 2. 管理端密码注入

**修改文件**：

- `electron/main.js`：在后端进程启动环境变量中添加 `ADMIN_API_KEY: 'njkjgdls'`

### 3. 主菜单隐藏入口

**修改文件**：

- `src/game/CanvasGame.tsx`：
- 添加标题点击计数器 `titleClickCount` 和最后点击时间 `lastTitleClickTime`
- 在主菜单场景检测标题区域点击（x: 100-600, y: 200-320）
- 3 秒内点击 5 次则跳转 `/admin`

## 架构设计

```mermaid
graph TD
    A[游戏失败界面] -->|点击返回主菜单| B[主菜单 scene=menu]
    A -->|点击重新发射| C[重新开始游戏]
    B -->|点击标题5次| D[管理端 /admin]
    D -->|输入密码 njkjgdls| E[管理端功能]
    F[Electron启动] -->|注入环境变量| G[后端进程 ADMIN_API_KEY=njkjgdls]
    G -->|seed_admin_key_if_missing| H[数据库存储密钥]
    H -->|API验证| E
```

## 目录结构

```
project-root/
├── electron/main.js                    # [MODIFY] 添加 ADMIN_API_KEY=njkjgdls 环境变量
├── src/game/config.ts                  # [MODIFY] 添加 BACK_TO_MENU_BUTTON 常量
├── src/game/rendering/overlays.ts      # [MODIFY] 在失败和通关界面绘制返回按钮
└── src/game/CanvasGame.tsx             # [MODIFY] 添加标题点击检测和返回按钮处理逻辑
```

## 实现细节

### 按钮布局设计

- **重新发射按钮**：`{ x: 634, y: 652, w: 332, h: 92 }`（保持不变）
- **返回主菜单按钮**：`{ x: 200, y: 652, w: 332, h: 92 }`（左侧，与重新发射按钮间隔 102px）

### 标题点击检测

- 标题"知识拦截战"位于菜单左侧，渲染位置约 `(100, 270)`
- 检测区域：`{ x: 100, y: 200, w: 500, h: 120 }`（保守扩大区域）
- 时间窗口：3 秒内连续点击 5 次
- 超时后重置计数器

### 性能考虑

- 点击检测在现有 `handlePointerDown` 函数中添加，不影响渲染性能
- 按钮绘制在现有界面元素基础上添加一个按钮，性能影响可忽略