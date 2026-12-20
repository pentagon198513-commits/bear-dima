'use strict';
// Экваториальный диаметр, период обращения (сутки), вращение (часы), ускорение, средняя орбитальная скорость.
const bodyFacts={
 Mercury:['Каменистая планета',4879,88,1407.6,3.7,47.4,'Обычно низко у горизонта в сумерках. Дождитесь, пока Солнце полностью зайдёт.'],
 Venus:['Каменистая планета',12104,224.7,5832.5,8.9,35,'Очень яркая белая точка. В телескоп видна смена фаз, как у Луны.'],
 Mars:['Каменистая планета',6792,687,24.6,3.7,24.1,'Ищите рыжеватую точку. У Марса два спутника — Фобос и Деймос.'],
 Jupiter:['Газовый гигант',142984,4331,9.9,23.1,13.1,'Четыре крупнейших спутника можно искать в бинокль. В телескоп заметны облачные полосы.'],
 Saturn:['Газовый гигант',120536,10747,10.7,9,9.7,'На глаз выглядит как золотистая точка. Для наблюдения колец понадобится телескоп.'],
 Uranus:['Ледяной гигант',51118,30589,17.2,8.7,6.8,'Лучше взять бинокль и выбрать место подальше от фонарей. Ось вращения сильно наклонена.'],
 Neptune:['Ледяной гигант',49528,59800,16.1,11,5.4,'Без оптики не виден. Для уверенного наблюдения пригодится телескоп.'],
 Moon:['Спутник Земли',3475,27.3,655.7,1.6,1,'Вдоль границы света и тени лучше всего видны кратеры и горные хребты.'],
 Sun:['Звезда',1392000,0,0,274,0,'Не смотрите на Солнце и не направляйте на него камеру, бинокль или телескоп.']
};
const fmt=(n,d=1)=>Number(n).toLocaleString('ru-RU',{maximumFractionDigits:d});
const hm=t=>t.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
const dayTime=(t,now)=>t?(t.toDateString()===now.toDateString()?'Сегодня':t.toLocaleDateString('ru-RU',{day:'numeric',month:'short'}))+' · '+hm(t):'Нет в ближайшие 2 суток';
const sideName=a=>['север','северо-восток','восток','юго-восток','юг','юго-запад','запад','северо-запад'][Math.round(wrap(a)/45)%8];
const objectIcon=o=>'<span class="'+orb(o)+'" style="--tone:'+o.color+'"></span>';
const timing=(k,t)=>'<div class="astroLine"><span>'+k+'</span><b>'+t+'</b></div>';
const observerNow=()=>new A.Observer(S.loc.lat,S.loc.lon,0);
function planetList(){
 refresh();
 let sorted=planets.filter(o=>o.kind==='Планета').sort((a,b)=>b.alt-a.alt);
 let html='<div class="listMeta">'+S.loc.label+' · '+hm(S.epoch)+' · время телефона</div>';
 function group(title,list){
  if(!list.length)return;
  html+='<h3>'+title+'</h3>';
  for(const o of list)html+='<button class="result bodyChoice" data-body="'+o.key+'">'+objectIcon(o)+'<span class="what"><strong>'+o.name+'</strong><small>'+groupName[o.code]+' · '+sideName(o.az)+'</small></span><span class="numbers">'+(o.alt>=0?'+':'')+fmt(o.alt)+'°<small>'+bearing(o.az)+'</small></span><span class="goMark">›</span></button>'
 }
 group('Над горизонтом',sorted.filter(o=>o.alt>=0));
 group('Под горизонтом',sorted.filter(o=>o.alt<0));
 group('Луна и Солнце',[planets[0],sun]);
 html+='<p class="note">Высота отсчитывается от горизонта. Нажмите на название, чтобы увидеть время восхода, захода и график на сутки. Днём свет Солнца мешает наблюдению.</p>';
 panel('Планеты',html);
 for(const btn of content.querySelectorAll('.bodyChoice'))btn.onclick=()=>details(planets.find(o=>o.key===btn.dataset.body),true)
}
$('planetList').onclick=planetList;
function positionAt(body,time,observer){
 const eq=A.Equator(body,time,observer,true,true);
 return A.Horizon(time,observer,eq.ra,eq.dec,'normal')
}
function calendarFor(o,now){
 const observer=observerNow(),body=o.key||A.Body.Star1;
 if(!o.key)A.DefineStar(body,wrap(o.x)/15,o.y,Math.max(1,starInfo[o.id]?.[0]||1000));
 const points=[];let best=null;
 for(let i=0;i<=144;i++){
  const t=new Date(+now+i*600000),h0=positionAt(body,t,observer),solar=o===sun?h0.altitude:positionAt('Sun',t,observer).altitude;
  const item={t,alt:h0.altitude,az:h0.azimuth,solar};
  points.push(item);
  if(o!==sun&&solar<=-6&&item.alt>=5&&(!best||item.alt>best.alt))best=item
 }
 let rise,set,peak;
 try{rise=A.SearchRiseSet(body,observer,1,now,2)?.date}catch{}
 try{set=A.SearchRiseSet(body,observer,-1,now,2)?.date}catch{}
 try{peak=A.SearchHourAngle(body,observer,0,now)}catch{}
 const eq=A.Equator(body,now,observer,true,true);
 return {points,best,rise,set,peak,eq}
}
function chartMarkup(points){
 const y=alt=>((90-alt)*.5).toFixed(2),p=points.map((v,i)=>2*i+','+y(v.alt)).join(' ');
 let bands='';
 for(let i=0;i<144;i++)if(points[i].solar>-6)bands+='<rect shape-rendering="crispEdges" x="'+(i*2)+'" width="2.05" height="90" fill="'+(points[i].solar>0?'#344869':'#233754')+'"/>';
 return '<svg class="trackChart" viewBox="0 0 288 90" preserveAspectRatio="none" aria-label="График высоты на 24 часа, горизонт в середине">'+bands+'<rect y="45" width="288" height="45" fill="#030b1d88"/><path d="M0 45H288" stroke="#c1d9ff99" stroke-dasharray="3 3"/><polyline fill="none" stroke="#86f5d6" stroke-width="1.8" points="'+p+'"/><path id="timeCursor" stroke="#fff9" d="M1 0V90"/><circle id="timePoint" cx="1" cy="'+y(points[0].alt)+'" r="3.3" fill="white"/></svg><div class="hourMarks">'+[0,36,72,108,144].map(i=>'<span>'+hm(points[i].t)+'</span>').join('')+'</div><input id="skyTime" type="range" min="0" max="144" step="1" value="0" aria-label="Посмотреть высоту в выбранное время"><div id="reading"></div>'
}
function lightTime(km){
 const sec=km/299792.458;
 if(sec<60)return fmt(sec,2)+' с';
 const min=Math.round(sec/60);
 return min>=60?Math.floor(min/60)+' ч '+(min%60)+' мин':Math.floor(sec/60)+' мин '+Math.floor(sec%60)+' с'
}
function lunarName(phase){
 return ['Новолуние','Растущий серп','Первая четверть','Растущая Луна','Полнолуние','Убывающая Луна','Последняя четверть','Убывающий серп'][Math.round(phase/45)%8]
}
function objectFacts(o,now){
 if(!o.key){
  const [ly,spectrum,hd,absolute]=starInfo[o.id]||[];
  let info=o===tau?'<p>Тау Кита похожа на Солнце. Свет, который вы видите сегодня, покинул её почти 12 лет назад.</p>':'';
  if(ly)info+=timing('До Земли','≈ '+fmt(ly,ly<100?2:0)+' св. лет')+timing('В километрах','≈ '+fmt(ly*9.46073,1)+' трлн км');
  if(spectrum)info+=timing('Спектральный класс',spectrum);
  if(absolute!=null)info+=timing('Абсолютная величина',fmt(absolute,2));
  info+=timing('Каталог Hipparcos','HIP '+o.id)+(hd?timing('Каталог Дрейпера','HD '+hd):'');
  return info+'<p class="note">Значения по каталогу <a target="_blank" rel="noopener" href="https://github.com/astronexus/HYG-Database/tree/main/hyg">HYG 4.1</a>. Расстояния приблизительные.</p>'
 }
 const [type,diameter,orbit,spin,gravity,speed,description]=bodyFacts[o.key],km=o.distance*149597870.7,illum=A.Illumination(o.key,now);
 let info='<p>'+description+'</p>'+timing('До наблюдателя',o.key==='Moon'?fmt(km,0)+' км':fmt(km/1e6,2)+' млн км')+
 timing('Свет в пути',lightTime(km))+timing('Диаметр',fmt(diameter,0)+' км')+timing('Видимый диаметр',fmt(2*asin(diameter/2/km)/deg*3600,1)+'″');
 if(o!==sun){
  if(o.key==='Moon')info+=timing('Фаза',lunarName(S.phase));
  info+=timing('Освещено',fmt(illum.phase_fraction*100)+' %')+timing('От Солнца',fmt(illum.helio_dist*149.59787)+' млн км')+
   timing('Угол от Солнца',fmt(Math.acos(clamp(dot(o.p,sun.p),-1,1))/deg)+'°')+
   timing(o.key==='Moon'?'Оборот вокруг Земли':'Оборот вокруг Солнца',fmt(orbit)+' сут.')+
   timing('Вращение вокруг оси',fmt(spin)+' ч')+timing('Средняя скорость по орбите',fmt(speed)+' км/с')
 }
 return info+timing('Ускорение тяжести',fmt(gravity)+' м/с²')+'<p class="note">Параметры тел по <a target="_blank" rel="noopener" href="https://nssdc.gsfc.nasa.gov/planetary/factsheet/">справочнику НАСА</a>. Для планет указан диаметр по экватору.</p>'
}
function details(o=S.target,fromList=false){
 if(!o)return;
 refresh();
 const now=S.epoch,canTrack=o!==sun&&o.alt>=0,body=bodyFacts[o.key],type=body?.[0]||'Звезда';
 const status=o===sun?'Не направляйте на Солнце камеру или оптику.':o.alt<0?'Сейчас под горизонтом.':sun.alt>0?'Дневной свет может мешать наблюдению.':o.alt<8?'Низко у горизонта. Нужен открытый обзор.':o.m>5?'Для наблюдения пригодится оптика.':'Над горизонтом. Видимость зависит от облачности и засветки.';
 let html='<section class="summaryBody">'+objectIcon(o)+'<div><b>'+type+' · '+(groupName[o.code]||o.code)+'</b><p>'+status+'</p></div></section>'+
 '<div class="listMeta">'+S.loc.label+' · '+hm(now)+' · время телефона</div>'+
 '<div class="readouts"><div>Направление<b>'+sideName(o.az)+'</b></div><div>Азимут<b>'+fmt(o.az)+'°</b></div><div>Высота<b>'+fmt(o.alt)+'°</b></div></div>'+
 '<div class="astroActions"><button id="goto" class="secondary">На карте</button>'+(canTrack?'<button id="locate" class="primary">'+(S.live?'Навести':'Найти в небе')+'</button>':'')+'</div>';
 if(S.live&&canTrack)html+='<button class="secondary" id="align">Настроить по этому объекту</button>';
 try{
  const c=calendarFor(o,now);
  let events=[['Восход',c.rise],['Заход',c.set]];
  if(c.peak)events.push(['Верхняя кульминация',c.peak.time.date,' · '+degrees(c.peak.hor.altitude)]);
  events.sort((a,b)=>(a[1]?.getTime()??Infinity)-(b[1]?.getTime()??Infinity));
  html+='<h3>Высота в ближайшие сутки</h3><section class="plot">'+chartMarkup(c.points)+'</section>'+
   '<p class="note">Передвигайте ползунок. Пунктир — горизонт. Светлые участки обозначают день и сумерки.</p>'+
   (o!==sun?'<div class="best">'+(c.best?'Выше всего в тёмное время<br><b>'+dayTime(c.best.t,now)+' · '+degrees(c.best.alt)+' · '+compass(c.best.az)+'</b>':'В тёмное время в ближайшие сутки объект не поднимется выше 5°.')+'<small>Оценка с шагом 10 минут, когда Солнце ниже −6°. Без учёта погоды и препятствий.</small></div>':'')+
   events.map(([k,t,end])=>timing(k,dayTime(t,now)+(end||''))).join('');
  const mins=Math.round(c.eq.ra*60)%1440;
  html+='<h3>Координаты и яркость</h3>'+timing('Прямое восхождение',Math.floor(mins/60)+' ч '+mins%60+' мин')+timing('Склонение',fmt(c.eq.dec,2)+'°')
 }catch(e){html+='<p>График для выбранных координат недоступен.</p>'}
 html+=timing('Видимая звёздная величина',fmt(o.m,2))+'<p class="note">Чем меньше число, тем ярче объект. Азимут отсчитывается по часовой стрелке от севера. Высота 0° соответствует горизонту, 90° — точке прямо над головой.</p><h3>Об объекте</h3>'+objectFacts(o,now)+
 (fromList?'<button class="secondary" id="backList">Все планеты</button>':'')+'<button class="secondary" id="clear">Снять выделение</button>';
 panel(o.name,html);
 const slider=$('skyTime');
 if(slider){
  const observer=observerNow(),body=o.key||A.Body.Star1;
  slider.oninput=()=>{
   const i=+slider.value,t=new Date(+now+i*600000),pos=positionAt(body,t,observer);
   const x=clamp(i*2,1,287);
   $('timePoint').setAttribute('cx',x);$('timePoint').setAttribute('cy',(90-pos.altitude)*.5);
   $('timeCursor').setAttribute('d','M'+x+' 0V90');
   $('reading').textContent=dayTime(t,now)+' · '+fmt(pos.altitude)+'° · '+bearing(pos.azimuth)
  };slider.oninput()
 }
 $('goto').onclick=()=>{if(S.live)stopCamera();choose(o)};
 if($('locate'))$('locate').onclick=()=>{choose(o);if(!S.live)setup(true)};
 if($('backList'))$('backList').onclick=planetList;
 if($('align'))$('align').onclick=()=>alignWith(o);
 $('clear').onclick=()=>{S.target=S.near=null;S.chosen=S.lock=false;modal.close();invalidate()}
}
