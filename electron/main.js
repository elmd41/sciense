/**
 * Electron 主进程
 * 负责启动 Python 后端、创建 Kiosk 窗口、管理进程生命周期
 */

const { app, BrowserWindow, Tray, Menu, ipcMain } = require('electron');
const fs = require('fs');
const path = require('path');
const { spawn, execSync } = require('child_process');
const http = require('http');

// 配置
const CONFIG = {
  backendPort: 8787,
  backendHost: '127.0.0.1',
  startupTimeout: 30000,
  retryInterval: 1000,
};

// 单实例锁
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
  process.exit(0);
}

// 全局变量
let mainWindow = null;
let backendProcess = null;
let tray = null;
let isQuitting = false;

/**
 * 获取资源路径(开发环境 vs 生产环境)
 */
function getResourcePath(...args) {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, ...args);
  } else {
    return path.join(__dirname, '..', ...args);
  }
}

function parseDotEnvFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return {};
  }

  const result = {};
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const text = line.trim();
    if (!text || text.startsWith('#')) {
      continue;
    }

    const splitIndex = text.indexOf('=');
    if (splitIndex <= 0) {
      continue;
    }

    const key = text.slice(0, splitIndex).trim();
    let value = text.slice(splitIndex + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }

  return result;
}

function loadBundledEnv() {
  const candidates = [];
  if (app.isPackaged) {
    candidates.push(getResourcePath('assets', 'bundled.env'));
  } else {
    candidates.push(path.join(__dirname, '..', '.env'));
    candidates.push(getResourcePath('assets', 'bundled.env'));
  }

  for (const envPath of candidates) {
    const parsed = parseDotEnvFile(envPath);
    if (Object.keys(parsed).length > 0) {
      console.log(`[Env] Loaded from ${envPath}`);
      return parsed;
    }
  }

  console.log('[Env] No bundled env file found, using process environment.');
  return {};
}

/**
 * 启动 Python 后端进程
 */
function startBackend() {
  return new Promise((resolve, reject) => {
    console.log('[Backend] Starting...');
    
    const backendExe = getResourcePath('backend', 'sciense-server.exe');
    const backendDir = path.dirname(backendExe);
    const bundledEnv = loadBundledEnv();
    const appDataDir = app.getPath('userData');
    const appOutputDir = path.join(appDataDir, 'output');
    const appDataSubDir = path.join(appDataDir, 'data');
    const adminApiKey = bundledEnv.ADMIN_API_KEY || process.env.ADMIN_API_KEY || 'njkjgdls';
    fs.mkdirSync(appOutputDir, { recursive: true });
    fs.mkdirSync(appDataSubDir, { recursive: true });
    
    backendProcess = spawn(backendExe, [], {
      cwd: backendDir,
      env: {
        ...process.env,
        ...bundledEnv,
        PORT: CONFIG.backendPort.toString(),
        OUTPUT_DIR: appOutputDir,
        DATA_DIR: appDataSubDir,
        ADMIN_API_KEY: adminApiKey,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    
    backendProcess.stdout.on('data', (data) => {
      console.log(`[Backend] ${data.toString().trim()}`);
    });
    
    backendProcess.stderr.on('data', (data) => {
      console.error(`[Backend Error] ${data.toString().trim()}`);
    });
    
    backendProcess.on('exit', (code) => {
      console.log(`[Backend] Exited with code ${code}`);
      if (!isQuitting && code !== 0) {
        console.log('[Backend] Restarting in 5s...');
        setTimeout(() => startBackend(), 5000);
      }
    });
    
    backendProcess.on('error', (err) => {
      console.error('[Backend] Failed to start:', err);
      reject(err);
    });
    
    // 等待后端就绪
    waitForBackend().then(resolve).catch(reject);
  });
}

/**
 * 等待后端就绪(健康检查)
 */
function waitForBackend() {
  return new Promise((resolve, reject) => {
    const startTime = Date.now();
    
    function checkHealth() {
      const req = http.request(
        {
          hostname: CONFIG.backendHost,
          port: CONFIG.backendPort,
          path: '/api/health',
          method: 'GET',
          timeout: 2000,
        },
        (res) => {
          if (res.statusCode === 200) {
            console.log('[Backend] Ready!');
            resolve();
          } else {
            retry();
          }
        }
      );
      
      req.on('error', () => retry());
      req.on('timeout', () => {
        req.destroy();
        retry();
      });
      req.end();
    }
    
    function retry() {
      if (Date.now() - startTime > CONFIG.startupTimeout) {
        reject(new Error('Backend startup timeout'));
      } else {
        setTimeout(checkHealth, CONFIG.retryInterval);
      }
    }
    
    checkHealth();
  });
}

function copyDirectoryContents(sourceDir, destinationDir) {
  if (!fs.existsSync(sourceDir)) {
    return 0;
  }

  fs.mkdirSync(destinationDir, { recursive: true });
  let copied = 0;
  const entries = fs.readdirSync(sourceDir, { withFileTypes: true });
  for (const entry of entries) {
    const sourcePath = path.join(sourceDir, entry.name);
    const destinationPath = path.join(destinationDir, entry.name);
    if (entry.isDirectory()) {
      copied += copyDirectoryContents(sourcePath, destinationPath);
      continue;
    }

    fs.copyFileSync(sourcePath, destinationPath);
    copied += 1;
  }

  return copied;
}

/**
 * 初始化数据库和音频文件
 */
function initializeDataFiles() {
  if (!app.isPackaged) {
    return; // 开发环境不需要复制
  }

  const appDataDir = app.getPath('userData');
  const appDataSubDir = path.join(appDataDir, 'data');
  const appOutputDir = path.join(appDataDir, 'output');
  const ttsCacheDir = path.join(appOutputDir, 'tts-cache');
  
  // 创建目录
  fs.mkdirSync(appDataSubDir, { recursive: true });
  fs.mkdirSync(ttsCacheDir, { recursive: true });
  
  // 版本标记：检测是否为新版本安装（用于决定是否需要重新同步种子数据）
  const versionFile = path.join(appDataSubDir, '.db-version');
  const currentVersion = app.getVersion();
  const existingVersion = fs.existsSync(versionFile) ? fs.readFileSync(versionFile, 'utf-8').trim() : '';
  const isNewVersion = existingVersion !== currentVersion;

  // 1. 复制数据库（首次运行或版本升级时重新同步种子数据库）
  const dbFile = path.join(appDataSubDir, 'science_museum.sqlite3');
  if (!fs.existsSync(dbFile) || isNewVersion) {
    const sourceDb = getResourcePath('seed-data', 'science_museum.sqlite3');
    if (fs.existsSync(sourceDb)) {
      console.log(`[Data] ${isNewVersion ? 'Upgrading' : 'Initializing'} database from package (v${currentVersion})...`);
      fs.copyFileSync(sourceDb, dbFile);
      console.log('[Data] Database synced successfully');
    } else {
      console.log('[Data] Seed database not found in package');
    }
  }
  
  // 2. 同步 TTS 音频（增量复制，不覆盖已有文件）
  const sourceTtsDir = getResourcePath('seed-data', 'tts-cache');
  if (fs.existsSync(sourceTtsDir)) {
    const sourceFiles = fs.readdirSync(sourceTtsDir);
    const existingFiles = new Set(fs.readdirSync(ttsCacheDir));
    let synced = 0;
    for (const file of sourceFiles) {
      if (!existingFiles.has(file)) {
        fs.copyFileSync(path.join(sourceTtsDir, file), path.join(ttsCacheDir, file));
        synced++;
      }
    }
    if (synced > 0) {
      console.log(`[TTS] Synced ${synced} new audio files from package`);
    }
  }

  // 写入版本标记
  if (isNewVersion) {
    fs.writeFileSync(versionFile, currentVersion, 'utf-8');
    console.log(`[Data] Version marker updated to v${currentVersion}`);
  }
}

/**
 * 创建 Kiosk 窗口
 */
function createWindow() {
  mainWindow = new BrowserWindow({
    fullscreen: true,
    frame: false,
    kiosk: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
    show: false,
    autoHideMenuBar: true,
    icon: getResourcePath('assets', 'icon.ico'),
  });
  
  const url = `http://${CONFIG.backendHost}:${CONFIG.backendPort}`;
  console.log('[Window] Loading:', url);
  mainWindow.loadURL(url);
  
  mainWindow.once('ready-to-show', () => {
    mainWindow.setFullScreen(true);
    mainWindow.show();
    console.log('[Window] Ready');
  });

  // 防止 ESC 退出全屏 → 自动恢复
  mainWindow.on('leave-full-screen', () => {
    mainWindow.setFullScreen(true);
  });
  
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

/**
 * 创建系统托盘
 */
function createTray() {
  const iconPath = getResourcePath('assets', 'tray.ico');
  tray = new Tray(iconPath);
  
  const contextMenu = Menu.buildFromTemplate([
    { label: '显示窗口', click: () => mainWindow?.show() },
    { label: '重启后端', click: () => {
      backendProcess?.kill();
      startBackend();
    }},
    { type: 'separator' },
    { label: '退出', click: () => {
      isQuitting = true;
      app.quit();
    }},
  ]);
  
  tray.setToolTip('Sciense');
  tray.setContextMenu(contextMenu);
}

/**
 * 注册 IPC 处理器
 */
function registerIpcHandlers() {
}

/**
 * 应用入口
 */
app.whenReady().then(async () => {
  try {
    // 注册 IPC 处理器
    registerIpcHandlers();

    // 初始化数据库和音频文件（首次运行时）
    initializeDataFiles();

    // 启动后端
    await startBackend();

    // 创建窗口
    createWindow();

    // 创建托盘
    createTray();

    console.log('[App] Started successfully');
  } catch (error) {
    console.error('[App] Startup failed:', error);
    app.quit();
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  isQuitting = true;
  if (backendProcess) {
    backendProcess.kill();
  }
  // Windows 下 child.kill() 不一定可靠，用 taskkill 兜底确保后端进程终止
  if (process.platform === 'win32') {
    try {
      execSync('taskkill /F /IM sciense-server.exe', { stdio: 'ignore' });
    } catch {
      // 进程已退出则忽略
    }
  }
});
