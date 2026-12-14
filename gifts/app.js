'use strict';
const DATA = JSON.parse(document.getElementById('gift-data').textContent);
const products = new Map(DATA.products.map(p => [p.id, p]));
const money = kopecks => new Intl.NumberFormat('ru-RU', {style:'currency', currency:'RUB', maximumFractionDigits: kopecks % 100 ? 2 : 0}).format(kopecks / 100);
const safe = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const storageKey = 'gifts-china-2027-v1';
let state = {quantities:{}, extras:{packaging:'',branding:'',delivery:''}, count:1};
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (saved && typeof saved === 'object') {
    for (const [id,q] of Object.entries(saved.quantities || {})) if (products.has(id)) state.quantities[id] = Math.min(99, Math.max(0,Math.trunc(Number(q)||0)));
    for (const key of ['packaging','branding','delivery']) if (saved.extras && saved.extras[key] !== undefined) state.extras[key] = saved.extras[key] === '' ? '' : Math.max(0,Number(saved.extras[key])||0);
    state.count = Math.min(9,Math.max(1,Math.trunc(Number(saved.count)||1)));
  }
} catch (_) {}
function save(){try{localStorage.setItem(storageKey,JSON.stringify(state));}catch(_){}}
function announce(text){document.getElementById('announcement').textContent = text;}

// Galleries have manual controls and never advance by themselves.
const galleries = new Map();
function showSlide(id, index) {
  const company = DATA.companies.find(c => c.id === id);
  const gallery = document.querySelector(`[data-gallery="${id}"]`);
  const n = (index + company.gallery.length) % company.gallery.length;
  galleries.set(id, n);
  const slide = company.gallery[n], img = gallery.querySelector('.main-photo');
  img.src = `assets/${slide.image}`;
  img.alt = slide.caption;
  img.classList.toggle('document-photo',Boolean(slide.documentImage));
  gallery.querySelector('.slide-caption').textContent = slide.caption;
  gallery.querySelector('.slide-count').textContent = `${n+1} / ${company.gallery.length}`;
  gallery.querySelectorAll('.thumbnail').forEach((b,i) => {b.setAttribute('aria-pressed',String(i===n)); b.classList.toggle('active',i===n);});
}
for (const company of DATA.companies) {
  galleries.set(company.id,0);
  const gallery = document.querySelector(`[data-gallery="${company.id}"]`);
  gallery.querySelectorAll('[data-slide]').forEach(b=>b.addEventListener('click',()=>showSlide(company.id,Number(b.dataset.slide))));
  gallery.querySelectorAll('[data-step]').forEach(b=>b.addEventListener('click',()=>showSlide(company.id,galleries.get(company.id)+Number(b.dataset.step))));
  gallery.querySelector('.zoom-photo').addEventListener('click',()=>openPhoto(company.id));
  let touchStart = null;
  gallery.querySelector('.photo-frame').addEventListener('touchstart',e=>{touchStart=e.changedTouches[0].clientX;},{passive:true});
  gallery.querySelector('.photo-frame').addEventListener('touchend',e=>{if(touchStart!==null && Math.abs(e.changedTouches[0].clientX-touchStart)>45)showSlide(company.id,galleries.get(company.id)+(e.changedTouches[0].clientX<touchStart?1:-1));touchStart=null;},{passive:true});
}

const dialog = document.getElementById('photo-dialog');
let activePhotoCompany = null;
function updatePhoto() {
  const c = DATA.companies.find(c=>c.id===activePhotoCompany), i=galleries.get(c.id), s=c.gallery[i], p=products.get(s.product);
  dialog.querySelector('img').src=`assets/${s.image}`;
  dialog.querySelector('img').alt=s.caption;
  dialog.querySelector('.dialog-title').textContent=c.name;
  dialog.querySelector('.dialog-caption').textContent=s.caption;
  dialog.querySelector('.dialog-counter').textContent=`${i+1} / ${c.gallery.length}`;
  dialog.querySelector('.dialog-source').href=p.url;
}
function openPhoto(id){activePhotoCompany=id;updatePhoto();dialog.showModal();document.body.classList.add('modal-open');}
function closePhoto(){dialog.close();document.body.classList.remove('modal-open');}
dialog.querySelector('[data-close]').addEventListener('click',closePhoto);
dialog.addEventListener('close',()=>document.body.classList.remove('modal-open'));
dialog.addEventListener('click',e=>{if(e.target===dialog)closePhoto();});
for(const b of dialog.querySelectorAll('[data-step]'))b.addEventListener('click',()=>{showSlide(activePhotoCompany,galleries.get(activePhotoCompany)+Number(b.dataset.step));updatePhoto();});
dialog.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();showSlide(activePhotoCompany,galleries.get(activePhotoCompany)+(e.key==='ArrowRight'?1:-1));updatePhoto();}});

function renderBasket(){
  document.getElementById('copy-status').textContent='';
  document.getElementById('copy-fallback').hidden=true;
  const selected=DATA.products.filter(p=>state.quantities[p.id]>0);
  const root=document.getElementById('basket-items');
  root.innerHTML=selected.length?selected.map(p=>`<div class="basket-item"><div class="basket-item-name"><a href="${safe(p.url)}" target="_blank" rel="noopener noreferrer">${safe(p.name)}</a><small>${money(p.price*100)} / шт.</small></div><div class="quantity"><button type="button" data-adjust="${safe(p.id)}" data-delta="-1" aria-label="Убрать одну: ${safe(p.name)}">−</button><input type="number" min="0" max="99" step="1" inputmode="numeric" value="${state.quantities[p.id]}" data-quantity="${safe(p.id)}" aria-label="Количество в одном подарке: ${safe(p.name)}"><button type="button" data-adjust="${safe(p.id)}" data-delta="1" aria-label="Добавить одну: ${safe(p.name)}">+</button></div><strong>${money(p.price*100*state.quantities[p.id])}</strong><button class="remove-item" type="button" data-remove="${safe(p.id)}" aria-label="Удалить: ${safe(p.name)}">×</button></div>`).join(''):'<p class="empty-basket">Добавьте изделия из карточек выше или выберите один из примеров.</p>';
  document.getElementById('gift-count').value=state.count;
  for(const key of ['packaging','branding','delivery'])document.getElementById(key).value=state.extras[key];
  document.querySelectorAll('[data-add]').forEach(b=>{const q=state.quantities[b.dataset.add]||0;b.classList.toggle('added',q>0);b.innerHTML=q?`+ Ещё <span class="in-basket-count">${q}</span>`:'+ В набор';});
  updateTotals();save();
}
function updateTotals(){
  const result=GiftMath.calculate(DATA.products,state.quantities,state.extras,state.count,DATA.budget);
  document.getElementById('items-subtotal').textContent=money(result.subtotal);
  document.getElementById('average-total').textContent=money(result.average);
  document.getElementById('order-total').textContent=money(result.total);
  document.getElementById('order-caption').textContent=`На ${result.gifts} ${result.gifts===1?'подарок':result.gifts<5?'подарка':'подарков'}`;
  const remaining=document.getElementById('remaining');
  remaining.textContent=result.remaining>=0?`До ориентира остаётся ${money(result.remaining)}`:`Выше ориентира на ${money(-result.remaining)}`;
  remaining.classList.toggle('over-budget',result.remaining<0);
  document.getElementById('budget-progress').style.width=`${Math.min(100,result.average/(DATA.budget*100)*100)}%`;
  document.getElementById('budget-progress').classList.toggle('over-budget',result.remaining<0);
  const unknownNames={packaging:'дополнительная упаковка',branding:'брендирование',delivery:'доставка'};
  document.getElementById('unknown-costs').textContent=result.unknown.length?`Не учтены: ${result.unknown.map(k=>unknownNames[k]).join(', ')}. Если расхода не будет, укажите 0.`:'Все введённые расходы учтены. Расчёт предварительный, по указанным ценам.';
  document.getElementById('nav-count').textContent=result.items;
  document.getElementById('clear-basket').disabled=result.items===0 && Object.values(state.extras).every(v=>v==='');
  document.getElementById('copy-basket').disabled=result.items===0;
  document.getElementById('basket-empty-note').hidden=result.items>0;
  save();
}
document.addEventListener('click',e=>{
 const add=e.target.closest('[data-add]');
 if(add){const id=add.dataset.add;state.quantities[id]=Math.min(99,(state.quantities[id]||0)+1);renderBasket();announce(`Добавлено: ${products.get(id).name}`);}
 const adjust=e.target.closest('[data-adjust]');
 if(adjust){const id=adjust.dataset.adjust;state.quantities[id]=Math.min(99,Math.max(0,(state.quantities[id]||0)+Number(adjust.dataset.delta)));renderBasket();}
 const remove=e.target.closest('[data-remove]');if(remove){delete state.quantities[remove.dataset.remove];renderBasket();}
 const preset=e.target.closest('[data-preset]');if(preset){const p=DATA.presets.find(p=>p.id===preset.dataset.preset);state.quantities={...p.items};state.extras={packaging:'',branding:'',delivery:''};renderBasket();announce(`Выбран пример: ${p.name}`);document.getElementById('calculator').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});}
});
document.getElementById('basket-items').addEventListener('change',e=>{if(e.target.matches('[data-quantity]')){state.quantities[e.target.dataset.quantity]=Math.min(99,Math.max(0,Math.trunc(Number(e.target.value)||0)));renderBasket();}});
for(const key of ['packaging','branding','delivery'])document.getElementById(key).addEventListener('input',e=>{state.extras[key]=e.target.value===''?'':Math.max(0,Number(e.target.value)||0);updateTotals();});
document.getElementById('gift-count').addEventListener('change',e=>{state.count=Math.min(9,Math.max(1,Math.trunc(Number(e.target.value)||1)));e.target.value=state.count;updateTotals();});
document.getElementById('clear-basket').addEventListener('click',()=>{state={quantities:{},extras:{packaging:'',branding:'',delivery:''},count:1};renderBasket();announce('Расчёт очищен');});
document.getElementById('copy-basket').addEventListener('click',async()=>{
 const r=GiftMath.calculate(DATA.products,state.quantities,state.extras,state.count,DATA.budget);
 const lines=['Состав одного подарка',...DATA.products.filter(p=>state.quantities[p.id]>0).map(p=>`${p.name} × ${state.quantities[p.id]} — ${money(p.price*100*state.quantities[p.id])}\n${p.url}`),`Изделия: ${money(r.subtotal)} / подарок`];
 if(state.extras.packaging!=='')lines.push(`Дополнительная упаковка: ${money(Number(state.extras.packaging)*100)} / подарок`);
 if(state.extras.branding!=='')lines.push(`Брендирование: ${money(Number(state.extras.branding)*100)} / подарок`);
 if(state.extras.delivery!=='')lines.push(`Доставка: ${money(Number(state.extras.delivery)*100)} / заказ`);
 lines.push(`Предварительно на один подарок: ${money(r.average)}`,`Всего на ${r.gifts}: ${money(r.total)}`,document.getElementById('unknown-costs').textContent,location.href.split('#')[0]);
 try{await navigator.clipboard.writeText(lines.join('\n\n'));document.getElementById('copy-status').textContent='Состав и расчёт скопированы';}catch(_){const t=document.getElementById('copy-fallback');t.hidden=false;t.value=lines.join('\n\n');t.focus();t.select();document.getElementById('copy-status').textContent='Скопируйте выделенный текст';}
});
renderBasket();
