'use strict';
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');
const desktop = path.resolve(__dirname, '../windows');
const asar = createRequire(path.join(desktop, 'package.json'))('@electron/asar');
const folder = path.resolve(process.argv[2]);
require('../windows/stage.cjs');
async function pack() {
  const source = path.join(folder, 'source');
  const file = path.join(folder, 'app.asar');
  fs.mkdirSync(source);
  for (const entry of ['main.cjs','updates.cjs','oauth.cjs','preload.cjs','game']) {
    fs.cpSync(path.join(desktop, entry), path.join(source, entry), { recursive: true });
  }
  fs.writeFileSync(path.join(source,'package.json'), JSON.stringify({
    name: 'apexgp-playtest', productName: 'ApexGP', version: '0.4.0', main: 'main.cjs', private: true
  }));
  const dirs = require('node:child_process').execFileSync(process.execPath, [
    path.join(path.dirname(process.execPath),'node_modules/npm/bin/npm-cli.js'),
    'ls','--omit=dev','--parseable','--all'
  ], {cwd:desktop,encoding:'utf8'}).trim().split(/\r?\n/);
  for (const dir of dirs.slice(1)) {
    const rel=path.relative(desktop,dir);
    if (!rel.startsWith('node_modules'+path.sep)) throw Error('Invalid dependency');
    fs.cpSync(dir,path.join(source,rel),{recursive:true,filter:file=>path.basename(file)!=='node_modules'});
  }
  await asar.createPackage(source,file);
  for (const item of asar.listPackage(file)) {
    const relative = item.slice(1);
    const original = path.join(source, relative);
    if (fs.statSync(original).isFile() && !asar.extractFile(file,relative).equals(fs.readFileSync(original)))
      throw Error('Invalid ASAR file ' + relative);
  }
  const hash = crypto.createHash('sha256').update(asar.getRawHeader(file).headerString).digest('hex');
  fs.writeFileSync(path.join(folder,'header.sha256'),hash);
}
pack().catch(e => { console.error(e); process.exitCode=1; });
