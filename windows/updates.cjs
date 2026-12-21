'use strict';
const {app} = require('electron');
const release = require('./game/release.js');
const {Provider, NsisUpdater, MacUpdater} = require('electron-updater');

// Never follow a mutable "latest" feed after the player accepts a version.
class ApprovedProvider extends Provider {
  constructor(options, updater, runtime) {
    super(runtime);
    const {manifest, target} = options;
    const {size,sha512} = manifest.assets[target];
    this.info = {version:manifest.version,files:[{size,sha512,url:release.url(manifest,target)}]};
  }
  async getLatestVersion() { return this.info; }
  resolveFiles() { return this.info.files.map(info=>({info,url:new URL(info.url)})); }
}

module.exports = function register(ipc, trusted) {
  let offered, busy = false;
  async function check() {
    const m = await release.read(release.site+'/version.json');
    offered = release.update(m,app.getVersion()) ? m : null;
    return offered;
  }
  ipc.handle('update:check', async event => {
    if (!trusted(event) || busy) return null;
    return check();
  });
  ipc.handle('update:install', async (event,version) => {
    if (!trusted(event) || busy || !offered || version!==offered.version) return false;
    busy=true;
    try {
      const manifest=await check();
      if (manifest?.version!==version || !app.isPackaged) return false;
      const windows=process.platform==='win32';
      const target=windows?'windows':'macos-'+process.arch;
      // Only publisher builds ship the pinned signing configuration.
      const config=JSON.parse(await require('node:fs/promises').readFile(
        require('node:path').join(process.resourcesPath,'app-update.yml'),'utf8'));
      if (!config.publisherName?.trim() || !config.updaterCacheDirName) return false;
      const Updater=windows?NsisUpdater:MacUpdater;
      const updater=new Updater({provider:'custom',updateProvider:ApprovedProvider,manifest,target});
      updater.autoDownload=false;
      updater.autoInstallOnAppQuit=false;
      updater.disableDifferentialDownload=true;
      updater.disableWebInstaller=true;
      if (!(await updater.checkForUpdates())?.isUpdateAvailable) return false;
      await updater.downloadUpdate();
      if (!trusted(event)) return false;
      updater.quitAndInstall(false,true);
      return true;
    } finally { busy=false; }
  });
};
module.exports.ApprovedProvider=ApprovedProvider;
