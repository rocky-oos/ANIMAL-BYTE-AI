import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('animalByteDesktop', {
  platform: process.platform,
  importMediaDialog: (): Promise<string[]> => ipcRenderer.invoke('desktop:importMediaDialog'),
  exportSaveDialog: (defaultName: string): Promise<string | null> =>
    ipcRenderer.invoke('desktop:exportSaveDialog', defaultName),
  getLocalDataDir: (): Promise<string> => ipcRenderer.invoke('desktop:getLocalDataDir'),
  getCloudSyncConfig: (): Promise<{ cloudUrl: string; lastSyncedAt: string | null }> =>
    ipcRenderer.invoke('desktop:getCloudSyncConfig'),
  setCloudSyncUrl: (cloudUrl: string): Promise<{ cloudUrl: string; lastSyncedAt: string | null }> =>
    ipcRenderer.invoke('desktop:setCloudSyncUrl', cloudUrl),
  syncWithCloud: (payload: { bearerToken: string; pendingMutations?: unknown[] }): Promise<unknown> =>
    ipcRenderer.invoke('desktop:syncWithCloud', payload),
});
