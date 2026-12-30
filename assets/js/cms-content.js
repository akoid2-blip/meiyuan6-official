(()=>{const $=(s,r=document)=>r.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])), mediaPath=v=>{const x=String(v??'').trim();if(!x)return '';if(/^(?:https?:)?\/\//i.test(x)||x.startsWith('data:')||x.startsWith('blob:'))return x;return '/'+x.replace(/^\.?\/+/, '')};
const get=async n=>{const r=await fetch('data/'+n+'.json',{cache:'no-store'});if(!r.ok)throw Error(n);return r.json()};
// CMS policies are rendered independently: failure in another collection must not
// prevent current booking terms from being shown. All CMS values are escaped.
const policySections = [['#policy .accordion','住宿須知'],['#booking .accordion','訂房政策']];
function policyText(content){
 const blocks=[];let paragraph=[],rules=[];
 const flushParagraph=()=>{if(paragraph.length){blocks.push('<p>'+paragraph.map(esc).join('<br>')+'</p>');paragraph=[]}};
 const flushRules=()=>{if(rules.length){blocks.push('<div class="info-list dining-rules">'+rules.map(line=>'<span>'+esc(line)+'</span>').join('')+'</div>');rules=[]}};
 String(content??'').split(/\r?\n/).forEach(raw=>{
  const line=raw.trim();
  if(!line){flushParagraph();flushRules();return}
  if(/^[✓✕]\s*/u.test(line)){flushParagraph();rules.push(line)}
  else{flushRules();paragraph.push(line)}
 });
 flushParagraph();flushRules();return blocks.join('');
}
function refundTable(item,baselineTable){
 const rows=item.refund_rows;
 if(rows!=null&&!Array.isArray(rows))throw Error('Invalid refund_rows');
 if(rows?.length){
  if(rows.some(r=>!r||typeof r.timing!=='string'||!r.timing.trim()||typeof r.deduction!=='string'||!r.deduction.trim()))throw Error('Invalid refund table row');
  return '<table class="policy-table"><thead><tr><th scope="col">取消時間</th><th scope="col">扣除訂金比例</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+esc(r.timing)+'</td><td>'+esc(r.deduction)+'</td></tr>').join('')+'</tbody></table>';
 }
 // Older CMS records lacked a table field; retain the seven embedded rows
 // rather than silently losing the refund schedule when loading that schema.
 return item.category==='訂房政策'&&item.title.replace(/^💳\s*/u,'').trim()==='取消訂房' ? baselineTable : '';
}
function renderPolicies(pol){
 if(!Array.isArray(pol?.items)||pol.items.some(x=>!x||!policySections.some(([,c])=>x.category===c)||typeof x.title!=='string'||!x.title.trim()||typeof x.content!=='string'))throw Error('Invalid policy data');
 const baselineTable=$('#booking .policy-table')?.outerHTML||'';
 // Construct both sections first; malformed data leaves the embedded policy intact.
 const updates=policySections.map(([selector,category])=>{
  const root=$(selector);
  const openTitles=new Set(Array.from(root?.querySelectorAll('.acc-item.open .acc-btn span:first-child')||[],n=>n.textContent));
  const items=pol.items.filter(x=>x.enabled!==false&&x.category===category);
  const cards=items.map(x=>{
   const open=openTitles.has(x.title);
   return `<div class="acc-item ${open?'open ':''}fade"><button class="acc-btn" type="button" aria-expanded="${open}"><span>${esc(x.title)}</span><span class="plus">＋</span></button><div class="acc-content" aria-hidden="${!open}"><div class="acc-content-inner">${refundTable(x,baselineTable)}${policyText(x.content)}</div></div></div>`;
  }).join('');
  return {root,cards};
 });
 updates.forEach(({root,cards})=>{if(root)root.innerHTML=cards});
}
async function initPolicies(){
 try{
  renderPolicies(await get('policies'));
  document.documentElement.dataset.policiesReady='true';
  window.dispatchEvent(new CustomEvent('meiyuan:content-updated'));
 }catch(e){console.warn('CMS policy fallback: using embedded policy content',e)}
}
async function init(){void initPolicies();try{const [hero,rooms,fac,attr,faq,site,seo,news,blog]=await Promise.all(['hero','rooms','facilities','attractions','faq','site','seo','news','blog'].map(get));
 document.title=seo.title; $('meta[name=description]')?.setAttribute('content',seo.description);$('meta[name=keywords]')?.setAttribute('content',seo.keywords);$('meta[property="og:title"]')?.setAttribute('content',seo.title);$('meta[property="og:description"]')?.setAttribute('content',seo.description);$('meta[property="og:image"]')?.setAttribute('content',new URL(mediaPath(seo.og_image),location.origin));
 $('.hero .kicker')&&( $('.hero .kicker').textContent=hero.kicker);$('.hero h1')&&($('.hero h1').textContent=hero.title);$('.hero-sub')&&($('.hero-sub').textContent=hero.subtitle);$('.hero-text')&&($('.hero-text').textContent=hero.description);
 const heroEl=$('.hero'); if(heroEl&&hero.slides?.length){heroEl.querySelectorAll('.slide').forEach(x=>x.remove());hero.slides.forEach((x,i)=>{const d=document.createElement('div');d.className='slide'+(i?'':' active');d.style.backgroundImage=`url("${mediaPath(x.image)}")`;d.setAttribute('role','img');d.setAttribute('aria-label',x.alt||hero.title);heroEl.prepend(d)})}
 const rc=$('#rooms .room-carousel');if(rc){const controls=rc.querySelector('.slider-controls');rc.querySelectorAll('.room-slide').forEach(x=>x.remove());rooms.rooms.filter(x=>x.enabled!==false).forEach((x,i)=>{const a=document.createElement('article');a.className='room-slide'+(i?'':' active');a.innerHTML=`<img src="${esc(mediaPath(x.image))}" alt="${esc(x.alt||x.name)}" loading="lazy" decoding="async"><div class="room-info"><h3>${esc(x.name)}</h3><div class="tags"><span class="tag">${esc(x.capacity)}</span>${(x.tags||[]).map(t=>`<span class="tag">${esc(t)}</span>`).join('')}</div><p>${esc(x.description)}</p></div>`;rc.insertBefore(a,controls)})}
 const fg=$('#services .facility-groups');if(fg)fg.innerHTML=fac.groups.filter(x=>x.enabled!==false).map(x=>`<article class="facility-group"><span class="facility-icon">${esc(x.icon)}</span><h3>${esc(x.name)}</h3><p class="facility-desc">${esc(x.description)}</p><ul>${(x.items||[]).map(i=>`<li>${esc(i)}</li>`).join('')}</ul></article>`).join('');
 const ag=$('#attractions .attraction-grid');if(ag)ag.innerHTML=attr.attractions.filter(x=>x.enabled!==false).map(x=>`<article class="attraction-card"><div class="attraction-media"><img src="${esc(mediaPath(x.image))}" alt="${esc(x.name)}代表照片" loading="lazy" decoding="async"></div><div class="attraction-body"><small>${esc(x.travel_time)}</small><h3>${esc(x.name)}</h3><p>${esc(x.description)}</p><a class="maps-btn" href="${esc(x.map_url)}" target="_blank" rel="noopener noreferrer">Google Maps 導航</a></div></article>`).join('');
 const fa=$('#faq .accordion');
 if(fa){
  const faqItems=(faq?.items||[]).filter(x=>x.enabled!==false);
  if(faqItems.length){
   fa.innerHTML=faqItems.map((x,i)=>`<div class="acc-item ${i?'':'open'}"><button class="acc-btn"><span>${esc(x.question)}</span><span class="plus">＋</span></button><div class="acc-content"><div class="acc-content-inner"><p>${esc(x.answer)}</p></div></div></div>`).join('');
  }
 }
 const contact=$('#contact .contact-grid');if(contact){contact.innerHTML=`<div class="contact-tile"><div class="contact-tile-body"><h3>📞 電話</h3><p>${esc(site.phone_display)}</p></div><a class="btn primary contact-cta" href="tel:${esc(site.phone_link)}">立即撥打</a></div><div class="contact-tile"><div class="contact-tile-body"><h3>LINE 官方帳號</h3><p>即時詢問房況、包棟預約與入住資訊。</p></div><a class="btn primary line-action contact-cta" href="${esc(site.line_url)}" target="_blank" rel="noopener">加入 LINE</a></div><div class="contact-tile"><div class="contact-tile-body"><h3>Facebook</h3><p>掌握最新住宿資訊、旅遊推薦與優惠活動。</p></div><a class="btn primary contact-cta" href="${esc(site.facebook_url)}" target="_blank" rel="noopener">前往粉絲專頁</a></div>${site.show_email&&site.email?`<div class="contact-tile"><div class="contact-tile-body"><h3>✉️ Email</h3><p>${esc(site.email)}</p></div><a class="btn primary contact-cta" href="mailto:${esc(site.email)}">寄送 Email</a></div>`:''}`}
 const makeCards=(title,eyebrow,items)=>{const s=document.createElement('section');s.className='cms-content-section';s.innerHTML=`<div class="wrap"><div class="section-head"><div class="eyebrow">${eyebrow}</div><h2 class="section-title">${title}</h2></div><div class="cms-card-grid">${items.map(x=>`<article class="cms-card"><img src="${esc(mediaPath(x.cover))}" alt="${esc(x.title)}" loading="lazy"><div><small>${esc(x.date)}</small><h3>${esc(x.title)}</h3><p>${esc(x.summary)}</p></div></article>`).join('')}</div></div>`;return s};
 /* News and blog remain CMS-managed but are not inserted into the current production homepage automatically. */
 window.dispatchEvent(new CustomEvent('meiyuan:content-updated'));
 }catch(e){console.warn('CMS data fallback: using embedded baseline content',e)}}
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',init):init();})();
