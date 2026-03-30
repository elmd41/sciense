const http = require('http');
const path = require('path');
const fs = require('fs');
const { spawn, execSync } = require('child_process');

const HOST = '127.0.0.1';
const PORT = 9527;
const ROOT_DIR = path.resolve(__dirname, '..');
const PAGE_PATH = path.join(__dirname, 'release-dashboard.html');
const MAX_LOG_LINES = 4000;

/** @type {Map<string, any>} */
const jobs = new Map();
let runningJobId = null;
let jobCounter = 0;

function nowIso() {
  return new Date().toISOString();
}

function appendLog(job, text) {
  const lines = text.replace(/\r/g, '').split('\n');
  for (const line of lines) {
    if (!line) continue;
    job.logs.push(`[${nowIso()}] ${line}`);
  }
  if (job.logs.length > MAX_LOG_LINES) {
    job.logs.splice(0, job.logs.length - MAX_LOG_LINES);
  }
}

function shellRun(command, onData, onClose) {
  const child = spawn('cmd.exe', ['/d', '/s', '/c', command], {
    cwd: ROOT_DIR,
    env: process.env,
    windowsHide: true,
  });

  child.stdout.on('data', (data) => onData(data.toString('utf8')));
  child.stderr.on('data', (data) => onData(data.toString('utf8')));
  child.on('close', (code) => onClose(code ?? 1));
  child.on('error', (err) => onData(`Process error: ${err.message}`));
  return child;
}

function findLatestInstaller() {
  const dir = path.join(ROOT_DIR, 'release-electron');
  if (!fs.existsSync(dir)) return null;
  const files = fs
    .readdirSync(dir)
    .filter((name) => /-Setup\.exe$/i.test(name))
    .map((name) => {
      const fullPath = path.join(dir, name);
      const stat = fs.statSync(fullPath);
      return { name, fullPath, mtimeMs: stat.mtimeMs, size: stat.size };
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs);
  return files[0] || null;
}

function readGitInfo() {
  try {
    const branch = execSync('git rev-parse --abbrev-ref HEAD', {
      cwd: ROOT_DIR,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .toString('utf8')
      .trim();
    const dirty = execSync('git status --porcelain', {
      cwd: ROOT_DIR,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .toString('utf8')
      .trim();
    return { branch, dirty: Boolean(dirty) };
  } catch {
    return { branch: 'unknown', dirty: false };
  }
}

function detectPython38() {
  let hasLauncher = false;
  try {
    execSync('where py', {
      cwd: ROOT_DIR,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    hasLauncher = true;
  } catch {
    return {
      available: false,
      launcher: false,
      version: null,
      message: '未检测到 py.exe（Python Launcher）',
    };
  }

  if (!hasLauncher) {
    return {
      available: false,
      launcher: false,
      version: null,
      message: '未检测到 py.exe（Python Launcher）',
    };
  }

  try {
    const output = execSync('py -3.8 -c "import sys; print(sys.version)"', {
      cwd: ROOT_DIR,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .toString('utf8')
      .trim();
    const version = output.split('\n').pop() || output;
    return {
      available: true,
      launcher: true,
      version,
      message: 'Python 3.8 可用',
    };
  } catch {
    return {
      available: false,
      launcher: true,
      version: null,
      message: '未安装 Python 3.8',
    };
  }
}

function createJob(action, label) {
  const id = String(++jobCounter);
  const job = {
    id,
    action,
    label,
    status: 'running',
    startedAt: nowIso(),
    endedAt: null,
    exitCode: null,
    logs: [],
  };
  jobs.set(id, job);
  runningJobId = id;
  return job;
}

function finishJob(job, code) {
  job.exitCode = code;
  job.status = code === 0 ? 'success' : 'failed';
  job.endedAt = nowIso();
  runningJobId = null;
}

function startCommandJob(action, label, command) {
  if (runningJobId) {
    return { error: 'Another job is running. Please wait for it to finish.' };
  }
  const job = createJob(action, label);
  appendLog(job, `Command: ${command}`);
  shellRun(
    command,
    (chunk) => appendLog(job, chunk),
    (code) => finishJob(job, code),
  );
  return { job };
}

function startInstallJob() {
  if (runningJobId) {
    return { error: 'Another job is running. Please wait for it to finish.' };
  }
  const installer = findLatestInstaller();
  if (!installer) {
    return { error: 'No installer found in release-electron.' };
  }
  const job = createJob('installLatest', 'Install Latest EXE');
  appendLog(job, `Installer: ${installer.fullPath}`);
  const quoted = installer.fullPath.replace(/"/g, '""');
  const child = spawn('cmd.exe', ['/d', '/s', '/c', `start "" "${quoted}"`], {
    cwd: ROOT_DIR,
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  });
  child.unref();
  finishJob(job, 0);
  return { job };
}

function openReleaseDirJob() {
  if (runningJobId) {
    return { error: 'Another job is running. Please wait for it to finish.' };
  }
  const job = createJob('openReleaseDir', 'Open release-electron');
  const releaseDir = path.join(ROOT_DIR, 'release-electron').replace(/"/g, '""');
  const child = spawn('cmd.exe', ['/d', '/s', '/c', `start "" "${releaseDir}"`], {
    cwd: ROOT_DIR,
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  });
  child.unref();
  finishJob(job, 0);
  return { job };
}

function openPy38DownloadJob() {
  if (runningJobId) {
    return { error: 'Another job is running. Please wait for it to finish.' };
  }
  const job = createJob('openPy38Download', '打开 Python 3.8 下载页');
  const url = 'https://www.python.org/downloads/release/python-3810/';
  
  // 尝试使用 explorer 打开（更可靠）
  const child = spawn(
    'explorer',
    [url],
    {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    },
  );
  child.unref();
  
  child.on('error', (err) => {
    appendLog(job, `explorer 失败，尝试 cmd: ${err.message}`);
    // 备选方案：使用 cmd start
    const fallback = spawn(
      'cmd.exe',
      ['/c', 'start', url],
      {
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
      },
    );
    fallback.unref();
    fallback.on('error', (err2) => {
      appendLog(job, `cmd start 也失败: ${err2.message}`);
      appendLog(job, `请手动复制链接到浏览器: ${url}`);
    });
  });
  
  appendLog(job, `正在打开: ${url}`);
  finishJob(job, 0);
  return { job };
}

function startAction(action) {
  if (action === 'updateCode') {
    return startCommandJob('updateCode', '安全更新代码', 'scripts\\update-code-safe.bat');
  }
  if (action === 'prepareEnv') {
    return startCommandJob(
      'prepareEnv',
      '准备环境',
      'npm install && npm run py38:setup',
    );
  }
  if (action === 'buildExe') {
    return startCommandJob(
      'buildExe',
      '打包 EXE',
      'npm run py38:setup && npm run build:client && npm run build:backend && npm run electron:build',
    );
  }
  if (action === 'updateAndBuild') {
    return startCommandJob(
      'updateAndBuild',
      '安全更新并打包',
      'scripts\\update-code-safe.bat && npm install && npm run py38:setup && npm run build:client && npm run build:backend && npm run electron:build',
    );
  }
  if (action === 'installLatest') {
    return startInstallJob();
  }
  if (action === 'openReleaseDir') {
    return openReleaseDirJob();
  }
  if (action === 'openPy38Download') {
    return openPy38DownloadJob();
  }
  return { error: `Unknown action: ${action}` };
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function requestBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8').trim();
      if (!text) return resolve({});
      try {
        resolve(JSON.parse(text));
      } catch (error) {
        reject(error);
      }
    });
    req.on('error', reject);
  });
}

function collectJobSummaries() {
  return Array.from(jobs.values())
    .map((job) => ({
      id: job.id,
      action: job.action,
      label: job.label,
      status: job.status,
      startedAt: job.startedAt,
      endedAt: job.endedAt,
      exitCode: job.exitCode,
      lines: job.logs.length,
    }))
    .sort((a, b) => Number(b.id) - Number(a.id));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${HOST}:${PORT}`);

  if (req.method === 'GET' && url.pathname === '/') {
    const html = fs.readFileSync(PAGE_PATH, 'utf8');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/status') {
    const installer = findLatestInstaller();
    const git = readGitInfo();
    const python38 = detectPython38();
    sendJson(res, 200, {
      runningJobId,
      latestInstaller: installer
        ? {
            name: installer.name,
            path: installer.fullPath,
            size: installer.size,
            updatedAt: new Date(installer.mtimeMs).toISOString(),
          }
        : null,
      git,
      python38,
    });
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/jobs') {
    sendJson(res, 200, { runningJobId, jobs: collectJobSummaries() });
    return;
  }

  if (req.method === 'GET' && url.pathname.startsWith('/api/job/')) {
    const id = url.pathname.split('/').pop();
    const job = id ? jobs.get(id) : null;
    if (!job) {
      sendJson(res, 404, { error: 'Job not found' });
      return;
    }
    sendJson(res, 200, {
      id: job.id,
      action: job.action,
      label: job.label,
      status: job.status,
      startedAt: job.startedAt,
      endedAt: job.endedAt,
      exitCode: job.exitCode,
      logs: job.logs,
    });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/run') {
    try {
      const body = await requestBody(req);
      const action = String(body.action || '');
      const result = startAction(action);
      if (result.error) {
        sendJson(res, 400, { error: result.error });
        return;
      }
      sendJson(res, 200, {
        ok: true,
        job: {
          id: result.job.id,
          action: result.job.action,
          label: result.job.label,
          status: result.job.status,
        },
      });
      return;
    } catch (error) {
      sendJson(res, 400, { error: `Invalid request body: ${error.message}` });
      return;
    }
  }

  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, HOST, () => {
  console.log(`Release dashboard: http://${HOST}:${PORT}`);
});
