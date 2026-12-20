'use strict';
// Экваториальный диаметр, период обращения (сутки), вращение (часы), ускорение, средняя орбитальная скорость.
const bodyFacts={
 Mercury:['Каменистая планета',4879,88,1407.6,3.7,47.4],
 Venus:['Каменистая планета',12104,224.7,5832.5,8.9,35],
 Mars:['Каменистая планета',6792,687,24.6,3.7,24.1],
 Jupiter:['Газовый гигант',142984,4331,9.9,23.1,13.1],
 Saturn:['Газовый гигант',120536,10747,10.7,9,9.7],
 Uranus:['Ледяной гигант',51118,30589,17.2,8.7,6.8],
 Neptune:['Ледяной гигант',49528,59800,16.1,11,5.4],
 Moon:['Спутник Земли',3475,27.3,655.7,1.6,1],
 Sun:['Звезда',1392000,0,0,274,0]
};
const formats=new Map();
function fmt(n,d=1){
 if(!formats.has(d))formats.set(d,new Intl.NumberFormat('ru-RU',{maximumFractionDigits:d}));
 return formats.get(d).format(n)
}
const hm=t=>t.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
const dayTime=(t,now)=>t?(t.toDateString()===now.toDateString()?'Сегодня':t.toLocaleDateString('ru-RU',{day:'numeric',month:'short'}))+' · '+hm(t):'Нет в ближайшие 2 суток';
const sideName=a=>['север','северо-восток','восток','юго-восток','юг','юго-запад','запад','северо-запад'][Math.round(wrap(a)/45)%8];
const objectIcon=o=>'<span class="'+orb(o)+'" style="--tone:'+o.color+'"></span>';
const timing=(k,t)=>'<div class="astroLine"><span>'+k+'</span><b>'+t+'</b></div>';
const observerNow=()=>new A.Observer(S.loc.lat,S.loc.lon,0);
function planetList(scroll=0){
 refresh();
 let sorted=planets.filter(o=>o.kind==='Планета').sort((a,b)=>b.alt-a.alt);
 let html=locationRow(S.epoch);
 function group(title,list){
  if(!list.length)return;
  html+='<h3>'+title+'</h3>';
  for(const o of list)html+='<button class="result bodyChoice" data-body="'+o.key+'">'+objectIcon(o)+'<span class="what"><strong>'+o.name+'</strong><small>'+groupName[o.code]+' · '+sideName(o.az)+'</small></span><span class="numbers">'+(o.alt>=0?'+':'')+fmt(o.alt)+'°<small>'+bearing(o.az)+'</small></span><span class="goMark">›</span></button>'
 }
 group('Над горизонтом',sorted.filter(o=>o.alt>=0));
 group('Под горизонтом',sorted.filter(o=>o.alt<0));
 group('Луна и Солнце',[planets[0],sun]);
 html+='<p class="note">Высота отсчитывается от горизонта. Откройте объект и нажмите «Наблюдение», чтобы посмотреть график высоты на сутки. Днём свет Солнца мешает наблюдению.</p>';
 panel('Планеты',html);
 modal.scrollTop=scroll;
 $('detailPlace').onclick=()=>locationPanel(()=>planetList(),false,'К планетам');
 for(const btn of content.querySelectorAll('.bodyChoice'))btn.onclick=()=>{const pos=modal.scrollTop;details(planets.find(o=>o.key===btn.dataset.body),()=>planetList(pos))}
}
$('planetList').onclick=()=>planetList();
function positionAt(body,time,observer){
 const eq=A.Equator(body,time,observer,true,true);
 return A.Horizon(time,observer,eq.ra,eq.dec,'normal')
}
function calendarFor(o,now){
 const observer=observerNow(),body=bodyFor(o);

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
 const min=Math.floor(sec/60);
 return min>=60?Math.floor(min/60)+' ч '+(min%60)+' мин':Math.floor(sec/60)+' мин '+Math.floor(sec%60)+' с'
}
function lunarName(phase){
 return ['Новолуние','Растущий серп','Первая четверть','Растущая Луна','Полнолуние','Убывающая Луна','Последняя четверть','Убывающий серп'][Math.abs(phase/90-Math.round(phase/90))<.035?Math.round(phase/90)*2%8:Math.floor(phase/90)*2+1]
}
const allStars=stars.concat(dust),byId=o=>o.id||o.key;
const lookup=new Map([...planets,...allStars].map(o=>[byId(o),o]));
const kept=read('favorites',[]);
let favorites=Array.isArray(kept)?[...new Set(kept.filter(id=>lookup.has(id)))]:[];
const alphabet='αβγδεζηθικλμνξοπρστυφχψω';
const greek='Альфа Бета Гамма Дельта Эпсилон Дзета Эта Тета Йота Каппа Лямбда Мю Ню Кси Омикрон Пи Ро Сигма Тау Ипсилон Фи Хи Пси Омега'.split(' ');
function letter(s){return (s||'').normalize('NFKC').replace(/[α-ω]/g,c=>greek[alphabet.indexOf(c)]||c)}
function searchKey(o){
 if(!o.searchText){
  const hd=starInfo[o.id]?.[2];
  o.searchText=[o.name,o.en,o.id?'hip'+o.id:'',o.key,groupName[o.code],o.code,hd?'hd'+hd:'',o.symbol?o.symbol+o.code:'',letter(o.symbol),o.symbol?letter(o.symbol)+groupName[o.code]:''].filter(Boolean).map(norm).join(' ');
 }
 return o.searchText
}
function choiceMarkup(o,extra=''){
 return objectIcon(o)+'<span class="what"><strong>'+o.name+'</strong><small>'+(extra||subtitle(o))+'</small></span><span class="numbers">'+(o.alt<0?'Под горизонтом':degrees(o.alt)+' · '+compass(o.az))+'</span>'
}
function locationRow(now){
 return '<button class="where" id="detailPlace">'+(S.loc.source==='demo'?'Пример · ':'')+S.loc.label+' · '+hm(now)+' <span>'+(S.loc.source==='demo'?'Указать место':'Изменить')+' ›</span></button>'
}
function constellationPanel(code,back=null,scroll=0){
 refresh();
 const members=allStars.filter(o=>o.code===code),bodies=planets.filter(o=>o.code===code),top=members.slice(0,12);
 const section=(title,rows)=>rows.length?'<h3>'+title+'</h3>'+rows.map(o=>'<button class="result member">'+choiceMarkup(o,'Блеск '+fmt(o.m,2)+(o.key?' · '+o.kind:''))+'</button>').join(''):'';
 panel(groupName[code],'<p class="listMeta">Созвездие · '+code+' · звёзд на карте '+fmt(members.length,0)+'</p>'+locationRow(S.epoch)+section('В этом участке неба сейчас',bodies)+section('Самые яркие звёзды',top)+'<p class="note">Звёзды одного созвездия могут находиться на очень разных расстояниях от Земли. Чем меньше число блеска, тем ярче звезда.</p><button class="secondary" id="allGroup">Все звёзды созвездия</button>',back);
 $('detailPlace').onclick=()=>locationPanel(()=>constellationPanel(code,back),'','К созвездию');
 $('allGroup').onclick=()=>search(false,{q:groupName[code],tab:2,code});
 const items=[...bodies,...top];
 content.querySelectorAll('.member').forEach((btn,i)=>btn.onclick=()=>{
  const pos=modal.scrollTop;details(items[i],()=>constellationPanel(code,back,pos))
 });
 modal.scrollTop=scroll
}
const lightYears=o=>starInfo[o.id]?.[0];
function distanceText(o){
 if(o.key){const km=o.distance*149597870.7;return o.key==='Moon'?fmt(km,0)+' км':fmt(km/1e6,2)+' млн км'}
 const ly=lightYears(o);
 return ly?'≈ '+fmt(ly,ly<100?2:0)+' св. лет':'Нет оценки'
}
const spectral={
 O:['голубой','от 33 000'],B:['голубовато-белый','10 000–33 000'],A:['белый','7 500–10 000'],F:['жёлто-белый','6 000–7 500'],G:['желтоватый','5 200–6 000'],K:['оранжевый','3 700–5 200'],M:['красноватый','2 000–3 700']
};
function spectralProfile(o){
 const s=starInfo[o.id]?.[1]||'',m=s.match(/^([OBAFGKM])([0-9](?:\.\d+)?)?(Iab|Ia|Ib|III|II|IV|V)?/);
 if(!m)return {};
 const [color,temp]=spectral[m[1]];
 const kind={Ia:'Сверхгигант',Ib:'Сверхгигант',Iab:'Сверхгигант',II:'Яркий гигант',III:'Гигант',IV:'Субгигант',V:'Звезда главной последовательности'}[m[3]];
 return {color,temp,type:m[1],kind,main:m[3]==='V'&&!s.includes('-')&&!s.includes('+')}
}
function years(n){
 const a=n%10,b=n%100;return n+' '+(b>=11&&b<=14?'лет':a===1?'год':a>1&&a<5?'года':'лет')
}
function guide(o){return o.key?planetGuide[o.key]:starGuide[o.id]}
function introText(o){
 const g=guide(o);if(g)return g.intro;
 const description=o.symbol?'Обозначение в созвездии «'+groupName[o.code]+'» — '+letter(o.symbol)+' ('+o.symbol+').':'Номер в звёздном каталоге Hipparcos — '+o.id+'.';
 return description+' '+observingTip(o)
}
const link=(url,caption)=>'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+caption+' ↗</a>';
const story=(title,copy)=>'<article class="story"><strong>'+title+'</strong><p>'+copy+'</p></article>';
function starStory(o){
 const [ly,s,hd,absolute,pm]=starInfo[o.id]||[],p=spectralProfile(o),y=Math.round(ly);
 let html='';
 if(ly){
  html+=story('Как далеко в прошлое мы смотрим','Свет этой звезды шёл к нам примерно '+(ly<10?fmt(ly,2)+' года':years(y))+'. За это время он преодолел около '+fmt(ly*9.46073,1)+' трлн км.')
 }
 if(p.color)html+=story('Что говорит цвет','Спектральный класс '+s+' указывает на '+p.color+' оттенок.'+(p.main?' У звёзд главной последовательности класса '+p.type+' температура поверхности обычно '+p.temp+' К. Это диапазон для класса.':'')+' Глаз различает цвет слабых звёзд с трудом.');
 if(absolute!=null){
  const power=Math.pow(10,(4.85-absolute)*.4);
  html+=story('Если поставить рядом с Солнцем','При одинаковом расстоянии до нас яркость в видимом свете составила бы '+(power<1?fmt(power*100,power<.01?3:1)+' % солнечной.':fmt(power,power<10?2:1)+' × солнечной.')+' Оценка по абсолютной звёздной величине.')
 }
 if(pm)html+=story('Движение на небе','За сто лет звезда смещается на фоне далёких объектов примерно на '+fmt(pm/10,2)+'″ при нынешней скорости. В одном градусе 3 600 таких секунд.');
 if(!ly)html+=story('Почему нет расстояния','В каталоге нет подходящей оценки расстояния для этой звезды. Направление и время наблюдения определяются по её положению на небе.');
 return html
}
function sizeCompare(o){
 const d=bodyFacts[o.key][1],r=d/12756,max=Math.max(d,12756);
 function disc(n,earth){return '<div><div class="planetScale"><span class="'+(earth?'earth':'planet '+o.key)+'" style="--tone:'+o.color+';width:'+n/max*84+'px"></span></div><small>'+(earth?'Земля':o.name)+'</small></div>'}
 return '<section class="scaleDiagram"><div>'+disc(12756,true)+disc(d,false)+'</div><p>Диаметр в сравнении с Землёй <b>'+fmt(r,2)+' ×</b></p></section>'
}
function overview(o){
 const g=guide(o),facts=g?.facts||[];
 return '<p class="intro">'+introText(o)+'</p>'+(o.key?sizeCompare(o):'')+
  facts.map(x=>story(...x)).join('')+(!o.key?starStory(o):'')+
  '<button class="secondary" id="constellation">Созвездие · '+groupName[o.code]+' ›</button>'+
  '<p class="credit">'+(g?link(g.url,o.key?'Материалы НАСА':'Подробнее о звезде')+' ':'')+(o===tau?link('https://www.gb.nrao.edu/fgdocs/tatel/ozma.htm','Проект «Озма»'):'')+(!o.key?' '+link('https://github.com/astronexus/HYG-Database/tree/main/hyg','Каталог HYG')+' '+link('https://observatory.astro.utah.edu/Stars.html','Спектры звёзд'):'')+'</p>'
}
function observingTip(o){
 if(o.key)return planetGuide[o.key].look;
 const p=spectralProfile(o);
 const bright=o.m<1.6?'Одна из самых ярких звёзд ночного неба.':o.m<3.5?'Обычно видна без оптики на ясном ночном небе.':o.m<5.5?'В городе может теряться на фоне засветки. Выберите тёмное место.':o.m<=6?'На пределе видимости без оптики. Для поиска пригодится бинокль.':'Очень слабая звезда. Для наблюдения выберите тёмное место и возьмите бинокль.';
 return bright+(p.color&&o.m<3.5?' Ориентиром может служить '+p.color+' оттенок.':'')
}
function locationStatus(o){
 if(o===sun)return 'Не смотрите на Солнце и не направляйте на него камеру или оптику.';
 if(o.alt<0){
  let next;
  try{next=A.SearchRiseSet(bodyFor(o),observerNow(),1,S.epoch,2)?.date}catch{}
  return 'Под горизонтом на '+fmt(-o.alt)+'°'+(next?' · восход '+dayTime(next,S.epoch).toLowerCase():' · сейчас не видно')
 }
 if(sun.alt>=0&&o.key!=='Moon')return 'Высота '+fmt(o.alt)+'° · сейчас день. Дождитесь заката.';
 return sideName(o.az)[0].toUpperCase()+sideName(o.az).slice(1)+' · '+fmt(o.alt)+'° над горизонтом'+(o.alt<8?' · низко':'')
}
function portrait(o){
 if(o.key!=='Moon')return objectIcon(o);
 const ph=wrap(S.phase),r=Math.abs(cos(deg*ph))*30,right=ph<180,light=cos(deg*ph)<0;
 return '<svg class="moonPhase" viewBox="0 0 64 64" aria-label="'+lunarName(ph)+'"><circle cx="32" cy="32" r="30" fill="#525f79"/><path fill="#fff3d4" d="M32 2 A30 30 0 0 '+(+right)+' 32 62 A'+r+' 30 0 0 '+(+(right===light))+' 32 2Z"/></svg>'
}
function objectFacts(o,now){
 if(!o.key){
  const [ly,spectrum,hd,absolute,pm]=starInfo[o.id]||[];
  let info=timing('До Земли',distanceText(o));
  if(ly)info+=timing('В километрах','≈ '+fmt(ly*9.46073,1)+' трлн км')+timing('В парсеках',fmt(ly/3.26156,2)+' пк');
  if(spectrum)info+=timing('Спектральный класс',spectrum);
  if(absolute!=null)info+=timing('Абсолютная величина',fmt(absolute,2));
  if(pm)info+=timing('Собственное движение',fmt(pm/1000,4)+'″ в год');
  if(o.symbol)info+=timing('Обозначение',o.symbol+' '+o.code+' · '+letter(o.symbol));
  if(o.en)info+=timing('Международное имя',o.en);
  info+=timing('Каталог Hipparcos','HIP '+o.id)+(hd?timing('Каталог Дрейпера','HD '+hd):'');
  return info+'<p class="note">Абсолютная величина показывает, каким был бы блеск звезды с расстояния 10 парсеков, или 32,6 светового года. Собственное движение показывает сдвиг на небе. Единица ″ означает угловую секунду. Расстояния по каталогу '+link('https://github.com/astronexus/HYG-Database/tree/main/hyg','HYG 4.1')+' приблизительны.</p>'
 }
 const [,diameter,orbit,spin,gravity,speed]=bodyFacts[o.key],km=o.distance*149597870.7,illum=A.Illumination(o.key,now);
 let info=timing('До наблюдателя',distanceText(o))+timing('Свет в пути',lightTime(km))+timing('Диаметр',fmt(diameter,0)+' км')+timing('Видимый диаметр',fmt(2*asin(diameter/2/km)/deg*3600,1)+'″');
 if(o!==sun){
  if(o.key==='Moon')info+=timing('Фаза',lunarName(S.phase));
  info+=timing('Освещено',fmt(illum.phase_fraction*100)+' %')+timing('От Солнца',fmt(illum.helio_dist*149.59787)+' млн км')+
   timing('Угол от Солнца',fmt(Math.acos(clamp(dot(o.p,sun.p),-1,1))/deg)+'°')+
   timing(o.key==='Moon'?'Оборот вокруг Земли':'Оборот вокруг Солнца',fmt(orbit)+' сут.')+
   timing('Вращение вокруг оси',fmt(spin)+' ч')+timing('Средняя скорость по орбите',fmt(speed)+' км/с')
 }
 return info+timing('Ускорение тяжести',fmt(gravity)+' м/с²')+'<p class="note">Параметры тел по '+link('https://nssdc.gsfc.nasa.gov/planetary/factsheet/','справочнику НАСА')+'. Для планет указан диаметр по экватору. Видимый размер диска дан в угловых секундах.</p>'
}
function coordinatesOf(o,now){
 const body=bodyFor(o),eq=A.Equator(body,now,observerNow(),true,true);
 const secs=Math.round(eq.ra*3600)%86400;
 return '<h3>Положение на небе</h3>'+timing('Созвездие',groupName[o.code])+
  timing('Прямое восхождение',Math.floor(secs/3600)+' ч '+Math.floor(secs%3600/60)+' мин '+secs%60+' с')+timing('Склонение',fmt(eq.dec,3)+'°')+
  timing('Видимая звёздная величина',fmt(o.m,2))+
  '<p class="note">Чем меньше число, тем ярче объект. Прямое восхождение и склонение похожи на долготу и широту, только на небесной сфере. Координаты рассчитаны на момент открытия вкладки.</p>'
}
function bodyFor(o){
 if(o.key)return o.key;
 A.DefineStar(A.Body.Star1,wrap(o.x)/15,o.y,Math.max(1,lightYears(o)||1000));
 return A.Body.Star1
}
function schedule(o,now,c){
 const alwaysUp=c.points.every(v=>v.alt>=0),alwaysDown=c.points.every(v=>v.alt<0);
 let html='<div class="readouts"><div>Направление<b>'+sideName(o.az)+'</b></div><div>Азимут<b>'+fmt(o.az)+'°</b></div><div>Высота<b>'+fmt(o.alt)+'°</b></div></div>'+
 '<p class="note">Азимут отсчитывают от севера по часовой стрелке. Высота 0° соответствует горизонту, 90° — точке прямо над головой.</p>';
 if(o!==sun)html+='<div class="best">'+(alwaysDown?'В ближайшие сутки объект останется под горизонтом.':c.best?'Наибольшая высота при Солнце ниже −6°<br><b>'+dayTime(c.best.t,now)+' · '+degrees(c.best.alt)+' · '+sideName(c.best.az)+'</b>':'В ближайшие сутки при Солнце ниже −6° объект не поднимется выше 5°.')+'<small>Оценка с шагом 10 минут при высоте Солнца ниже −6°. Погода, препятствия и засветка не учитываются.</small></div>';
 if(alwaysUp)html+='<p>В ближайшие сутки объект не зайдёт за горизонт.</p>';
 if(alwaysDown&&o===sun)html+='<p>В ближайшие сутки Солнце останется под горизонтом.</p>';
 const events=[['Восход',c.rise],['Заход',c.set]];
 if(c.peak)events.push(['Верхняя точка',c.peak.time.date,' · '+degrees(c.peak.hor.altitude)]);
 events.sort((a,b)=>(a[1]?.getTime()??Infinity)-(b[1]?.getTime()??Infinity));
 html+=events.filter(e=>e[1]).map(([k,t,end])=>timing(k,dayTime(t,now)+(end||''))).join('');
 html+='<h3>Высота в ближайшие сутки</h3><section class="plot">'+chartMarkup(c.points)+'</section><p class="note">Проведите по графику или передвиньте ползунок. Пунктир показывает горизонт. Светлые участки обозначают день и сумерки. Время указано по часам телефона.</p>';
 if(o.key==='Moon'){
  html+='<h3>Лунный календарь</h3>'+timing('Сейчас',lunarName(S.phase))+timing('Освещено',fmt(A.Illumination('Moon',now).phase_fraction*100)+' %');
  let q=A.SearchMoonQuarter(now);
  for(let i=0;i<4;i++){html+=timing(lunarName(q.quarter*90),dayTime(q.time.date,now));q=A.NextMoonQuarter(q)}
 }
 return html
}
function bindChart(points,now){
 const slider=$('skyTime'),chart=content.querySelector('.trackChart');
 function update(){
  const i=+slider.value,v=points[i],x=clamp(i*2,1,287);
  $('timePoint').setAttribute('cx',x);$('timePoint').setAttribute('cy',(90-v.alt)*.5);
  $('timeCursor').setAttribute('d','M'+x+' 0V90');
  $('reading').textContent=dayTime(v.t,now)+' · '+fmt(v.alt)+'° · '+bearing(v.az)+' · '+(v.alt<0?'под горизонтом':v.solar>0?'день':v.solar>-18?'сумерки':'ночь');
  slider.setAttribute('aria-valuetext',$('reading').textContent)
 }
 function pickTime(e){const box=chart.getBoundingClientRect();slider.value=Math.round(clamp((e.clientX-box.left)/box.width,0,1)*144);update()}
 chart.onpointerdown=e=>{chart.setPointerCapture?.(e.pointerId);pickTime(e)};
 chart.onpointermove=e=>{if(e.buttons)pickTime(e)};
 slider.oninput=update;update()
}
function details(o=S.target,back=null,tab=0,nearby=[],scroll=0){
 if(!o)return;
 if(typeof back!=='function')back=null;
 refresh();
 const now=S.epoch,canTrack=o!==sun&&o.alt>=0,body=bodyFacts[o.key],p=spectralProfile(o),type=body?.[0]||p.kind||'Звезда';
 const measure=o.key==='Moon'?lunarName(S.phase)+' · '+fmt(A.Illumination('Moon',now).phase_fraction*100,0)+' %':o.key?'Свет в пути '+lightTime(o.distance*149597870.7):'Блеск '+fmt(o.m,2)+(p.type?' · класс '+p.type:'');
 const html='<section class="heroCard">'+portrait(o)+'<div><div class="kind">'+type+' · '+groupName[o.code]+'</div><strong>'+(distanceText(o)==='Нет оценки'?'Расстояние неизвестно':distanceText(o))+'</strong><div>'+measure+'</div></div></section>'+
 '<div class="skyStatus'+(o===sun||o.alt<0?' caution':'')+'">'+locationStatus(o)+'</div>'+locationRow(now)+
 '<div class="astroActions"><button id="goto" class="secondary">'+(S.live?'Карта без камеры':'На карте')+'</button>'+(canTrack?'<button id="locate" class="primary">'+(S.live?'Навести':'Найти в небе')+'</button>':'')+'</div>'+
 '<div class="infoTabs" role="group" aria-label="Разделы карточки">'+['Об объекте','Наблюдение','Данные'].map((t,i)=>'<button aria-pressed="'+(i===tab)+'">'+t+'</button>').join('')+'</div><div id="objectPage"></div>'+
 (S.live&&canTrack?'<button class="secondary" id="align">Настроить по этому объекту</button>':'')+
 (S.target?'<button class="secondary" id="clear">Снять выделение</button>':'');
 panel(o.name,html,back);
 const fav=$('bookmark'),id=byId(o);
 function mark(){
  const on=favorites.includes(id);
  fav.hidden=false;fav.setAttribute('aria-pressed',String(on));fav.setAttribute('aria-label',on?'Убрать из избранного':'Добавить в избранное');
  fav.title=on?'Убрать из избранного':'Добавить в избранное';fav.textContent=on?'★':'☆'
 }
 fav.onclick=()=>{favorites=favorites.includes(id)?favorites.filter(n=>n!==id):[id,...favorites];save('favorites',favorites);mark();$('savedNote').textContent=favorites.includes(id)?'Сохранено в «Поиск → Избранное»':'Удалено из избранного'};
 mark();
 const tabs=content.querySelectorAll('.infoTabs button');
 const again=()=>details(o,back,tab,nearby,scroll);
 function setTab(i){
  tab=i;tabs.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
  const page=$('objectPage');let body='',c;
  if(i===0){
   if(nearby.length)body+='<div class="neighbors"><small>Рядом с точкой на карте</small><div>'+nearby.map(v=>'<button>'+v.name+' ›</button>').join('')+'</div></div>';
   body=overview(o).replace('</p>','</p>'+body)
  }else if(i===1){
   try{c=calendarFor(o,now);body=schedule(o,now,c)}catch{body='<p>График недоступен. Проверьте место наблюдения.</p>'}
   body+=story(o===sun?'Безопасность':'Как наблюдать',observingTip(o))
  }else body=objectFacts(o,now)+coordinatesOf(o,now);
  page.innerHTML='<small id="savedNote" role="status"></small>'+body;
  if(c&&$('skyTime'))bindChart(c.points,now);
  if($('constellation'))$('constellation').onclick=()=>{scroll=modal.scrollTop;constellationPanel(o.code,again)};
  content.querySelectorAll('.neighbors button').forEach((b,j)=>b.onclick=()=>{const v=nearby[j];if(!S.live)choose(v);details(v,again)});
  modal.scrollTop=0
 }
 tabs.forEach((b,i)=>b.onclick=()=>setTab(i));
 setTab(tab);modal.scrollTop=scroll;
 $('detailPlace').onclick=()=>locationPanel(again,false,'К объекту');
 $('goto').onclick=()=>{if(S.live)stopCamera();choose(o)};
 if($('locate'))$('locate').onclick=()=>{choose(o);if(!S.live)setup(true)};
 if($('align'))$('align').onclick=()=>alignWith(o);
 if($('clear'))$('clear').onclick=()=>{S.target=S.near=null;S.chosen=S.lock=false;modal.close();invalidate()}
}
