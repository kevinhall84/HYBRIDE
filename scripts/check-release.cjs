const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=n=>fs.readFileSync(path.join(root,n),'utf8'),version=require('../package.json').version;
assert.equal(require('../package-lock.json').version,version);
const html=read('index.html'),sw=read('sw.js');
for(const [,url] of html.matchAll(/(?:src|href)="(\.\/[^"]+\.(?:js|css)\?v=[^"]+)"/g)){assert(url.endsWith('?v='+version),url);assert(sw.includes("'"+url+"'"),url);}
assert(sw.includes("'hybride-v"+version+"'"));
assert(html.includes('Content-Security-Policy'));
assert.equal(require('../core').VERSION,12);
assert(read('supabase/v39_program.sql').includes("'11','12'"));assert(read('supabase/v40_circle_snapshot.sql').includes("'10','11','12'"));
require('./rules-version.cjs');
JSON.parse(require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'bundle-garmin.cjs'),'--json'],{encoding:'utf8'}));
console.log('Release check: assets, format 12, migrations and worker bundle aligned.');
