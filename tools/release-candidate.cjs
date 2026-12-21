'use strict';
// Read-only preparation. Review output independently of any Git commit or deployment.
const path=require('node:path');
const fs=require('node:fs');
const crypto=require('node:crypto');
const release=require('../release.js');

async function candidate(directory,commit) {
  if(!directory || !/^[a-f0-9]{40}$/.test(commit||'')) throw Error('Supply the signed artifact directory and full source commit SHA');
  const version=release.version;
  const data={version,commit,approved:false,minimumSupportedVersion:version,mandatory:true,assets:{}};
  for(const target of release.targets) {
    const file=path.join(directory,release.filename(target,version));
    const hash=crypto.createHash('sha512');
    let size=0;
    for await (const chunk of fs.createReadStream(file)) {
      hash.update(chunk);
      size+=chunk.length;
    }
    data.assets[target]={size,sha512:hash.digest('base64')};
  }
  if(!release.approved({...data,approved:true})) throw Error('Invalid release metadata');
  return data;
}
if(require.main===module) candidate(...process.argv.slice(2))
  .then(data=>console.log(JSON.stringify(data,null,2)))
  .catch(error=>{console.error(error.message);process.exitCode=1});
module.exports=candidate;
