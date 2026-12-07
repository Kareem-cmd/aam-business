import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const root='..',data=JSON.parse(fs.readFileSync('services-data.json'));
const active=data.services.filter(s=>s.active!==false);
const govt=active.filter(s=>s.category!=='marketing');
const html=fs.readFileSync(root+'/services.html','utf8');
assert.equal((html.match(/class="platform-form"/g)||[]).length,active.length);
for(const s of active){assert.ok(html.includes(`id="type-${s.id}"`));for(const t of s.details)assert.ok(html.includes(t.replaceAll('&','&amp;').replaceAll('"','&quot;')));}
const stats=JSON.parse(fs.readFileSync('business-stats.json'));const landing=fs.readFileSync(root+'/index.html','utf8');for(const n of Object.values(stats))if(n!==null)assert.ok(landing.includes('data-count="'+n+'"'));
const country=JSON.parse(fs.readFileSync('countries.json'));assert.equal(country.length,245);assert.ok(country.some(c=>c.code==='SA'&&c.dial==='966'));
let assets=0;for(const f of ['journey/index.html']){const text=fs.readFileSync(root+'/'+f,'utf8');for(const m of text.matchAll(/(?:src|href)="([^"#]+)"/g)){if(/^https?:/.test(m[1]))throw Error('External journey dependency');assert.ok(fs.existsSync(path.resolve(root,path.dirname(f),m[1].split('?')[0])),m[1]);assets++;}}
for(const m of fs.readFileSync(root+'/journey/part-16.js','utf8').matchAll(/src: '([^']+)'/g))assert.ok(fs.existsSync(root+'/journey/'+m[1]));
const form=fs.readFileSync(root+'/platform-forms.js','utf8');assert.ok(form.includes('text.textContent='));assert.ok(!/innerHTML|localStorage|sessionStorage|fetch\(/.test(form));
const bridge=fs.readFileSync(root+'/journey-bridge.js','utf8');assert.ok(bridge.includes('e.origin!==location.origin'));assert.ok(bridge.includes('e.source!==frame.contentWindow'));
console.log(JSON.stringify({platforms:govt.length,subservices:govt.reduce((n,s)=>n+s.details.length,0),marketing:active.length-govt.length,forms:active.length,countries:245,localJourneyAssets:assets,passed:true}));
