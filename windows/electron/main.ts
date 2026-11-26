import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const DEFAULT_CLOUD_SYNC_URL =
  process.env.ANIMAL_BYTE_CLOUD_URL ||
  'https://ais-pre-zkhpwnvpkc2qu23dcikvax-393090804275.asia-northeast1.run.app';

let mainWindow: BrowserWindow | null = null;

function getLocalStorageRoot(): string {
  const userData = app.getPath('userData');
  const mediaDir = path.join(userData, 'ANIMAL_BYTE_AI_Data');
  fs.mkdirSync(path.join(mediaDir, 'database'), { recursive: true });
  fs.mkdirSync(path.join(mediaDir, 'uploads'), { recursive: true });
  fs.mkdirSync(path.join(mediaDir, 'exports'), { recursive: true });
  return mediaDir;
}

interface CloudSyncSettings {
  cloudUrl: string;
  lastSyncedAt: string | null;
}

function getSyncConfigPath(storageRoot: string): string {
  return path.join(storageRoot, 'cloud-sync.json');
}

function readCloudSyncConfig(storageRoot: string): CloudSyncSettings {
  const cfgPath = getSyncConfigPath(storageRoot);
  if (fs.existsSync(cfgPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as Partial<CloudSyncSettings>;
      return {
        cloudUrl: (parsed.cloudUrl || DEFAULT_CLOUD_SYNC_URL).replace(/\/+$/, ''),
        lastSyncedAt: parsed.lastSyncedAt ?? null,
      };
    } catch {
      // Fallback to defaults
    }
  }
  return { cloudUrl: DEFAULT_CLOUD_SYNC_URL, lastSyncedAt: null };
}

function writeCloudSyncConfig(storageRoot: string, next: CloudSyncSettings): void {
  fs.writeFileSync(getSyncConfigPath(storageRoot), JSON.stringify(next, null, 2), 'utf-8');
}

function configureBundledFfmpeg(): void {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const ffmpegPath = require('ffmpeg-static') as string | null;
    if (ffmpegPath && fs.existsSync(ffmpegPath)) {
      const ffmpegDir = path.dirname(ffmpegPath);
      process.env.PATH = `${ffmpegDir}${path.delimiter}${process.env.PATH ?? ''}`;
      process.env.FFMPEG_PATH = ffmpegPath;
    }
  } catch {
    // Fall back to system ffmpeg if available
  }
}

async function startLocalBackend(storageRoot: string): Promise<number> {
  configureBundledFfmpeg();
  const studioRoot = app.isPackaged
    ? path.join(process.resourcesPath, 'studio')
    : path.resolve(__dirname, '../..');

  process.env.ANIMAL_BYTE_APP_DIR = studioRoot;
  process.env.ANIMAL_BYTE_DATA_DIR = storageRoot;
  process.env.NODE_ENV = 'production';
  process.env.PORT = '34120';

  const candidates = [
    path.join(studioRoot, 'backend/server.mjs'),
    path.join(studioRoot, 'backend/server.js'),
    path.join(studioRoot, 'website/dist/server.js'),
  ];
  const serverEntry = candidates.find((p) => fs.existsSync(p));
  if (serverEntry) {
    await import(pathToFileURL(serverEntry).href);
  }
  return 34120;
}

async function createWindow() {
  const storageRoot = getLocalStorageRoot();
  const port = await startLocalBackend(storageRoot);
  const iconCandidate = path.join(__dirname, '../assets/icon.png');

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    backgroundColor: '#090B0A',
    title: 'ANIMAL BYTE AI — Creator Studio',
    icon: fs.existsSync(iconCandidate) ? iconCandidate : undefined,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  await mainWindow.loadURL(`http://127.0.0.1:${port}`);

  mainWindow.webContents.setWindowOpenHandler(({ url }: { url: string }) => {
    void shell.openExternal(url);
    return { action: 'deny' };
  });
}

ipcMain.handle('desktop:importMediaDialog', async () => {
  if (!mainWindow) return [];
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Import Wildlife Footage or Audio',
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'Media Files', extensions: ['mp4', 'mov', 'mkv', 'jpg', 'jpeg', 'png', 'mp3', 'wav', 'm4a'] },
    ],
  });
  return res.canceled ? [] : res.filePaths;
});

ipcMain.handle('desktop:exportSaveDialog', async (_event: unknown, defaultName: string) => {
  if (!mainWindow) return null;
  const res = await dialog.showSaveDialog(mainWindow, {
    title: 'Export Rendered MP4 Video',
    defaultPath: defaultName || 'animal_byte_export.mp4',
    filters: [{ name: 'MP4 Video', extensions: ['mp4'] }],
  });
  return res.canceled ? null : res.filePath;
});

ipcMain.handle('desktop:getLocalDataDir', () => getLocalStorageRoot());

ipcMain.handle('desktop:getCloudSyncConfig', () => readCloudSyncConfig(getLocalStorageRoot()));

ipcMain.handle('desktop:setCloudSyncUrl', (_event: unknown, cloudUrl: string) => {
  const root = getLocalStorageRoot();
  const trimmed = cloudUrl.trim().replace(/\/+$/, '');
  if (!trimmed.startsWith('https://')) {
    throw new Error('Cloud Sync URL must use HTTPS for cross-network security.');
  }
  const cur = readCloudSyncConfig(root);
  const next = { ...cur, cloudUrl: trimmed };
  writeCloudSyncConfig(root, next);
  return next;
});

ipcMain.handle(
  'desktop:syncWithCloud',
  async (_event: unknown, payload: { bearerToken: string; pendingMutations?: unknown[] }) => {
    const root = getLocalStorageRoot();
    const cfg = readCloudSyncConfig(root);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${payload.bearerToken}`,
    };

    if (Array.isArray(payload.pendingMutations) && payload.pendingMutations.length > 0) {
      const pushRes = await fetch(`${cfg.cloudUrl}/api/sync/push`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ mutations: payload.pendingMutations }),
      });
      if (!pushRes.ok) {
        throw new Error(`Cloud sync push failed (${pushRes.status}).`);
      }
    }

    const pullUrl = cfg.lastSyncedAt
      ? `${cfg.cloudUrl}/api/sync/pull?since=${encodeURIComponent(cfg.lastSyncedAt)}`
      : `${cfg.cloudUrl}/api/sync/pull`;
    const pullRes = await fetch(pullUrl, { headers });
    if (!pullRes.ok) {
      throw new Error(`Cloud sync pull failed (${pullRes.status}).`);
    }
    const data = (await pullRes.json()) as { serverTimestamp?: string };
    writeCloudSyncConfig(root, {
      ...cfg,
      lastSyncedAt: data.serverTimestamp || new Date().toISOString(),
    });
    return data;
  }
);

app.whenReady().then(() => {
  void createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) void createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
