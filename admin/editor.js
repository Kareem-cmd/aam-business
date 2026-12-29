import {render} from './render.js';

const repo = 'Kareem-cmd/aam-business';
const api = 'https://api.github.com/repos/' + repo;
import {files, local, desktop, draft, describeChanges} from './desk.js';
const byId = id => document.getElementById(id);
const editor = byId('editor');
const sections = [
 ['brand','الهوية والتنقل','.site-header'],['welcome','الترحيب','#welcome-dialog'],['hero','الواجهة الرئيسية','.hero'],
 ['about','من نحن','#about'],['stats','أرقامنا','#numbers'],['services','الخدمات','#services'],['work','أعمالنا','#work'],
 ['partners','الشركاء','#partners'],['contact','التواصل','#contact'],['footer','التذييل والدفع','footer,#payment-info'],
 ['aboutPage','صفحة الشركة','main'],['catalogPage','دليل الخدمات','.catalog-intro,.catalog-toolbar,.catalog-assist,.other-service'],
 ['media','الصور والشعارات',''],['seo','عناوين البحث والمشاركة','']
];
let data, initial, base, token='', current='hero', assetNames, originalPages, stagedPages, busy=false;
const uploads=new Map();
const previewUrls=[];
function clearPreview(){for(const url of previewUrls)URL.revokeObjectURL(url);previewUrls.length=0;}
byId('review-dialog').addEventListener('close',clearPreview);
const rawUrl=(revision,path)=>'https://raw.githubusercontent.com/'+repo+'/'+revision+'/'+path;
const text=(tag,value,parent)=>{const el=document.createElement(tag);el.textContent=value;parent.append(el);return el};
const button=(label,parent,fn,kind='secondary')=>{const b=text('button',label,parent);b.type='button';b.className=kind;b.onclick=fn;return b};
const status=v=>{byId('status').textContent=v};
function modified(){return files.filter(f=>JSON.stringify(data[f])!==JSON.stringify(initial[f]))}
function dirty(){return modified().length>0||uploads.size>0}
let baselineAssets, draftVersion = 0, savedVersion = 0;
function changed(save = true) {
 const pending = dirty();
 byId('review').disabled = byId('discard').disabled = !pending;
 status(pending ? 'تعديلات بانتظار المراجعة' : 'آخر نسخة محفوظة');
 if (!local || !save) return;
 const version = ++draftVersion;
 const snapshot = pending ? {data:structuredClone(data), uploads:new Map(uploads), current} : undefined;
 byId('saved').textContent = pending ? 'جارٍ حفظ المسودة…' : '';
 draft(pending ? 'put' : 'delete', base, snapshot).then(() => {
   if (draftVersion !== version) return;
   savedVersion = version;
   byId('saved').textContent = pending ? 'حُفظت المسودة على هذا الجهاز' : '';
 }).catch(() => { byId('saved').textContent = 'تعذّر حفظ المسودة على الجهاز'; });
}
byId('discard').onclick = () => {
 if (busy || !confirm('إلغاء كل التعديلات والصور المضافة والرجوع إلى النسخة المنشورة؟')) return;
 data = structuredClone(initial);
 uploads.clear();
 assetNames = new Set(baselineAssets);
 draw();
 changed();
};
if (window.top !== window.self) throw Error('افتح لوحة الإدارة في نافذة مستقلة.');
if (local) byId('public-site').href='https://kareem-cmd.github.io/aam-business/';
byId('connection').textContent = local ? 'جارٍ المزامنة…' : 'نسخة الويب';

async function request(path,method='GET',body){
 const headers={'Accept':'application/vnd.github+json'};
 if(body!==undefined)headers['Content-Type']='application/json';
 if(token)headers.Authorization='Bearer '+token;
 const response=await fetch(api+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
 if(!response.ok)throw Error(response.status===401||response.status===403?'تحقق من صلاحية رمز المستودع وحدود GitHub.':response.status===409||response.status===422?'تعذّر اعتماد النسخة. تحقق من أحدث تغييرات المستودع وصلاحيات الفرع.':'تعذّر الوصول إلى المستودع ('+response.status+')');
 return response.json();
}
async function json(url){const r=await fetch(url,{cache:'no-store'});if(!r.ok)throw Error('تعذر تحميل بيانات الموقع');return r.json()}
function field(parent,label,value,set,kind='text',choices=[]){
 const wrap=text('label',label,parent);
 const input=document.createElement(choices.length?'select':kind==='long'?'textarea':'input');
 if(choices.length){for(const [id,name] of choices)input.add(new Option(name,id))}
 else if(kind!=='long')input.type=kind;
 input.value=value??'';wrap.append(input);
 input.addEventListener('input',()=>{set(input.value);changed()});
 return input;
}
function detail(parent,label){const d=document.createElement('details');parent.append(d);text('summary',label,d);return d}
function lists(parent,items,addLabel,factory,describe,fields){
 const add=button(addLabel,parent,()=>{
   items.push(factory());draw();changed();
   const card=editor.querySelector('details.record:last-of-type');
   card.open=true;card.querySelector('input')?.select();card.scrollIntoView({block:'center'});
 },'add');
 add.setAttribute('aria-label',addLabel);
 items.forEach((item,i)=>{const card=detail(parent,describe(item)||'عنصر جديد');card.className='record';fields(card,item);
 const updateLabel = () => {
   card.querySelector('summary').textContent=describe(item)||'عنصر جديد';
   if (current==='services') {
     card.querySelector('summary').dataset.state=item.active===false?'موقوفة':'ظاهرة';
     card.dataset.category=item.category;
     card.dataset.search=[item.title,item.provider,...item.details].join(' ').toLowerCase();
   }
 };
 updateLabel();card.addEventListener('input',updateLabel);
 const actions=text('div','',card);actions.className='tools';
 for(const [delta,label] of [[-1,'تحريك لأعلى'],[1,'تحريك لأسفل']]){const dest=i+delta;const b=button(label,actions,()=>{[items[i],items[dest]]=[items[dest],items[i]];draw();changed()});b.disabled=dest<0||dest>=items.length}
 button('حذف',actions,()=>{if(confirm('حذف «'+describe(item)+'» من المسودة؟')){items.splice(i,1);draw();changed()}},'danger')});
}
function simple(parent,obj,key,label,kind='text'){return field(parent,label,obj[key],v=>obj[key]=v,kind)}
function lines(parent,obj,key,label){field(parent,label,(obj[key]||[]).join('\n'),v=>obj[key]=v.split('\n').map(x=>x.trim()).filter(Boolean),'long')}
function imageField(parent,obj,key,prefix=''){
 const thumb=document.createElement('img');
 thumb.className='asset-list';thumb.alt='';thumb.loading='lazy';parent.append(thumb);
 let objectUrl;
 function show(name){
   if(objectUrl)URL.revokeObjectURL(objectUrl);
   objectUrl=uploads.has(name)?URL.createObjectURL(uploads.get(name)):null;
   thumb.src=objectUrl||'../assets/'+name;
   if(objectUrl)thumb.onload=()=>URL.revokeObjectURL(objectUrl);
 }
 const select=field(parent,'الصورة',obj[key]?.replace(prefix,''),v=>{obj[key]=prefix+v;show(v)},'text',[...assetNames].map(n=>[n,n]));
 show(select.value);
}
function ensureValid(){
 for(const c of data['services-data.json'].categories){if(!c.highlights.every(t=>typeof t==='string'&&!/[<>]/.test(t)))throw Error('راجع عناوين التصنيفات')}
 for(const s of data['services-data.json'].services){if(!assetNames.has(s.image))throw Error('اختر صورة للخدمة '+s.title)}
 for(const w of data['work-data.json'])if(!assetNames.has(w.image)||w.sector.includes('"'))throw Error('راجع صورة المشروع واسم القطاع');
 const edits=data['site-edits.json'];if(!/^\d{8,15}$/.test(edits.whatsapp))throw Error('أدخل رقم واتساب شاملاً مفتاح الدولة وبالأرقام فقط');
 if(edits.email && !/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(edits.email))throw Error('راجع البريد الإلكتروني');
 if(Object.values(edits.images).some(v=>!assetNames.has(v)))throw Error('صورة غير متاحة');
}
function services(){
 const catalog=data['services-data.json'];
 const categories=detail(editor,'تعديل التصنيفات الثلاثة');
 for(const c of catalog.categories){const d=detail(categories,'التصنيف · '+c.name);simple(d,c,'name','اسم التصنيف');simple(d,c,'description','النبذة','long');lines(d,c,'highlights','الخدمات البارزة، كل بند في سطر')}
 const filters=text('div','',editor);filters.className='filters';
 const query=field(filters,'بحث في الخدمات','',filter,'search');
 query.placeholder='اسم الخدمة أو المنصة';
 const group=field(filters,'التصنيف','',filter,'text',[['','كل التصنيفات'],...catalog.categories.map(c=>[c.id,c.name])]);
 const total=text('output','',editor);
 function filter(){
   let count=0;
   for(const record of editor.querySelectorAll('.record')){
     record.hidden=!!((group.value && record.dataset.category!==group.value)||!record.dataset.search.includes(query.value.trim().toLowerCase()));
     if(!record.hidden)count++;
   }
   total.textContent=count ? 'عرض '+count+' من '+catalog.services.length+' خدمة' : 'لا توجد خدمات مطابقة';
 }
 lists(editor,catalog.services,'إضافة خدمة',()=>({id:'s-'+crypto.randomUUID(),title:'خدمة جديدة',description:'',provider:'',category:catalog.categories[0].id,type:'أساسية',details:[],image:'service-founding.webp',active:true}),s=>s.title,(d,s)=>{
 simple(d,s,'title','اسم الخدمة');field(d,'التصنيف',s.category,v=>s.category=v,'text',catalog.categories.map(c=>[c.id,c.name]));
 simple(d,s,'provider','الجهة أو المنصة');simple(d,s,'description','نبذة عن الخدمة','long');lines(d,s,'details','الخدمات الفرعية، كل خدمة في سطر');imageField(d,s,'image');field(d,'حالة العرض',s.active===false?'off':'on',v=>s.active=v==='on','text',[['on','ظاهرة للعملاء'],['off','موقوفة']]);
 });
 filter();
}
function textFields(selector,pageName){
 const doc=new DOMParser().parseFromString(originalPages[pageName],'text/html');const found=new Set();
 for(const el of doc.querySelectorAll(selector)){
  const walk=doc.createTreeWalker(el,NodeFilter.SHOW_TEXT);
  for(let n=walk.nextNode();n;n=walk.nextNode()){
   const key=n.nodeValue.trim();if(!/[\u0600-\u06ff]/.test(key)||n.parentElement.closest('svg,script,style,.number-value,.number-sr,.work-grid,.marquee-window,.service-grid,address'))continue;
   found.add(key);
  }
 }
 const edits=data['site-edits.json'].text;
 for(const key of found)field(editor,key,edits[key]??key,v=>{if(v===key)delete edits[key];else edits[key]=v},key.length>65?'long':'text');
}
function draw(){
 const section=sections.find(s=>s[0]===current);
 editor.replaceChildren();byId('heading').textContent=section[1];
 for(const nav of byId('sections').children)nav.setAttribute('aria-current',nav.dataset.section===current);
 if(matchMedia('(max-width:740px)').matches)byId('sections').querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest',inline:'center'});
 if(current==='services')services();
 if(current==='stats'){const stats=data['business-stats.json'];for(const [k,l] of [['clientsServed','الشركات والمستثمرون'],['premiumResidenciesIssued','الإقامات المميزة'],['platforms','الجهات والمنصات']])field(editor,l,stats[k],v=>stats[k]=v===''?null:Number(v),'number')}
 if(current==='contact'){simple(editor,data['contact-data.json'],'headquartersAddress','عنوان المقر');simple(editor,data['site-edits.json'],'whatsapp','رقم واتساب الدولي');simple(editor,data['site-edits.json'],'email','البريد الإلكتروني للتواصل (اختياري)')}
 if(current==='work')lists(editor,data['work-data.json'],'إضافة مشروع',()=>({title:'مشروع جديد',sector:'',text:'',image:'work-city.webp'}),x=>x.title,(d,x)=>{simple(d,x,'title','العنوان');simple(d,x,'sector','القطاع');simple(d,x,'text','الوصف','long');imageField(d,x,'image')});
 if(current==='partners')lists(editor,data['partners-data.json'],'إضافة جهة',()=>({name:'جهة جديدة',asset:'/assets/partner-cma.svg'}),x=>x.name,(d,x)=>{simple(d,x,'name','اسم الجهة');imageField(d,x,'asset','/assets/')});
 if(current==='media')media();
 if(current==='seo'){
  const seo=data['site-edits.json'].seo??{};
  for(const [name,label] of [['index.html','الرئيسية'],['services.html','الخدمات'],['about.html','من نحن']]){
   const doc=new DOMParser().parseFromString(originalPages[name],'text/html'),d=detail(editor,label);
   for(const [key,l,def] of [['title','عنوان الصفحة',doc.title],['description','وصف البحث',doc.querySelector('meta[name=description]').content]]){
    field(d,l,seo[name]?.[key]??def,v=>{data['site-edits.json'].seo=seo;(seo[name]??={})[key]=v},key==='description'?'long':'text');
   }
  }
 }
 if(section[2])textFields(section[2],current==='aboutPage'?'about.html':current==='catalogPage'?'services.html':'index.html');
}
function media(){
 const input=field(editor,'رفع صورة JPG أو PNG أو WebP (حتى 2 ميغابايت)','',()=>{},'file');input.accept='image/png,image/jpeg,image/webp';
 input.onchange=async()=>{const file=input.files[0];if(!file)return;
 try{if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>2*1024*1024)throw Error('اختر صورة صالحة حتى 2 ميغابايت');
 const bitmap=await createImageBitmap(file);const pixels=bitmap.width*bitmap.height;bitmap.close();
 if(pixels>24000000)throw Error('اختر صورة لا تتجاوز 24 مليون بكسل.');
 if(uploads.size>=6)throw Error('انشر الصور الست أولًا ثم ارفع المزيد.');
 const name='upload-'+crypto.randomUUID()+'.'+({'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[file.type]);
 uploads.set(name,file);assetNames.add(name);draw();changed();status('الصورة جاهزة للاختيار · '+name);
 }catch(e){status(e.message)}};
 const images=data['site-edits.json'].images;
 const doc=new DOMParser().parseFromString(originalPages['index.html']+originalPages['about.html'],'text/html');
 const displayed=new Map();for(const img of doc.querySelectorAll('img[src^="./assets/"]')){const name=img.getAttribute('src').slice(9);if(!displayed.has(name))displayed.set(name,img.alt||name)}
 for(const [name,label] of displayed){const d=detail(editor,label);const img=document.createElement('img');img.src='../assets/'+name;img.className='asset-list';img.alt=label;d.append(img);field(d,'استبدال الصورة',images[name]??name,v=>{if(v===name)delete images[name];else images[name]=v},'text',[...assetNames].map(n=>[n,n]))}
}
function preview(){
 clearPreview();
 const doc=new DOMParser().parseFromString(stagedPages[byId('preview-page').value],'text/html');
 doc.querySelectorAll('script,iframe,meta[http-equiv],link[rel=preload]').forEach(n=>n.remove());
 for(const el of doc.querySelectorAll('[src],[href]'))for(const attr of ['src','href']){
 const path=el.getAttribute(attr);if(path?.startsWith('./'))el.setAttribute(attr,new URL('../'+path.slice(2),location.href).href)}
 for(const link of doc.querySelectorAll('a')) link.removeAttribute('href');
 doc.querySelectorAll('[loading="lazy"]').forEach(img=>img.loading='eager');
 const rule=doc.createElement('meta');rule.httpEquiv='Content-Security-Policy';rule.content="default-src 'none'; img-src "+location.origin+" blob:; style-src "+location.origin+" 'unsafe-inline'; font-src "+location.origin+"; form-action 'none'";doc.head.prepend(rule);
 for(const img of doc.images){const f=uploads.get(new URL(img.src).pathname.split('/').pop());if(f){const url=URL.createObjectURL(f);previewUrls.push(url);img.src=url}}
 byId('preview').srcdoc=doc.documentElement.outerHTML;
}
byId('review').onclick=()=>{try{ensureValid();stagedPages=render(data,assetNames);byId('changes').textContent=describeChanges(initial,data,uploads.size);
 byId('preview-page').value=['services','catalogPage'].includes(current)?'services.html':current==='aboutPage'?'about.html':'index.html';byId('feedback').textContent='';preview();byId('review-dialog').showModal()}catch(e){status('راجع الحقول · '+e.message)}};
byId('preview-page').onchange=preview;
byId('back').onclick=()=>byId('review-dialog').close();
byId('cancel-login').onclick=()=>byId('login').close();
byId('authenticate').onclick=async()=>{token=byId('token').value.trim();byId('token').value='';
 try{const info=await request('');if(!info.permissions?.push)throw Error('يلزم حساب لديه صلاحية كتابة للمستودع');byId('login').close();byId('connection').textContent='متصل لهذه الجلسة';byId('feedback').textContent='تم الاتصال. اضغط نشر التعديلات لاعتماد النسخة.'}
 catch(e){token='';byId('login-status').textContent=e.message}};
function base64(file){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=reject;r.readAsDataURL(file)})}
byId('publish').onclick=async()=>{
 if(!local&&!token){byId('login').showModal();return}if(busy)return;busy=true;byId('publish').disabled=true;byId('back').disabled=true;const feedback=byId('feedback');feedback.textContent='جارٍ نشر التعديلات…';
 try{
 const previousBase=base;
 if(local){
   const images={};
   for(const [name,file] of uploads)images[name]=await base64(file);
   const result=await desktop('publish',{base,changes:Object.fromEntries(modified().map(f=>[f,data[f]])),images});
   base=result.revision;
 } else {
 const head=await request('/git/ref/heads/main');if(head.object.sha!==base)throw Error('تغيّر الموقع منذ فتح اللوحة. أعد فتحها لتحرير أحدث نسخة.');
 const commit=await request('/git/commits/'+base);const tree=[];
 for(const file of modified())tree.push({path:'source/'+file,mode:'100644',type:'blob',content:JSON.stringify(data[file],null,2)+'\n'});
 for(const [path,content] of Object.entries(stagedPages))tree.push({path,mode:'100644',type:'blob',content});
 for(const [name,file] of uploads){const blob=await request('/git/blobs','POST',{content:await base64(file),encoding:'base64'});tree.push({path:'assets/'+name,mode:'100644',type:'blob',sha:blob.sha})}
 if(uploads.size)tree.push({path:'admin/assets.json',mode:'100644',type:'blob',content:JSON.stringify([...assetNames])});
 const t=await request('/git/trees','POST',{base_tree:commit.tree.sha,tree});const next=await request('/git/commits','POST',{message:'Update website content from Arabic admin',tree:t.sha,parents:[base]});
 await request('/git/refs/heads/main','PATCH',{sha:next.sha,force:false});base=next.sha;
 }
 if(local)draft('delete',previousBase).catch(()=>{});
 baselineAssets=new Set(assetNames);
 byId('saved').textContent='';
 initial=structuredClone(data);uploads.clear();originalPages=render({...data,'site-edits.json':{text:{},images:{}}},assetNames);changed(false);byId('review-dialog').close();status('تم حفظ النسخة في GitHub وبدأ نشر الموقع.');
  }catch(e){feedback.textContent=e.message}finally{busy=false;byId('publish').disabled=false;byId('back').disabled=false}
};
byId('review-dialog').addEventListener('cancel',e=>{if(busy)e.preventDefault()});
window.addEventListener('beforeunload',e=>{if(busy||(data&&dirty()&&(!local||savedVersion!==draftVersion))){e.preventDefault();e.returnValue=''}});
(async()=>{try{
 if(local){
   const state=await desktop('load');
   base=state.revision;
   data=state.data;
   assetNames=new Set(state.assets);
   byId('connection').textContent='متصل من هذا الجهاز';
 } else {
 base=(await request('/git/ref/heads/main')).object.sha;
 const pairs=await Promise.all(files.map(async f=>[f,await json(rawUrl(base,'source/'+f))]));data=Object.fromEntries(pairs);
 assetNames=new Set(await json(rawUrl(base,'admin/assets.json')));
 }
 initial=structuredClone(data);
 baselineAssets=new Set(assetNames);
 if(local){
   const saved=await draft('get',base).catch(()=>null);
   if(saved){
     data=saved.data;
     current=saved.current;
     for(const [name,file] of saved.uploads){uploads.set(name,file);assetNames.add(name)}
     byId('saved').textContent='استعدنا مسودتك على هذا الجهاز';
   }
 }
 originalPages=render({...data,'site-edits.json':{text:{},images:{}}},assetNames);
 for(const [id,label] of sections){const b=button(label,byId('sections'),()=>{current=id;draw();window.scrollTo(0,0)});b.dataset.section=id}
 draw();changed(false);
 }catch(e){byId('connection').textContent='غير متصل';status('تعذر تحميل الإدارة · '+e.message);button('إعادة المحاولة',editor,()=>location.reload())}})();
