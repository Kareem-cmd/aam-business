import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
const read = file => readFileSync(new URL(file, import.meta.url),'utf8');
const out = new URL('../',import.meta.url);
const plain = file => read(file).replace(/^import .*?;\r?\n/gm,'').replace(/^export /gm,'');
const build = plain('build.mjs');
const catalog = plain('catalog.mjs').replace(/^const esc=.*$/m,'');
const forms = plain('platform-forms.mjs');
const start = build.indexOf('const partners=');
const stop = build.indexOf('for(const name of readdirSync(out)');
if(start < 0 || stop < 0) throw Error('Unrecognized build layout');
const body = build.slice(start,stop)
 .replace(/^const out=.*$/m,"const out=new URL('https://build.invalid/');")
 .replace(/JSON\.parse\(readFileSync\(new URL\('\.\/([^']+)',\s*import.meta.url\),\s*'utf8'\)\)/g,(_,key)=>'data['+JSON.stringify(key)+']')
 .replace(/!existsSync\(new URL\('[^']*'\+p.asset,import.meta.url\)\)/,'!assetNames.has(p.asset.slice(8))');
const adapt = code => code.replace(/JSON\.parse\(readFileSync\(new URL\('\.\/([^']+)',import.meta.url\),'utf8'\)\)/g,(_,key)=>'data['+JSON.stringify(key)+']');
const hash = file=>createHash('sha256').update(readFileSync(new URL(file,out))).digest('hex').slice(0,12);
const versions=Object.fromEntries(readdirSync(out).filter(f=>/\.(js|css)$/.test(f)).map(f=>[f,hash(f)]));
versions['journey/index.html']=hash('journey/index.html');
const moduleText=`// Generated from the same service and page templates as the public site.
import { applyEdits } from './content.js';
export function render(data,assetNames){
const pages={};
const writeFileSync=(url,text)=>{pages[url.pathname.slice(1)]=text};
const assert={ok(value,message){if(!value)throw Error(message)},equal(a,b,message){if(a!==b)throw Error(message||'Invalid value')}};
${plain('catalog-schema.mjs')}
${adapt(forms)}
${adapt(catalog)}
${body}
const versions=${JSON.stringify(versions)};
for(const [name,raw] of Object.entries(pages)){
 if(!name.endsWith('.html'))continue;
 let html=raw.replace(/(src|href)="\\/([^"?]+\\.(?:js|css))"/g,(_,a,p)=>a+'="/'+p+'?v='+versions[p]+'"')
 .replace(/(src|href)="\\/(?!\\/)([^"]*)"/g,(_,a,p)=>a+'="./'+(!p||p.startsWith('#')?'index.html'+p:p)+'"')
 .replace('./journey/index.html"','./journey/index.html?v='+versions['journey/index.html']+'"');
 const base='https://kareem-cmd.github.io/aam-business/';
 const current=['index.html','services.html','about.html'].includes(name), url=base+(name==='index.html'?'':name);
 html=html.replace('content="noindex,nofollow"',current?'content="index,follow"':'content="noindex,follow"')
 .replace('</head>','<link rel="canonical" href="'+(current?url:name==='journey-edition.html'?base:base+'services.html')+'"><meta property="og:url" content="'+url+'"><meta property="og:type" content="website"><meta property="og:image" content="'+base+'assets/hero-v2.webp"></head>');
 pages[name]=applyEdits(html,data['site-edits.json'],name);
}
return pages;
}`;
writeFileSync(new URL('admin/render.js',out),moduleText);
writeFileSync(new URL('admin/assets.json',out),JSON.stringify(readdirSync(new URL('assets/',out)).filter(x=>/\.(png|jpe?g|webp|svg)$/.test(x))));
