/**
 * Electron 主进程
 * 负责启动 Python 后端、创建 Kiosk 窗口、管理进程生命周期
 */

const { app, BrowserWindow, Tray, Menu } = require('electron');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const http = require('http');

// 配置
const CONFIG = {
  backendPort: 8787,
  backendHost: '127.0.0.1',
  startupTimeout: 30000,
  retryInterval: 1000,
};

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

/**
 * 启动 Python 后端进程
 */
function startBackend() {
  return new Promise((resolve, reject) => {
    console.log('[Backend] Starting...');
    
    const backendExe = getResourcePath('backend', 'sciense-server.exe');
    const backendDir = path.dirname(backendExe);
    const appDataDir = app.getPath('userData');
    const appOutputDir = path.join(appDataDir, 'output');
    const appDataSubDir = path.join(appDataDir, 'data');
    fs.mkdirSync(appOutputDir, { recursive: true });
    fs.mkdirSync(appDataSubDir, { recursive: true });
    
    backendProcess = spawn(backendExe, [], {
      cwd: backendDir,
      env: {
        ...process.env,
        PORT: CONFIG.backendPort.toString(),
        OUTPUT_DIR: appOutputDir,
        DATA_DIR: appDataSubDir,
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

/**
 * 创建 Kiosk 窗口
 */
function createWindow() {
  mainWindow = new BrowserWindow({
    fullscreen: true,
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
    mainWindow.show();
    console.log('[Window] Ready');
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
 * 应用入口
 */
app.whenReady().then(async () => {
  try {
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
});
