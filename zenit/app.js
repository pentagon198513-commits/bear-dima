'use strict';
const paths={
 planet:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM4 12C-6 22 5 19 13 14S28 3 19 6',
 pin:'M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 prefs:'M3 6h4m4 0h10M3 12h11m4 0h3M3 18h3m4 0h11M11 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0m7 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0m-8 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 map:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3ZM9 2v17m6-14v17',
 camera:'M8 5l1-2h6l1 2h3a3 3 0 0 1 3 3v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a3 3 0 0 1 3-3ZM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 search:'M18 10.5A7.5 7.5 0 1 1 3 10.5a7.5 7.5 0 1 1 15 0Zm-2 5.5 5 5',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',next:'m9 6 6 6-6 6',close:'m6 6 12 12M6 18 18 6',
 aim:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM12 1v5m0 12v5M1 12h5m12 0h5M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
 lines:'M6 7l5 4m3 0 4-6m1 1-1 12m-2 1-5-5M6 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm8 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm7-8a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm-1 16a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z'
};
for(let i of document.querySelectorAll('i[data-i]'))i.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[i.dataset.i]+'"/></svg>';
const modal=$('modal'),content=$('content'),V=$('video');
function panel(t,html,back=null){cancelLocation?.();
 $('return').hidden=!back;$('return').onclick=back;$('bookmark').hidden=true;$('bookmark').onclick=null;
 $('toast').hidden=true;$('title').textContent=t;content.innerHTML=html;if(!modal.open)modal.showModal();modal.scrollTop=0}
$('close').onclick=()=>modal.close();
modal.onclick=e=>{if(e.target===modal){let r=modal.getBoundingClientRect();if(e.clientY<r.top||e.clientX<r.left||e.clientY>r.bottom||e.clientX>r.right)modal.close()}};
let timer;
function toast(text,ms=3600){clearTimeout(timer);$('toast').hidden=false;$('toast').textContent=text;timer=setTimeout(()=>$('toast').hidden=true,ms)}
const subtitle=o=>o.kind+(groupName[o.code]?' · '+groupName[o.code]:'');
const orb=o=>'orb '+(o.key&&o!==sun?'planet '+o.key:'');
let previousPanel='';
function display(){
 const o=S.target||(S.live?S.near:null),ready=!S.live||S.mode==='ready';
 const panelKey=[S.mode,S.live,S.chosen,S.explored,S.lines,o?.id||o?.key,S.target!==null,Math.round(o?.az),Math.round(o?.alt),o?.alt<0,S.alt<-5,S.accuracy>25,S.manual,S.centered,S.turn,Math.round(S.angle*10)].join('|');
 if(panelKey===previousPanel)return;previousPanel=panelKey;
 $('card').hidden=!o||!ready;$('objectBox').hidden=!o||!ready;
 $('findSky').hidden=!o||!ready||o===sun||(!S.live&&o.alt<0)||S.live&&!S.target;
 $('findSky').textContent=S.live?'Снять цель':('Найти в небе · '+(o?.name||''));
 if(o&&ready){
  $('name').textContent=o.name;$('type').textContent=subtitle(o);$('objectIcon').className=orb(o);$('objectIcon').style.setProperty('--tone',o.color);
  $('height').textContent=(o.alt<0?'Ниже ':'Высота ')+degrees(Math.abs(o.alt));$('azimuth').textContent=bearing(o.az);
 }
 let hint='';
 if(S.live){
  if(S.mode==='motion')hint='Камера включена. Разрешите доступ к движению для подписей.';
  else if(S.mode==='request')hint='Подтвердите доступ к движению телефона';
  else if(S.mode==='blocked')hint='Нет доступа к движению. Карта работает без датчиков.';
  else if(S.mode==='waiting')hint='Жду данные датчиков…';
  else if(S.mode==='flat')hint='Положите телефон экраном вверх и подождите, пока появится прицел.';
  else if(S.mode==='relative')hint='Компас недоступен. Выберите Луну или знакомую звезду для настройки.';
  else if(S.mode==='stale')hint='Телефон не передаёт направление. Вернитесь на карту и снова включите камеру.';
  else if(S.alt<-5)hint='Поднимите телефон и направьте заднюю камеру на небо';
  else if(o&&!S.target)hint='В прицеле · '+o.name;
  else if(o)hint=o.alt<0?'Сейчас под горизонтом':S.centered?'В центре · '+o.name:'Поверните телефон '+S.turn+' · '+Math.max(.1,Math.round(S.angle*10)/10).toString().replace('.',',')+'°';
  else hint='Наведите прицел на светящуюся точку';
  if(S.mode==='ready'&&S.alt>=-5&&S.accuracy>25&&!S.manual)hint='Компас неточен. Отойдите от металла и настройте его по знакомой звезде.';
 }else if(o&&o.alt<0)hint='Сейчас под горизонтом';
 else if(!S.explored)hint='Коснитесь точки или названия созвездия. Для увеличения разведите два пальца.';
 else if(!o)hint='Коснитесь точки, чтобы узнать об объекте';
 $('guidance').hidden=!hint;$('guidance').textContent=hint;
 $('lines').setAttribute('aria-pressed',S.lines);
 $('center').hidden=!ready||(!o&&!S.live);
 $('motion').hidden=!S.live||!['motion','blocked','stale'].includes(S.mode);
 $('fixCompass').hidden=!S.live||!['flat','relative'].includes(S.mode);
}
$('findSky').onclick=()=>{
 if(!S.live){if(S.target){S.chosen=true;setup(true)}return}
 S.target=null;S.chosen=false;S.lock=false;S.near=null;invalidate()
};
function help(){
 panel('Как пользоваться','<ol id="helpSteps"><li><b>Где вы?</b> Нажмите на значок метки вверху, затем «Определить моё место». Дождитесь координат или выберите город вручную. Нажмите «К карте».</li><li><b>Что над вами?</b> Нажмите «Камера», выберите «Осмотреть небо». Запустите камеру. Нажмите «Включить наведение» и разрешите движение.</li><li><b>Наведите прицел.</b> Подержите телефон экраном вверх, затем поднимите к небу. Наведите центр экрана на яркую точку. Внизу появится название ближайшего объекта.</li><li><b>Как найти Тау Кита?</b> Нажмите «Поиск», выберите звезду и нажмите «Найти в небе». Поверните телефон по стрелке. Если объект под горизонтом, увидеть его сейчас нельзя.</li><li><b>Открыть справочник.</b> Коснитесь точки на карте. Нажмите «Наблюдение» для прогноза или «Данные» для чисел. Нажмите ☆, чтобы вернуться к объекту через «Поиск → Избранное».</li><li><b>Масштаб.</b> Разведите или сведите два пальца на небе. Справа есть «+» и «−». Нажмите число между ними, чтобы вернуть 1×.</li><li><b>Если подписи смещены.</b> В камере нажмите прицел справа. Выберите знакомую звезду или Луну, наведите на неё центр экрана и нажмите «Совместить».</li></ol><p class="note">Зенит показывает расчётные положения. Облака, здания и засветку он не видит. Не направляйте камеру на Солнце.</p><button class="primary" id="understood">Понятно</button>');
 $('understood').onclick=()=>modal.close()
}
$('help').onclick=help;
function choose(o){
 if(!o)return;if(S.live&&o===sun){toast('Не направляйте камеру на Солнце. Смотрите его положение на карте.');return}
 if(modal.open)modal.close();S.target=o;S.explored=true;S.chosen=true;S.lock=true;
 if(!S.live){S.az=o.az;S.alt=o.alt}
 invalidate()
}
function row(k,v){return '<div class="row"><span>'+k+'</span><b>'+v+'</b></div>'}
$('card').onclick=()=>{if(!S.target&&S.live&&S.near)choose(S.near);details()};
function norm(t){return String(t).toLowerCase().replace(/ё/g,'е').replace(/[^a-zа-я0-9α-ω]+/gi,'')}
function search(calibrate=false,restore=null){
 refresh();
 panel(calibrate?'Выберите ориентир':'Поиск по небу',(calibrate?'<p>Выберите Луну или звезду, которую вы уверенно видите. Сейчас показаны только объекты над горизонтом.</p>':'')+'<input id="query" type="search" autocomplete="off" placeholder="Имя, созвездие, HIP или HD…" aria-label="Найти объект"><div class="tabs"><button class="on">Все</button><button>Планеты</button><button>Звёзды</button>'+(calibrate?'':'<button>Избранное</button>')+'</div><div id="results"></div>');
 let tab=restore?.tab||0;
 $('query').value=restore?.q||'';
 function fill(){
  const q=norm($('query').value),parent=$('results');
  let list=tab===3?favorites.map(id=>lookup.get(id)).filter(Boolean):tab===1?planets.filter(o=>o.kind==='Планета'):tab===2?allStars:[...planets,...allStars];
  if(restore?.code)list=list.filter(o=>o.code===restore.code);
  else if(q){
   const exact=[],prefix=[],rest=[];
   for(const o of list){
    if(!searchKey(o).includes(q))continue;
    const name=norm(o.name);
    if(name===q||'hip'+o.id===q||'hd'+starInfo[o.id]?.[2]===q)exact.push(o);
    else if(name.startsWith(q))prefix.push(o);
    else rest.push(o)
   }
   list=exact.concat(prefix,rest);
  }else if(tab!==1&&tab!==3){
   const named=list.filter(o=>o.key||o.ru).sort((a,b)=>a===tau?-1:b===tau?1:Number(b.alt>=0)-Number(a.alt>=0));
   list=named.concat(allStars.filter(o=>!o.ru))
  }
  if(!calibrate&&q&&tab===0){
   const groups=areas.filter((a,i)=>areas.findIndex(v=>v.code===a.code)===i&&(norm(a.name).includes(q)||norm(a.code)===q));
   if(groups.length<=5)list=[...groups,...list]
  }
  if(calibrate){
    list=list.filter(o=>o.alt>=0&&o!==sun);
    if(!q)list.sort((a,b)=>a.m-b.m)
  }
  parent.replaceChildren();let page=0;
  if(!list.length&&tab===3)parent.textContent=q?'Совпадений в избранном нет.':'Нажмите звёздочку вверху карточки, чтобы сохранить объект здесь.';
  function more(n=45){
   const count=page+n;
   for(let o of list.slice(page,count)){
    let btn=document.createElement('button');btn.className='result';
    const area=!o.id&&!o.key;
    btn.innerHTML=area?'<span class="groupIcon">✧</span><span class="what"><strong>'+o.name+'</strong><small>Созвездие · открыть звёзды</small></span>›':choiceMarkup(o);
    btn.onclick=()=>{
     if(calibrate){alignWith(o);return}
     const prev={tab,q:$('query').value,scroll:parent.scrollTop,page};
     const back=()=>search(false,prev);
     if(area){constellationPanel(o.code,back);return}
     if(!S.live)choose(o);
     details(o,back)
    };parent.append(btn)
   }
   page=count;
   if(page<list.length){const next=document.createElement('button');next.className='secondary';next.textContent='Показать ещё';next.onclick=()=>{next.remove();more()};parent.append(next)}
  }
  more(restore?.page||45);parent.scrollTop=restore?.scroll||0;restore=null
 }
 const tabs=[...document.querySelectorAll('.tabs button')];tabs.forEach((b,i)=>b.onclick=()=>{tab=i;tabs.forEach(x=>x.classList.toggle('on',x===b));fill()});
 tabs.forEach((b,i)=>b.classList.toggle('on',i===tab));
 $('query').oninput=fill;fill()
}
$('search').onclick=()=>search();
let cancelLocation=null,placeIndex=null;
const validPoint=(lat,lon)=>Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180;
const placeText=(l=S.loc)=>l.lat.toFixed(4)+'°, '+l.lon.toFixed(4)+'°';
const stamp=t=>new Date(t).toLocaleString('ru-RU',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'});
const locationNote=(l=S.loc)=>l.source==='device'?'Позиция телефона · '+stamp(l.at)+(l.accuracy?' · ±'+(l.accuracy>999?(l.accuracy/1000).toFixed(1).replace('.',',')+' км':Math.ceil(l.accuracy)+' м'):''):l.source==='city'?'Выбран центр населённого пункта':l.source==='manual'?'Координаты заданы вручную':l.source==='demo'?'Пример карты. Определите место или выберите город.':'Сохранённое место. Обновите при необходимости.';
function setLocation(loc){
 if(!validPoint(loc.lat,loc.lon))throw Error('Координаты вне диапазона');
 if(cancelLocation)cancelLocation();
 const before=S.loc;
 S.loc=loc;
 try{refresh()}catch(e){S.loc=before;refresh();throw e}
 const stored=loc.source==='device'?{...loc,lat:+loc.lat.toFixed(3),lon:+loc.lon.toFixed(3)}:loc;
 save('loc',stored);
 if(S.live){yaw=null;S.flatDone=S.manual=S.relative=false;if(!['motion','blocked','request'].includes(S.mode))S.mode='waiting';S.fix=S.tilt=0;S.start=performance.now();lastEvent=0}
 invalidate()
}
function placeData(){
 if(!placeIndex)placeIndex=fetch('places.json?v=4').then(r=>{if(!r.ok)throw Error();return r.json()}).catch(e=>{placeIndex=null;throw e});
 return placeIndex
}
function nearCity(list,lat,lon){
 let best=Infinity,city=null;
 for(const p of list){
  if(Math.abs(p[2]-lat)>.6)continue;
  const km=111.2*hypot(p[2]-lat,delta(p[3]-lon)*cos(lat*deg));
  if(km<best){best=km;city=p}
 }
 return best<45?{name:city[0],distance:Math.round(best)}:null
}
function locationConfirmed(spot=S.loc){
 const line=$('nearCity');if(!line||spot.source!=='device')return;
 placeData().then(list=>{
  if(!line.isConnected||spot!==S.loc)return;
  const near=nearCity(list,spot.lat,spot.lon);
  if(near)line.textContent='Ближайший ориентир · '+near.name+(near.distance?' · около '+near.distance+' км':'')
 }).catch(()=>{})
}
// Only one bounded location request. A stale callback must not change a newer selection.
function acquireLocation(onPoint,onError,progress,env=navigator){
 let finished=false,timer,watchId,geo,attempt=0;
 function clear(){clearTimeout(timer);if(watchId!=null)try{geo.clearWatch(watchId)}catch{}watchId=null}
 function stop(){finished=true;clear()}
 function fail(code){if(finished)return;stop();onError(code)}
 function found(pos){
  if(finished)return;
  const {latitude:lat,longitude:lon,accuracy}=pos?.coords||{};
  if(!validPoint(lat,lon))return fail('invalid');
  stop();onPoint({lat,lon,label:'Моё место',source:'device',accuracy:Number.isFinite(accuracy)?accuracy:null,at:pos.timestamp||Date.now()})
 }
 function retry(e,num){
  if(finished||num!==attempt)return;
  if(e?.code===1||e?.name==='SecurityError'||e?.name==='NotAllowedError')return fail('denied');
  if(num===1){progress('Уточняю координаты…');request(2)}
  else fail(e?.code===3?'timeout':'unavailable')
 }
 function request(num){
  clear();attempt=num;
  const opts={enableHighAccuracy:num===2,timeout:num===1?6500:9000,maximumAge:0};
  timer=setTimeout(()=>retry({code:3},num),num===1?12500:10500);
  try{
   if(num===2&&typeof geo.watchPosition==='function'){
    const id=geo.watchPosition(found,e=>retry(e,num),opts);
    if(finished)geo.clearWatch(id);else watchId=id
   }else geo.getCurrentPosition(found,e=>retry(e,num),opts)
  }catch(e){retry(e,num)}
 }
 try{
  if(window.isSecureContext===false)fail('secure');
  else if(policyOff('geolocation'))fail('policy');
  else if(!(geo=env.geolocation)?.getCurrentPosition)fail('missing');
  else request(1)
 }catch(e){fail('denied')}
 return stop
}
const geoMessages={
 denied:'Доступ к геопозиции закрыт. На iPhone проверьте «Настройки» → «Конфиденциальность и безопасность» → «Службы геолокации». Разрешите геопозицию для Safari и для этого сайта.',
 policy:'Это окно блокирует определение места. Скопируйте ссылку и вставьте её в адресную строку Safari.',
 missing:'В этом окне недоступна геопозиция. Вставьте ссылку в адресную строку Safari.',
 secure:'Для геопозиции откройте защищённую ссылку в Safari.',
 timeout:'Телефон не прислал координаты вовремя. Повторите у окна или выберите город.',
 unavailable:'Телефон не смог определить место. Проверьте службы геолокации или выберите город.',
 invalid:'Не удалось прочитать координаты телефона. Повторите запрос или выберите город.',
 map:'Координаты получены, но не удалось пересчитать карту. Выберите ближайший город.'
};
function gps(button,callback){
 if(cancelLocation)cancelLocation();
 const go=$('go'),alt=$('noVideo'),note=$('gpsNote');
 let ended=false;
 function active(){return button.isConnected&&modal.open&&!ended}
 function state(busy){
  if(go)go.disabled=busy;if(alt)alt.disabled=busy;
  button.textContent=busy?'Определяю… Нажмите для отмены':'Определить моё место';
  button.setAttribute('aria-busy',String(busy))
 }
 state(true);note.dataset.state='pending';note.textContent='Жду координаты телефона. При запросе выберите «Разрешить».';
 const old=button.onclick;
 function reset(){ended=true;cancelLocation=null;state(false);button.onclick=old}
 function problem(code){
  if(!button.isConnected||!modal.open)return;
  reset();note.dataset.state='error';note.textContent=geoMessages[code]+' Текущее место не изменилось.';
  button.textContent='Повторить определение';
  if($('geoCopy'))$('geoCopy').hidden=false;
 }
 const stop=acquireLocation(loc=>{
  if(!active())return;
  reset();
  try{setLocation(loc)}catch{return problem('map')}
  callback(loc)
 },problem,msg=>{if(active())note.textContent=msg});
 if(ended)return;
 cancelLocation=()=>{stop();reset()};
 button.onclick=()=>{cancelLocation?.();note.dataset.state='';note.textContent='Запрос отменён. Выберите место вручную или повторите.'}
}
modal.addEventListener('close',()=>{if(!modal.open)cancelLocation?.()});
function placeBlock(){
 return '<div class="geoSummary"><div><strong>'+S.loc.label+'</strong><span>'+placeText()+'</span></div><small>'+locationNote()+'</small><small id="nearCity"></small></div>'
}
function locationPanel(back=null,updated=false,returnLabel="Вернуться к камере"){
 if(typeof back!=='function')back=null;
 panel('Место наблюдения',placeBlock()+
 '<p class="note" role="status" id="gpsNote" data-state="'+(updated?'ok':'')+'">'+(updated?'✓ Место обновлено. Карта пересчитана.':'Координаты обрабатываются на этом устройстве.')+'</p>'+
 '<button class="'+(updated?'secondary':'primary')+'" id="gps">Определить моё место</button>'+
 '<div id="geoCopy" hidden>'+copyButtons()+'</div>'+
 '<button id="placeDone" class="'+(updated?'primary':'secondary')+'">'+(back?returnLabel:'К карте')+'</button>'+
 '<label class="placeLabel" for="placeQuery">Или выберите город</label><input id="placeQuery" type="search" placeholder="Название города" autocomplete="off"><div id="placeResults"></div>'+
 '<details><summary>Ввести координаты вручную</summary><form id="coordinates"><label>Широта<input required id="lat" placeholder="55.4422" inputmode="text"></label><label>Долгота<input required id="lon" placeholder="37.7537" inputmode="text"></label><p class="note" id="manualNote">Для южной широты и западной долготы поставьте минус.</p><button class="secondary">Применить координаты</button></form></details>'+
 '<small class="credit">Города · <a target="_blank" rel="noopener" href="https://www.geonames.org/">GeoNames</a> · <a target="_blank" rel="noopener" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · выборка, русские названия и округлённые координаты.</small>');
 locationConfirmed();connectCopy();
 const applied=()=>{if(back)back(true);else locationPanel(null,true)};
 $('gps').onclick=()=>gps($('gps'),applied);
 $('placeDone').onclick=()=>{cancelLocation?.();if(back)back(false);else modal.close()};
 const query=$('placeQuery'),results=$('placeResults');
 function show(list){
  if(!results.isConnected)return;
  const q=norm(query.value);results.replaceChildren();
  if(!q){
   const quick=document.createElement('div');quick.className='quickCities';
   for(const name of ['Домодедово','Москва','Подольск']){
    const found=list.find(v=>v[0]===name&&v[1]==='RU');if(found)quick.append(placeButton(found,true))
   }
   results.append(quick);return
  }
  let exact=[],first=[],other=[];
  for(const v of list){
   let a=norm(v[0]),b=norm(v[4]);
   if(a===q||b===q)exact.push(v);else if(a.startsWith(q)||b.startsWith(q))first.push(v);else if(a.includes(q)||b.includes(q))other.push(v)
  }
  for(const v of [...exact,...first,...other].slice(0,12))results.append(placeButton(v,false));
  if(!results.childElementCount)results.textContent='Нет совпадений. Попробуйте ближайший город или введите координаты.'
 }
 function placeButton([name,country,lat,lon],small){
  const btn=document.createElement('button');btn.className=small?'cityChip':'cityChoice';btn.type='button';
  btn.textContent=small?name:name+' · '+country+'  '+lat.toFixed(2)+'°, '+lon.toFixed(2)+'°';
  btn.onclick=()=>{setLocation({lat,lon,label:name,source:'city'});applied()};
  return btn
 }
 const findPlaces=()=>placeData().then(show).catch(()=>{results.textContent='Справочник недоступен. Введите координаты вручную.'});
 query.oninput=findPlaces;findPlaces();
 $('coordinates').onsubmit=e=>{
  e.preventDefault();const [lat,lon]=['lat','lon'].map(k=>Number($(k).value.trim().replace(',','.').replace('−','-')||'NaN'));
  if(!validPoint(lat,lon)){$('manualNote').textContent='Широта от −90 до 90, долгота от −180 до 180.';return}
  setLocation({lat,lon,label:'Координаты',source:'manual'});applied()
 }
}
$('place').onclick=()=>locationPanel();

function toggle(k){S[k]=!S[k];save(k,S[k]);invalidate()}
$('lines').onclick=()=>toggle('lines');
function preferences(){
 panel('Настройки','<label class="row">Линии созвездий<input type="checkbox" id="showLines" '+(S.lines?'checked':'')+'></label><label class="row">Подписи на небе<input type="checkbox" id="showNames" '+(S.labels?'checked':'')+'></label><button class="row" id="setLocation">Место наблюдения <output>'+S.loc.label+'</output></button>'+
 '<label class="pair" for="fov">Угол обзора камеры <output id="fovText">'+degrees(S.fov)+'</output></label><input id="fov" type="range" min="38" max="112" value="'+S.fov+'"><p class="note">Угол по длинной стороне кадра. Если центр совпадает, а по краям метки расходятся, подстройте этот ползунок.</p>'+
 (S.live?'<button class="primary" id="adjust">Калибровка по объекту</button><button class="secondary" id="reset">Сбросить поправки</button>':'')+
 '<details><summary>Как пользоваться</summary><p>Ведите пальцем по небу, чтобы повернуть карту. Сведите или разведите два пальца для изменения масштаба. Коснитесь точки для подробностей. Вкладка «Наблюдение» покажет график на сутки. Звёздочка сохраняет объект в разделе «Поиск → Избранное».</p><p>В режиме камеры держите телефон вертикально. Выберите объект в поиске и поверните телефон в направлении зелёной стрелки. Нажмите «Карта», чтобы остановить камеру.</p><p>Подписи вычисляются по месту, времени и датчикам телефона. Камера не анализирует звёзды на снимке. Изображение остаётся на телефоне. Не направляйте камеру на Солнце.</p></details>'+
 '<details><summary>Данные и расчёты</summary><p>На карте '+allStars.length.toLocaleString('ru-RU')+' звёзд до 7,5-й звёздной величины и 88 созвездий. Слабые звёзды доступны для выбора на карте, часть из них без оптики не видна. Пейзаж условный. Время на часах соответствует часовому поясу устройства.</p><p>Каталоги Hipparcos и <a href="https://github.com/astronexus/HYG-Database/tree/main/hyg" rel="noopener" target="_blank">HYG 4.1</a> (Дэвид Нэш, выборка и пересчёт, <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>), <a href="catalog-license.txt" target="_blank">D3-Celestial</a>, <a href="astro.js" target="_blank">Astronomy Engine</a>, <a href="magnetic-license.txt" target="_blank">Geomagnetism</a>. Точность компаса зависит от устройства и окружения.</p></details>');
 $('setLocation').onclick=locationPanel;$('showNames').onchange=()=>toggle('labels');$('showLines').onchange=()=>toggle('lines');
 $('fov').oninput=e=>{S.fov=+e.target.value;save('fov',S.fov);$('fovText').textContent=degrees(S.fov);invalidate()};
 if(S.live){$('adjust').onclick=startAlign;$('reset').onclick=()=>{S.fix=S.tilt=0;yaw=null;S.relative=S.manual=S.flatDone=false;if(!['motion','blocked'].includes(S.mode))S.mode='waiting';S.start=performance.now();S.fov=68;save('fov',68);modal.close();toast('Держите телефон горизонтально экраном вверх')}}
}
$('prefs').onclick=preferences;
function currentZoom(){return S.live?S.cameraZoom:S.zoom}
function syncZoom(){
 const z=currentZoom(),label=Number(z.toFixed(2)).toString().replace('.',',')+'×';
 $('scale').textContent=label;
 $('scale').setAttribute('aria-label','Масштаб '+label+'. Вернуть 1×');
 $('plus').disabled=z>=(S.live?5:10);
 $('minus').disabled=z<=(S.live?1:.5);
 V.style.transform=S.live?'scale('+z+')':'none';
}
function setZoom(value){
 if(!Number.isFinite(value))return;
 if(S.live)S.cameraZoom=clamp(value,1,5);
 else S.zoom=clamp(value,.5,10);
 S.explored=true;
 syncZoom();invalidate()
}
function stepZoom(sign){
 const z=currentZoom(),steps=S.live?[1,1.5,2,3,4,5]:[.5,.75,1,1.5,2,3,4,5,7,10];
 const target=sign>0?steps.find(v=>v>z+.001):steps.reverse().find(v=>v<z-.001);
 setZoom(target??(sign>0?(S.live?5:10):(S.live?1:.5)))
}
$('plus').onclick=()=>stepZoom(1);$('minus').onclick=()=>stepZoom(-1);
$('scale').onclick=()=>setZoom(1);
$('center').onclick=()=>{if(S.live)startAlign();else if(S.target)choose(S.target)};
const fingers=new Map();
let gesture=null;
function resetFingers(){fingers.clear();gesture=null}
function measure(){
 let [[x,y],other]=[...fingers.values()];
 if(!other)return {x,y,d:0};
 return {x:(x+other[0])/2,y:(y+other[1])/2,d:hypot(x-other[0],y-other[1])}
}
function beginGesture(afterPinch=false){
 if(!fingers.size){gesture=null;return}
 perspective();
 gesture={...measure(),a:S.az,b:S.alt,f,zoom:currentZoom(),moved:afterPinch||fingers.size>1,count:fingers.size}
}
// Keep the portion of the map between the fingers in view when changing scale.
function moveGesture(){
 const g=gesture;if(!g||!fingers.size)return;
 const {x,y,d}=measure(),pair=g.count>1;
 if(pair&&g.d<3){beginGesture(true);return}
 if(pair)setZoom(g.zoom*d/g.d);
 if(hypot(x-g.x,y-g.y)>5)g.moved=true;
 if(S.live||!g.moved)return;
 let ratio=currentZoom()/g.zoom;
 let dx=((x-cx)/ratio-(g.x-cx))/g.f/deg;
 let dy=((y-cy)/ratio-(g.y-cy))/g.f/deg;
 if(pair&&S.lock&&S.target){dx=(x-g.x)/g.f/deg;dy=(y-g.y)/g.f/deg;if(hypot(x-g.x,y-g.y)<28)return}
 if(hypot(dx,dy)<.005)return;
 S.explored=true;S.lock=false;
 if(!pair)S.target=null;
 S.az=wrap(g.a-dx/Math.max(.25,cos(g.b*deg)));S.alt=clamp(g.b+dy,g.b<0?-90:0,90);invalidate()
}
function endGesture(x,y,cancel=false){
 const tap=!cancel&&gesture&&!gesture.moved&&!fingers.size&&hypot(x-gesture.x,y-gesture.y)<9;
 beginGesture(true);if(tap)pick(x,y)
}
function handleTouches(e){
 if(e.cancelable)e.preventDefault();
 if(e.type==='touchcancel'){resetFingers();return}
 const {left,top}=sky.getBoundingClientRect();
 fingers.clear();
 for(const t of Array.from(e.targetTouches))fingers.set(t.identifier,[t.clientX-left,t.clientY-top]);
 if(e.type==='touchstart'){beginGesture();return}
 if(e.type==='touchend'){
  const t=e.changedTouches[0];endGesture(t.clientX-left,t.clientY-top);return
 }
 if(gesture?.count!==fingers.size)beginGesture(true);
 moveGesture()
}
const useTouch='ontouchstart' in window||typeof window.TouchEvent==='function';
if(useTouch)for(const name of ['touchstart','touchmove','touchend','touchcancel'])sky.addEventListener(name,handleTouches,{passive:false});
for(const event of ['gesturestart','gesturechange','gestureend'])sky.addEventListener(event,e=>e.preventDefault(),{passive:false});
sky.onpointerdown=e=>{
 if(useTouch&&e.pointerType==='touch')return;
 if(e.pointerType==='mouse'&&e.button!==0)return;
 try{sky.setPointerCapture(e.pointerId)}catch{}
 fingers.set(e.pointerId,[e.clientX,e.clientY]);beginGesture()
};
sky.onpointermove=e=>{
 if((useTouch&&e.pointerType==='touch')||!fingers.has(e.pointerId))return;
 fingers.set(e.pointerId,[e.clientX,e.clientY]);moveGesture()
};
sky.onpointerup=e=>{
 if((useTouch&&e.pointerType==='touch')||!fingers.delete(e.pointerId))return;
 endGesture(e.clientX,e.clientY)
};
sky.onpointercancel=sky.onlostpointercapture=e=>{
 if(useTouch&&e.pointerType==='touch')return;
 if(fingers.delete(e.pointerId))beginGesture(true)
};
window.addEventListener('blur',resetFingers);
window.addEventListener('resize',resetFingers);
sky.onwheel=e=>{e.preventDefault();setZoom(currentZoom()*Math.exp(-e.deltaY*.0017))};
function pick(x,y){
 if($('alignBox')||(S.live&&S.mode!=='ready'))return;
 S.explored=true;
 const tapped=hits.find(v=>x>=v.l&&x<=v.l+v.len&&Math.abs(v.b-y)<12)?.o;
 const options=[];
 function scan(items){
  for(const v of items)if(v.visible){
   const d=hypot(v.sx-x,v.sy-y);
   if(d<=(v.dim?10:22))options.push({o:v,d,score:d<=3?d:d+(v.dim?7:Math.max(0,v.m-1)*.65)})
  }
 }
 scan(objects);if(!S.live)scan(dust);
 options.sort((a,b)=>a.score-b.score);
 const hit=options[0],o=hit?.d<=3?hit.o:tapped||hit?.o;
 if(o?.v&&!o.id){constellationPanel(o.code);return}
 if(o){
  if(!(S.live&&o===sun))choose(o);
  details(o,null,0,options.filter(v=>v.o!==o&&v.d<14).map(v=>v.o).slice(0,4))
 }else{S.target=null;S.lock=false;invalidate()}
};

let stream=null,yaw=null,startId=0,lastEvent=0,absoluteSeen=false,lastPaint=0,flatSince=0;
function attitude(alpha,beta,gamma,screenAngle=0){
 const a=alpha*deg,b=beta*deg,g=gamma*deg;
 const x=-cos(a)*sin(g)-sin(a)*sin(b)*cos(g),y=-sin(a)*sin(g)+cos(a)*sin(b)*cos(g),z=-cos(b)*cos(g);
 return {az:wrap(atan2(x,y)/deg),alt:asin(clamp(z,-1,1))/deg,roll:delta(atan2(cos(b)*sin(g),sin(b))/deg+screenAngle)}
}
function onOrientation(e){
 if(!S.live||['motion','request','blocked'].includes(S.mode)||![e.alpha,e.beta,e.gamma].every(Number.isFinite))return;
 if(e.type==='deviceorientationabsolute')absoluteSeen=true;
 else if(absoluteSeen)return;
 const t=performance.now(),first=!lastEvent||t-lastEvent>2200;lastEvent=t;
 let a=e.alpha,b=e.beta,g=e.gamma,head=e.webkitCompassHeading;
 S.accuracy=e.webkitCompassAccuracy||0;
 if(S.relative){S.mode=S.manual?'ready':'relative'}else if((Number.isFinite(head)&&head>=0)||yaw!==null){
  if(!S.manual&&Number.isFinite(head)&&head>=0&&Math.abs(b)<17&&Math.abs(g)<17){
   let offset=wrap(head+a+S.mag);
   if(yaw===null)yaw=offset;else yaw=wrap(yaw+delta(offset-yaw)*.16);
   flatSince=flatSince||t;
   S.flatDone=true
  }else flatSince=0;
  if(yaw===null||!S.flatDone){S.mode='flat';invalidate();return}
  a-=yaw;S.mode='ready'
 }else if(e.absolute||absoluteSeen){a-=S.mag;S.mode='ready'}
 else if('webkitCompassHeading' in e&&!S.manual){S.mode='flat';invalidate();return}
 else S.mode=S.manual?'ready':'relative';
 if(t-lastPaint<24&&!first&&S.mode==='ready'&&S.lastMode==='ready')return; S.lastMode=S.mode;
 lastPaint=t;
 let view=attitude(a,b,g,screen.orientation?.angle??(Number(window.orientation)||0));
 const k=first||Math.abs(delta(view.az+S.fix-S.az))>40?1:.48;
 S.az=wrap(S.az+delta(view.az+S.fix-S.az)*k);S.alt=clamp(S.alt+(view.alt+S.tilt-S.alt)*k,-90,90);S.roll=delta(S.roll+delta(view.roll-S.roll)*k);
 invalidate()
}
function liveUI(){
 document.body.classList.toggle('live',S.live);document.body.classList.toggle('compassOnly',S.live&&!S.video);$('map').setAttribute('aria-pressed',!S.live);$('camera').setAttribute('aria-pressed',S.live);
 $('camera').querySelector('span').textContent=S.live?'Стоп':'Камера';resetFingers();syncZoom();
 $('center').title=S.live?'Настроить по объекту':'Вернуться к объекту';$('center').setAttribute('aria-label',$('center').title)
}
function stopCamera(){
 $('alignBox')?.remove();startId++;sensorRequest++;S.video=false;S.live=false;S.mode='map';S.near=null;S.roll=0;S.manual=false;S.relative=false;S.fix=S.tilt=0;
 window.removeEventListener('deviceorientation',onOrientation);window.removeEventListener('deviceorientationabsolute',onOrientation);
 stream?.getTracks().forEach(t=>t.stop());stream=null;V.srcObject=null;V.style.visibility='';liveUI();
 if(S.target){S.az=S.target.az;S.alt=S.target.alt;S.lock=true}else S.alt=clamp(S.alt,0,85);invalidate()
}
const siteAddress='https://pentagon198513-commits.github.io/bear-dima/zenit/';
let sensorRequest=0;
function policyOff(key){
 try{
  const policy=document.permissionsPolicy||document.featurePolicy;
  return !!(policy?.features?.().includes(key)&&!policy.allowsFeature(key))
 }catch{return false}
}
function connectCopy(){
 const button=$('copySite');if(!button)return;
 button.onclick=async()=>{
  try{await navigator.clipboard.writeText(siteAddress);button.textContent='Скопировано. Вставьте в Safari'}
  catch{const box=$('copyBox');box.hidden=false;box.focus();box.select();box.setSelectionRange(0,box.value.length);button.textContent='Скопируйте выделенную ссылку'}
 }
}
function copyButtons(){
 return '<button class="secondary" id="copySite">Скопировать ссылку для Safari</button><input id="copyBox" hidden readonly aria-label="Адрес приложения" value="'+siteAddress+'">'
}
function cameraError(title,text){
 stopCamera();panel(title,'<p>'+text+'</p><p>Если открыли из ChatGPT, скопируйте ссылку. Откройте Safari, вставьте адрес и откройте сайт. Разрешите сайту доступ к камере.</p>'+copyButtons()+'<button class="primary" id="retry">Повторить запуск</button><button class="secondary" id="noVideo">Наведение без камеры</button><button class="secondary" id="stay">Остаться на карте</button>');
 connectCopy();
 $('retry').onclick=()=>setup();$('stay').onclick=()=>modal.close();
 $('noVideo').onclick=()=>beginCompassView(S.chosen?S.target:null)
}
function beginView(target,withVideo){
 modal.close();yaw=null;absoluteSeen=false;flatSince=0;S.flatDone=false;lastEvent=0;lastPaint=0;
 S.live=true;S.video=withVideo;S.relative=false;S.manual=false;S.explored=true;
 S.mode='motion';S.lock=false;S.cameraZoom=1;S.lastMode='motion';
 S.near=null; S.target=target&&target!==sun&&target.alt>=0?target:null;S.chosen=!!S.target;
 liveUI();invalidate()
}
function beginCompassView(target){
 if(S.live)stopCamera();
 beginView(target,false);enableMotion()
}
function motionHelp(reason){
 S.mode='blocked';invalidate();
 panel('Как включить наведение','<p>'+reason+'</p><p>'+(S.video?'Камера включена. ':'')+'Без датчиков нельзя определить, куда направлен телефон. Подписи временно скрыты.</p><p>1. Скопируйте адрес кнопкой ниже.<br>2. Вставьте его в адресную строку Safari и откройте сайт.<br>3. Нажмите «Включить наведение» и разрешите доступ к движению и ориентации.</p>'+copyButtons()+'<button class="primary" id="retryMotion">Включить наведение</button><button class="secondary" id="toMap">Открыть карту вручную</button>');
 connectCopy();$('retryMotion').onclick=()=>{modal.close();enableMotion()};$('toMap').onclick=()=>{modal.close();stopCamera()}
}
async function enableMotion(){
 if(!S.live)return;
 const token=++sensorRequest,api=window.DeviceOrientationEvent;
 S.mode='request';S.start=performance.now();lastEvent=0;invalidate();
 if(!api||policyOff('accelerometer')||policyOff('gyroscope'))return motionHelp('В этом окне недоступны датчики движения.');
 try{
  if(typeof api.requestPermission==='function'){
   const access=await api.requestPermission();
   if(token!==sensorRequest||!S.live)return;
   if(access!=='granted')return motionHelp('Браузер не разрешил доступ к движению.')
  }
  S.mode='waiting';S.start=performance.now();lastEvent=0;absoluteSeen=false;
  window.addEventListener('deviceorientationabsolute',onOrientation);
  window.addEventListener('deviceorientation',onOrientation);invalidate()
 }catch(e){if(token===sensorRequest&&S.live)motionHelp('В этом окне запрос движения не прошёл.')}
}
$('motion').onclick=()=>enableMotion();
function cameraReason(e){
 const name=e?.name||'';
 if(['NotAllowedError','SecurityError'].includes(name))return 'Доступ к камере закрыт. Проверьте разрешение камеры именно для этого сайта.';
 if(['NotFoundError','OverconstrainedError','DevicesNotFoundError'].includes(name))return 'Браузер не нашёл доступную заднюю камеру.';
 if(name==='NotReadableError'||name==='AbortError')return 'Камера занята или отключена. Закройте другие программы, использующие камеру.';
 if(name==='TimeoutError')return 'Нет ответа от камеры. Проверьте, не остался ли открытым запрос разрешения.';
 return 'Браузер не смог открыть видеопоток.'
}
async function startCamera(target){
 const id=++startId,go=$('go');
 const active=()=>id===startId&&go.isConnected&&modal.open;
 if(!navigator.mediaDevices?.getUserMedia||policyOff('camera'))return cameraError('Камера недоступна','В этом окне браузер не предоставляет камеру.');
 go.disabled=true;go.textContent='Ожидаю разрешения камеры…';
 for(const key of ['free','track','gps','noVideo'])if($(key))$(key).disabled=true;
 let localStream,stage='camera';
 function release(){
  localStream?.getTracks().forEach(t=>t.stop());
  if(localStream&&V.srcObject===localStream){V.srcObject=null;V.style.visibility='';stream=null}
 }
 const timeout=setTimeout(()=>{if(active()){release();cameraError('Запуск прерван',cameraReason({name:'TimeoutError'}))}},25000);
 try{
  try{localStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}},audio:false})}
  catch(e){
   if(!active()||!['OverconstrainedError','NotFoundError','TypeError'].includes(e.name))throw e;
   localStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false})
  }
  if(!active()){release();return}
  const track=localStream.getVideoTracks()[0];
  if(!track||track.getSettings?.().facingMode==='user')throw Object.assign(new Error(),{name:'NotFoundError'});
  stage='play';go.textContent='Включаю изображение…';
  V.muted=true;V.playsInline=true;V.style.visibility='visible';V.srcObject=localStream;
  await V.play();
  if(!active()){release();return}
  stream=localStream;beginView(target,true);
  track.onended=()=>{if(S.live&&stream===localStream)cameraError('Камера остановлена','Поток видео прерван.')};
  if(typeof window.DeviceOrientationEvent?.requestPermission!=='function'&&window.DeviceOrientationEvent)enableMotion()
 }catch(e){
  release();if(!active())return;
  cameraError('Камера не запустилась',stage==='play'?'Камера найдена, но окно не воспроизводит видео.':cameraReason(e))
 }finally{clearTimeout(timeout)}
}
function setup(guide=!!S.chosen){
 const target=S.target;
 const canGuide=target&&target!==sun&&target.alt>=0;
 let track=!!(guide&&canGuide);
 panel('Камера', (canGuide?'<div id="scanChoice"><button id="free">Осмотреть небо</button><button id="track">Найти · '+target.name+'</button></div>':'')+
 '<p id="startNote"></p>'+placeBlock()+'<div class="geoButtons"><button class="secondary" id="gps">Определить моё место</button><button class="secondary" id="manualPlace">Выбрать город</button></div><p class="note" role="status" id="gpsNote">Если вы в другом месте, обновите координаты.</p><button id="go" class="primary">Запустить камеру</button><button class="secondary" id="noVideo">Наведение без камеры</button><p>После запуска нажмите «Включить наведение» и разрешите движение. Подержите телефон экраном вверх, затем поднимите его к небу.</p><p class="note">Кадры остаются на устройстве. Не направляйте камеру на Солнце.</p><p class="note">Открыли из ChatGPT? Для доступа к датчикам вставьте ссылку в адресную строку Safari.</p>'+copyButtons()+'');
 function select(t){
  track=t;
  if(canGuide){$('free').setAttribute('aria-pressed',!t);$('track').setAttribute('aria-pressed',t)}
  $('startNote').textContent=t?'Следуйте за стрелкой, пока объект не окажется в центре прицела.':'Наведите прицел на светящуюся точку. Внизу появится название ближайшего объекта.'
 }
 if(canGuide){$('free').onclick=()=>select(false);$('track').onclick=()=>select(true)}
 select(track);
 locationConfirmed();
 function finishPlace(updated){
  setup(track);
  if(updated){
   $('gpsNote').dataset.state='ok';$('gpsNote').textContent=track&&target?.alt<0?'Здесь объект под горизонтом. Включён свободный обзор.':'✓ Место обновлено. Карта пересчитана.'
  }
 }
 $('manualPlace').onclick=()=>locationPanel(finishPlace);
 $('gps').onclick=()=>gps($('gps'),()=>finishPlace(true));
 connectCopy();$('noVideo').onclick=()=>beginCompassView(track?target:null);$('go').onclick=()=>startCamera(track?target:null)
}
function startAlign(){
 if(!S.live||$('alignBox'))return;
 if(!['flat','relative','ready'].includes(S.mode)){if(modal.open)modal.close();toast('Дождитесь данных датчиков.');return}
 search(true)
}
$('fixCompass').onclick=startAlign;
function alignWith(o){
 if(!S.live||o.alt<0||o===sun||$('alignBox'))return;
 if(modal.open)modal.close();
 if(S.mode==='flat'||S.mode==='relative'){S.relative=true;S.manual=false;S.mode='relative';lastEvent=0;S.start=performance.now()}
 const el=document.createElement('div');el.id='alignBox';el.className='glass';
 el.innerHTML='<div>Наведите центр экрана на объект «'+o.name+'»</div><div style="display:flex;gap:8px"><button class="secondary">Отмена</button><button class="primary">Совместить</button></div>';
 $('bottom').prepend(el);invalidate();
 let [cancel,ok]=el.querySelectorAll('button');
 cancel.onclick=()=>{el.remove();invalidate()};
 ok.onclick=()=>{
  if(!S.live||!['ready','relative'].includes(S.mode)||!lastEvent||performance.now()-lastEvent>3000||o.alt<0){toast('Нет актуальных данных датчиков. Повторите настройку.');return}
  if(Math.abs(S.tilt+o.alt-S.alt)>25){toast('Слишком большая разница по высоте. Проверьте место и ориентир.');return}
  S.fix=delta(S.fix+delta(o.az-S.az));S.tilt+=o.alt-S.alt;
  S.az=o.az;S.alt=o.alt;S.manual=true;S.mode='ready';cancel.click();toast('Направление настроено до выхода из камеры')
 }
}
$('camera').onclick=()=>S.live?stopCamera():setup();
$('map').onclick=()=>{if(S.live)stopCamera();else toast('Карта открыта. Проведите пальцем или нажмите на звезду.')};
window.addEventListener('resize',resize);V.addEventListener('resize',invalidate);
window.addEventListener('pagehide',stopCamera);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&S.live)stopCamera();if(!document.hidden){resize();refresh()}});
setInterval(()=>{if(!document.hidden)refresh()},20000);
setInterval(()=>{
 if(!S.live)return;let t=performance.now();
 if(S.mode==='request'&&t-S.start>22000){sensorRequest++;motionHelp('Датчики движения не ответили на запрос.');return}
 if(!lastEvent&&['waiting','relative'].includes(S.mode)&&t-S.start>7500&&!modal.open){motionHelp('Телефон не передал направление. Проверьте разрешение на движение.');return}
 if(lastEvent&&t-lastEvent>5000){S.mode='stale';invalidate()}
},1000);
resize();refresh();syncZoom();
