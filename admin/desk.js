export const files = ['site-edits.json','contact-data.json','services-data.json','partners-data.json','business-stats.json','work-data.json','countries.json'];
export const local = location.hostname === '127.0.0.1' && location.pathname === '/admin/';
let key;
if (local) {
  key = location.hash.slice(1) || sessionStorage.getItem('editor-session');
  if (location.hash) history.replaceState(null, '', location.pathname);
  if (key) sessionStorage.setItem('editor-session', key);
}

export async function desktop(action, body) {
  if (!key) throw Error('افتح اختصار إدارة عام الأعمال من سطح المكتب.');
  const response = await fetch('/api/' + action, {
    method: 'POST', cache: 'no-store', credentials: 'omit',
    headers: {'Content-Type':'application/json', 'X-Aam-Session':key},
    body: JSON.stringify(body ?? {})
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.error || 'تعذّر الاتصال بخدمة الجهاز.');
  return result;
}

const draftDb = () => new Promise((resolve, reject) => {
  const request = indexedDB.open('aam-editor-v1', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('drafts');
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
let db;
export async function draft(action, revision, snapshot) {
  db ??= draftDb();
  const database = await db;
  return new Promise((resolve, reject) => {
    const tx = database.transaction('drafts', action === 'get' ? 'readonly' : 'readwrite');
    const store = tx.objectStore('drafts');
    const req = action === 'put' ? store.put(snapshot, revision) : store[action](revision);
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = () => reject(tx.error);
  });
}

export function describeChanges(initial, data, count) {
  const notes = [];
  for (const [file, label] of [['contact-data.json','العنوان'],['site-edits.json','محتوى الصفحات وبيانات التواصل'],
    ['partners-data.json','الشركاء'],['work-data.json','الأعمال'],['business-stats.json','الأرقام']]) {
    if (JSON.stringify(initial[file]) !== JSON.stringify(data[file])) notes.push(label);
  }
  const a = initial['services-data.json'], b = data['services-data.json'];
  if (JSON.stringify(a.categories) !== JSON.stringify(b.categories)) notes.push('تصنيفات الخدمات');
  const previous = new Map(a.services.map(s => [s.id, s]));
  for (const s of b.services) {
    if (!previous.has(s.id)) notes.push('إضافة «' + s.title + '»');
    else if (JSON.stringify(previous.get(s.id)) !== JSON.stringify(s)) notes.push('تعديل «' + s.title + '»');
    previous.delete(s.id);
  }
  for (const s of previous.values()) notes.push('حذف «' + s.title + '»');
  const ids = list => list.map(s=>s.id).join(',');
  if (ids(a.services) !== ids(b.services) && a.services.length === b.services.length) notes.push('ترتيب الخدمات');
  if (count) notes.push('صور جديدة (' + count + ')');
  return notes.join(' • ');
}
