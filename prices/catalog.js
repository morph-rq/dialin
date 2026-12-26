const $=s=>document.querySelector(s), q=$('#q'), dialog=$('dialog'), list=$('#results'), brand=$('#brand'), sort=$('#sort');
let ru=localStorage.getItem('dialin-guide-lang')!=='en', group='all', grid=false, only=false, limit=24, rows=[], shown=[], previous=null;
const liked=new Set(JSON.parse(localStorage.getItem('dialin-guide-liked')||'[]'));
const tr=(r,e)=>ru?r:e, esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const num=n=>n.toLocaleString(ru?'ru-RU':'en-GB',{maximumFractionDigits:2});
const external=(url,label)=>'<a target="_blank" rel="noopener noreferrer" class="link" href="'+esc(url)+'">'+esc(label)+' ↗</a>';
const bank='https://nationalbank.kz/ru/exchangerates/ezhednevnye-oficialnye-rynochnye-kursy-valyut/';
const options=new URLSearchParams(location.search);
if(options.get('lang')==='en')ru=false;
if(options.get('lang')==='ru')ru=true;
$('#compare').checked=options.get('compare')==='1';
let photoUrl;
function release(){if(photoUrl)URL.revokeObjectURL(photoUrl);photoUrl=null}
async function fabricPhoto(p){
 const {packed}=await import('../atelier/packs.js');
 const file=await packed('p',p.id,p.sw,12);
 if(location.hash!=='#'+p.id||!dialog.open)return;
 release();photoUrl=URL.createObjectURL(file);
 $('.visual').insertAdjacentHTML('beforeend',external(photoUrl,tr('Фото ткани','Fabric photo')));
}
const categories={all:['Все','All'],furn:['Мебель','Furniture'],light:['Свет','Lighting'],rugs:['Ковры','Carpets'],linen:['Текстиль','Textiles'],wear:['Халаты','Robes'],decor:['Декор','Decor']};
const name=p=>p.n[ru?0:1], cat=p=>tr(...categories[p.g]), withImg=p=>p.pic||p.sw!=null;
function image(p){
 if(p.pic)return '<div class="thumb"><img loading="lazy" src="'+esc(p.pic)+'" alt="'+esc(name(p))+'"></div>';
 if(p.sw!=null)return '<div class="thumb"><i role="img" aria-label="'+tr('Образец ткани','Fabric swatch')+'" style="background-position:'+p.sw%26*4+'% '+Math.floor(p.sw/26)*4+'%"></i></div>';
 return '<div class="thumb emptyimg" aria-label="'+tr('Нет фото','No image')+'">D</div>';
}
function money(p){return '<div class="money">'+(p.t?num(p.t)+' ₸<small>'+num(p.p)+(p.c==='USD'?' $':' €')+'</small>':tr('По запросу','On request'))+'</div>'}
function reference(p,full=false){
 const arr=[];
 if(p.kz)arr.push(external(p.kz[1],'ITMebel.kz')+'<small>'+num(p.kz[0])+' € · '+tr('ориентир','indicative')+'</small>');
 if(p.official)arr.push(external(p.official[1],p.b)+'<small>'+num(p.official[0])+' € · '+(p.id==='L1194'?tr('тот же артикул','SKU match'):tr('другой размер','size differs'))+'</small>');
 if(p.id==='F3-017')arr.push(external('https://invogue.kz/catalog/2140','Invogue.kz'));
 if(p.sw!=null)arr.push(external('../atelier/?noshow#'+p.id,tr('В ателье','In the atelier')));
 if(!p.official&&p.b==='Frette'&&(full||!arr.length))arr.push(external('https://eu.frette.com/en_IT/',tr('Сайт Frette','Frette website')));
 if(p.web&&!p.official&&(full||!arr.length))arr.push(external(p.web[1],p.web[0]==='product'?tr('Модель','Product'):p.web[0]==='collection'?tr('Коллекция','Collection'):tr('Бренд','Brand')));
 return arr.join('<br>');
}
const fav=p=>'<button class="fav" aria-pressed="'+liked.has(p.id)+'" data-save="'+p.id+'" aria-label="'+esc(tr('В избранное','Save')+' '+name(p))+'"><svg><use href="#heart"/></svg></button>';
function row(p){
 const refs=reference(p);
 return '<div class="item"><a class="product" href="#'+p.id+'">'+image(p)+'<div class="name"><strong>'+esc(name(p))+'</strong><small>'+esc([p.b,p.size,p.wall?tr('Настенный','Wall hanging'):''].filter(Boolean).join(' · ')||cat(p))+'</small><small class="mobile">'+esc(p.a||p.id)+'</small></div></a><div class="brand">'+esc(p.id)+'<small>'+esc(p.a)+'</small></div>'+money(p)+'<div class="market '+(refs?'':'ghost')+'">'+(refs||'—')+'</div>'+fav(p)+'</div>'
}
function labels(){
 document.documentElement.lang=ru?'ru':'en';$('#lang').textContent=tr('EN','RU');
 $('h1').textContent=tr('Каталог и цены','Price guide');document.title='Dialin — '+$('h1').textContent;
 $('#date').textContent=tr('Алматы   /   26 декабря 2026','Almaty   /   26 December 2026');
 $('#basis').textContent=tr('Как рассчитаны цены','About the prices')+'  ↗';
 $('.feature span').textContent=tr('Ковёр L1297','Carpet L1297')+'  ↗';
 q.placeholder=tr('Найти предмет, бренд или артикул','Search products, brands or codes');q.setAttribute('aria-label',q.placeholder);
 $('#saved span').textContent=tr('Избранное','Saved');$('#saved').setAttribute('aria-label',$('#saved span').textContent);
 $('#close').setAttribute('aria-label',tr('Закрыть','Close'));$('#listmode').setAttribute('aria-label',tr('Список','List'));$('#gridmode').setAttribute('aria-label',tr('Сетка','Grid'));
 $('#compare + span').textContent=tr('Сравнить цены','Compare prices');$('#pics + span').textContent=tr('С фото','Images');
 const old=sort.value;
 sort.innerHTML=[tr('По умолчанию','Featured'),tr('Сначала дешевле','Price low to high'),tr('Сначала дороже','Price high to low'),tr('По названию','Name')].map((s,i)=>'<option value="'+i+'">'+s+'</option>').join('');sort.value=old||'0';sort.setAttribute('aria-label',tr('Сортировка','Sort'));
 const b=brand.value;brand.innerHTML='<option value="">'+tr('Все бренды','All brands')+'</option>'+[...new Set(rows.map(p=>p.b).filter(Boolean))].sort().map(b=>'<option>'+esc(b)+'</option>').join('');brand.value=b;
 brand.setAttribute('aria-label',tr('Бренд','Brand'));
 $('#more').textContent=tr('Показать ещё','Show more');
 $('footer').innerHTML=tr('Цены справочные. Наличие и комплектацию уточняйте в салоне. Изображения 3D-моделей приблизительны.','Indicative prices. Confirm availability and configuration with the showroom. 3D models are approximate.')+' &nbsp; '+external(bank,tr('Курсы НБК','NBK exchange rates'));
 $('#cats').innerHTML=Object.entries(categories).map(([k,v])=>'<button data-cat="'+k+'">'+tr(...v)+'</button>').join('');
}
const norm=v=>v.toLowerCase().replace(/ё/g,'е').replace(/[^a-zа-я0-9]/gi,'');
function render(reset=true){
 if(reset)limit=24;
 const words=q.value.trim().split(/\s+/).map(norm);
 shown=rows.filter(p=>(group==='all'||p.g===group)&&(!brand.value||brand.value===p.b)&&(!only||liked.has(p.id))&&(!$('#compare').checked||p.kz||p.official)&&(!$('#pics').checked||withImg(p))&&words.every(w=>p.index.includes(w)));
 if(['1','2'].includes(sort.value))shown.sort((a,b)=>!a.t-!b.t||((a.t||0)-(b.t||0))*(sort.value==='1'?1:-1));
 if(sort.value==='3')shown.sort((a,b)=>name(a).localeCompare(name(b),ru?'ru':'en'));
 $('#saved b').textContent=liked.size;$('#counter').textContent=num(shown.length)+' / '+num(rows.length);
 $('#saved').setAttribute('aria-pressed',only);$('#listmode').setAttribute('aria-pressed',!grid);$('#gridmode').setAttribute('aria-pressed',grid);
 document.querySelectorAll('[data-cat]').forEach(b=>b.setAttribute('aria-pressed',group===b.dataset.cat));
 list.className=grid?'cards':'';
 list.innerHTML=shown.length?'<div class="thead"><span>'+tr('Предмет','Item')+'</span><span>'+tr('Код и артикул','ID and reference')+'</span><span>Dialin</span><span>'+tr('Источники','Sources')+'</span></div>'+shown.slice(0,limit).map(row).join(''):'<div class="blank">'+(only&&!liked.size?tr('Сохраняйте предметы с помощью сердечка.','Use the heart to save your favorite items.'):tr('Ничего не найдено','No matching items'))+'<button class="link" id="reset">'+tr('Показать всё','Show all')+'</button></div>';
 $('#more').hidden=shown.length<=limit;
}
function show(){
 const id=location.hash.slice(1),p=rows.find(p=>p.id===id);
 if(!p&&id!=='prices'){dialog.close();return}
 if(!dialog.open)previous=document.activeElement;
 const a=$('article');
 if(!p){
 a.innerHTML='<div class="info wide"><h2 id="dtitle">'+tr('О ценах','About the prices')+'</h2><p>'+tr('Цены Dialin пересчитаны в тенге по курсу на 26 декабря 2026 года. Суммы округлены до целого тенге.','Dialin list prices are converted at 26 December 2026 rates and rounded to the nearest tenge.')+'</p><b>1 EUR = 488.52 ₸ &nbsp; / &nbsp; 1 USD = 456.73 ₸</b><p>'+tr('Ссылки ведут на сайты производителей и продавцов. Цена продавца указана в исходной валюте. Отделка, комплектация, налоги и доставка могут отличаться. Наличие и итоговую стоимость уточняйте в салоне.','Links lead to manufacturers and sellers. Seller prices retain their original currency. Finishes, specifications, tax and shipping may differ. Confirm final prices and availability with the showroom.')+'</p>'+external(bank,tr('Национальный банк Казахстана','National Bank of Kazakhstan'))+'</div>';
 }else{
 const detail=reference(p,true),note=p.official?(p.id==='L1194'?tr('Совпадает штрихкод 8054404747452. Цена Frette в Италии.','Barcode 8054404747452 matches the Italian Frette listing.'):tr('Длина стола с вставками отличается. Цена предзаказа без доставки.','Extended lengths differ. Pre-order price excludes shipping.')):p.kz?(p.id==='F3-035'?tr('У продавца указана другая высота.','The seller lists a different height.'):tr('Сравните отделку, обивку и условия доставки. Цена продавца — ориентир.','Confirm finish, upholstery and delivery terms. The seller price is indicative.')):'';
 a.innerHTML='<div class="visual">'+image(p)+'<small>'+(p.model?tr('Приблизительная 3D-модель','Approximate 3D model'):p.sw!=null?tr('Образец ткани','Fabric swatch'):p.pic?tr('Фото изделия','Product image'):tr('Фото пока нет','Photo unavailable'))+'</small>'+(p.photo?external(p.photo,tr('Открыть фото','Open photo')):p.pic&&!p.model?external(p.pic,tr('Открыть изображение','View image')):'')+'</div><div class="info"><small>'+esc([cat(p),p.b].filter(Boolean).join(' / '))+'</small><h2 id="dtitle">'+esc(name(p))+'</h2><small>'+esc([p.id,p.a,p.size,p.wall?tr('Настенный','Wall hanging'):''].filter(Boolean).join(' · '))+'</small>'+money(p)+'<p>'+tr('Уточните наличие и итоговую цену в салоне.','Confirm availability and final price with Dialin.')+'</p>'+(detail?'<section>'+detail+(note?'<p>'+note+'</p>':'')+'</section>':'')+'<a target="_blank" rel="noopener" class="primary" href="https://wa.me/77770998477?text='+encodeURIComponent(tr('Здравствуйте! Подскажите цену и наличие ','Hello! Please confirm price and availability for ')+name(p)+' ('+p.id+') '+location.href)+'">'+tr('Уточнить в WhatsApp','Enquire on WhatsApp')+' ↗</a><div class="tools"><button id="share" class="link">'+tr('Скопировать ссылку','Copy link')+'</button>'+fav(p)+'</div></div>';
 if(p.sw!=null)fabricPhoto(p).catch(()=>{});
 const offer=p.official||p.kz;
 if(offer){
  const converted=num(Math.round(offer[0]*488.52));
  $('.info section').insertAdjacentHTML('beforeend','<small>'+tr('В пересчёте по курсу НБК','Converted at the NBK rate')+' · '+converted+' ₸</small>');
 }
 $('#share').onclick=async e=>{try{await navigator.clipboard.writeText(location.href);e.target.textContent=tr('Ссылка скопирована','Link copied')}catch{prompt(tr('Ссылка','Link'),location.href)}};
 }
 if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
}
function close(){if(history.state?.item)history.back();else{history.replaceState(null,'',location.pathname+location.search);dialog.close()}}
dialog.oncancel=e=>{e.preventDefault();close()};dialog.onclose=()=>previous?.focus?.({preventScroll:true});$('#close').onclick=close;dialog.onclick=e=>{if(e.target===dialog)close()};
onhashchange=show;
dialog.addEventListener('close',release);
function clear(){only=false;group='all';q.value='';brand.value='';sort.value='0';$('#compare').checked=$('#pics').checked=false;render()}
document.addEventListener('click',e=>{
 let b=e.target.closest('button,a');if(!b)return;
 if(b.dataset.save){
 const id=b.dataset.save;liked.has(id)?liked.delete(id):liked.add(id);localStorage.setItem('dialin-guide-liked',JSON.stringify([...liked]));
 b.setAttribute('aria-pressed',liked.has(id));$('#saved b').textContent=liked.size;
 document.querySelectorAll('[data-save="'+id+'"]').forEach(x=>x.setAttribute('aria-pressed',liked.has(id)));if(only)render(false);
 }else if(b.dataset.cat){group=b.dataset.cat;render()}
 else if(b.id==='reset')clear();
 else if((b.matches('a[href^="#"]')||b.id==='basis')&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){e.preventDefault();history.pushState({item:true},'',b.hash||'#prices');show()}
});
$('#lang').onclick=()=>{ru=!ru;localStorage.setItem('dialin-guide-lang',ru?'ru':'en');labels();render(false)};
$('#saved').onclick=()=>{const next=!only;clear();only=next;render()};
$('#more').onclick=()=>{limit+=36;render(false)};
$('#listmode').onclick=()=>{grid=false;render(false)};$('#gridmode').onclick=()=>{grid=true;render(false)};
q.oninput=()=>render();[brand,sort,$('#pics'),$('#compare')].forEach(b=>b.onchange=()=>render());
document.onkeydown=e=>{if(e.key==='/'&&!dialog.open&&document.activeElement!==q){e.preventDefault();q.focus()}};
try{
 const response=await fetch('items.json');if(!response.ok)throw Error('catalog');
 rows=await response.json();
 if(Object.hasOwn(categories,options.get('category')))group=options.get('category');
 for(const p of rows)p.index=norm([p.id,...p.n,p.a,p.size,p.b,...categories[p.g],p.id==='L1194'?'8054404747452':''].join(' '));
 labels();render();show()
}catch(err){console.error(err);list.innerHTML='<div class="blank">Не удалось открыть каталог. <a class="link" href="./">Повторить / Reload</a></div>'}
