const fs=require('node:fs'), maps=require('../maps');
fs.mkdirSync('assets',{recursive:true});
for(const m of maps.LIST)fs.writeFileSync('assets/'+m.id+'.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 130"><path stroke="#eef4fc" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="5" d="'+maps.outlinePath(m,210,130,9)+'"/></svg>');
