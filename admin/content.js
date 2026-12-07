export function applyEdits(html, edits, pageName) {
  const escape = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  if(edits.email && /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(edits.email)){
    html=html.replaceAll('البريد المعتمد قريبًا','<a href="mailto:'+edits.email+'">'+edits.email+'</a>');
  }
  html = html.replace(/>([^<>]+)</g, (original, text) => {
    const value = edits.text?.[text.trim()];
    return typeof value === 'string' ? '>'+escape(value)+'<' : original;
  });
  html = html.replace(/((?:src|href|content)="(?:\.\/assets\/|https:\/\/kareem-cmd\.github\.io\/aam-business\/assets\/))([a-zA-Z0-9_.-]+)"/g,(original,prefix,file)=>{
    const replacement = edits.images?.[file];
    return replacement && /^[\w-]+\.(?:webp|png|jpe?g|svg)$/i.test(replacement) ? prefix+replacement+'"' : original;
  });
  if(edits.whatsapp && /^\d{8,15}$/.test(edits.whatsapp)){
    html=html.replaceAll('wa.me/966135129550','wa.me/'+edits.whatsapp).replaceAll('+966 13 512 9550','+'+edits.whatsapp);
  }
  const meta = edits.seo?.[pageName==='journey-edition.html'?'index.html':pageName];
  if(meta?.title){
    const title=escape(meta.title);
    html=html.replace(/<title>[^<]*<\/title>/,()=>'<title>'+title+'</title>').replace(/(<meta property="og:title" content=")[^"]*"/,(_,p)=>p+title+'"');
  }
  if(meta?.description){html=html.replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*"/g,(_,p)=>p+escape(meta.description)+'"')}
  return html;
}
