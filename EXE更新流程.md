# EXE 更新流程（改完代码后）

本文用于你每次改完代码后，重新生成可安装的 Windows `exe` 安装包。

## 一次性准备

1. 安装 Python `3.8.x`（64 位），并确保 `py.exe` 可用。
2. 在项目根目录执行：

```bat
npm install
npm run py38:setup
```

## 每次更新 EXE（推荐）

改完代码后，在项目根目录执行：

```bat
build-electron.bat
```

成功后安装包在：

```text
release-electron\Sciense-1.0.0-Setup.exe
```

## 每次更新 EXE（分步）

如果你想手动分步看过程：

```bat
npm run build:client
npm run build:backend
npm run electron:build
```

## 可视化页面（一键操作）

如果你希望在网页上点击按钮执行更新/打包/安装：

1. 在项目根目录运行：

```bat
release-dashboard.bat
```

2. 浏览器会打开：

```text
http://127.0.0.1:9527
```

3. 页面按钮说明：

- `Update Code`: 拉取最新代码
- `Prepare Env`: 安装 Node 依赖 + 初始化 Python 3.8 环境
- `Build EXE`: 打包最新安装包
- `Install Latest EXE`: 直接启动最新安装包

页面顶部会显示 `Python3.8` 状态。  
如果显示“未安装”，请点击页面里的 `下载 Python 3.8` 按钮，安装完成后刷新页面再继续。

## 版本号更新（可选）

如果你希望安装包文件名跟版本变化（比如 `1.0.1`）：

1. 修改 `package.json` 里的 `version`
2. 重新执行 `build-electron.bat`

新文件名会自动变成：

```text
release-electron\Sciense-<新版本>-Setup.exe
```

## 常见问题

1. 提示找不到 Python 3.8  
先安装 Python 3.8，再执行 `npm run py38:setup`。

2. 构建过程中报旧文件被占用  
先关闭正在运行的 `Sciense.exe`，再重新执行 `build-electron.bat`。

3. 安装后双击没反应  
请确认使用的是最新生成的安装包，并且是按上面的 3.8 流程打出来的。
