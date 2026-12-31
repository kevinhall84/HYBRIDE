const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),names=['rules-version.js','core.js','progression.js','social.js','notifications.js','garmin-import.js','garmin-retry.js'];
const files=[{name:'index.ts',content:fs.readFileSync(path.join(root,'supabase/functions/garmin-sync/index.ts'),'utf8')},...names.map(name=>({name,content:fs.readFileSync(path.join(root,name),'utf8')}))];
const imports=[...files[0].content.matchAll(/import "\.\/([^"]+)"/g)].map(x=>x[1]);
if(imports.some(n=>!names.includes(n))||names.some(n=>!imports.includes(n)))throw Error('Garmin worker dependency mismatch');
if(process.argv.includes('--json'))process.stdout.write(JSON.stringify(files));
else {const dest=process.argv[2];if(!dest)throw Error('Use --json or an output directory');fs.mkdirSync(dest,{recursive:true});for(const f of files)fs.writeFileSync(path.join(dest,f.name),f.content);}
