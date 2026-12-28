const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');

function scripts(file) {
  return [...fs.readFileSync(path.join(root, file), 'utf8').matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)]
    .map(match => match[1]).filter(code => code.trim());
}

// Проверяем настоящие функции игры без браузера, подставляя только экран и звук.
function loadGame(file, expose, saved = {}) {
  const elements = new Map(), timers = new Map(), oscillators = [];
  let timerId = 0, now = 10000;
  const documentEvents = {}, vibrations=[];
  function element(id) {
    if (elements.has(id)) return elements.get(id);
    const classes = new Set();
    const el = {style: {setProperty(k,v){this[k]=v;}}, dataset:{}, textContent: '', innerHTML: '', listeners: {}, drawCalls: 0,
      querySelector: element, querySelectorAll:()=>[], pause(){}, replaceWith(){}, after(){}, prepend(...items){this.children.unshift(...items);},
      classList: {add: (...names) => names.forEach(n => classes.add(n)),
        remove: (...names) => names.forEach(n => classes.delete(n)), contains: n => classes.has(n)},
      addEventListener: (name, fn) => { el.listeners[name] = fn; }, appendChild() {},
      children:[], append(...items){this.children.push(...items);},
      replaceChildren(...items){this.children=items;}, remove(){},
      setAttribute(key,value){this[key]=value;}, showModal(){this.open=true;}, close(){this.open=false;},
      getContext: () => new Proxy({globalAlpha:1}, {get: (target, key) => key in target ? target[key] : (...args) => {
        el.drawCalls++;
        assert.ok(args.every(arg=>typeof arg!=='number' || Number.isFinite(arg)), 'Рисование не должно получать неверные координаты');
        if (String(key).includes('Gradient')) return {addColorStop() {}};
        if (key === 'measureText') return {width: String(args[0]).length * 8};
      }})};
    elements.set(id, el);
    return el;
  }
  function audioNode() {
    const param = {value: 0, setValueAtTime() {}, setTargetAtTime() {}, exponentialRampToValueAtTime() {}};
    return {gain: param, frequency: param, stopped: 0, disconnected: 0,
      connect() {}, start() {}, stop() { this.stopped++; }, disconnect() { this.disconnected++; }};
  }
  const context = {
    console, Math: Object.create(Math), Date, innerWidth: 390, innerHeight: 844, devicePixelRatio: 1,
    performance: {now: () => now}, navigator: {vibrate(signal) {vibrations.push(signal);}},
    document: {hidden: false, addEventListener: (event, fn) => { documentEvents[event] = fn; },
      getElementById: element, createElement: () => element(Symbol()), querySelectorAll: () => []},
    localStorage: {getItem: key => saved[key] ?? null, setItem: (key, value) => { saved[key] = String(value); }, removeItem: key => { delete saved[key]; }},
    requestAnimationFrame() {}, addEventListener() {}, Image: class {},
    setTimeout: (fn, ms) => { timers.set(++timerId, {fn, ms}); return timerId; },
    clearTimeout: id => timers.delete(id),
    setInterval: (fn, ms) => { timers.set(++timerId, {fn, ms, repeat:true}); return timerId; },
    clearInterval: id => timers.delete(id),
    AudioContext: class {
      currentTime = 0; state = 'running'; destination = {};
      suspend() { this.state='suspended'; return Promise.resolve(); }
      resume() { this.state='running'; return Promise.resolve(); }
      createOscillator() { const n = audioNode(); oscillators.push(n); return n; }
      createGain() { return audioNode(); }
      createBiquadFilter() { return audioNode(); }
    }
  };
  context.window = context;
  let seed=12345;
  context.Math.random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
  vm.createContext(context);
  if(file==='games/fishing.html'){
    const html=fs.readFileSync(path.join(root,file),'utf8');
    for(const [,name] of html.matchAll(/<script src="((?:fishing-[\w-]+|boat-tackle)\.js)/g)){
      vm.runInContext(fs.readFileSync(path.join(root,'games',name),'utf8'),context);
    }
  }
  const code = scripts(file).at(-1);
  const end = code.lastIndexOf('})();');
  const insertion = end > 0 ? end : code.length;
  vm.runInContext(code.slice(0, insertion) + '\nwindow.testGame = ' + expose + ';\n' + code.slice(insertion), context);
  return {api: context.testGame, vibrations, elements, timers, oscillators,
    time:()=>now,
    step(ms=1000/60) { now+=ms; context.testGame.update(ms/1000); },
    frame(ms=1000/60) { now+=ms; context.testGame.loop(now); },
    viewport(width,height) { context.innerWidth=width; context.innerHeight=height; context.testGame.resize(); },
    visibility(hidden, time) { now=time; context.document.hidden=hidden; documentEvents.visibilitychange(); }};
}

for (const file of ['index.html', ...fs.readdirSync(path.join(root, 'games')).filter(f => f.endsWith('.html')).map(f => 'games/' + f)]) {
  for (const code of scripts(file)) new vm.Script(code, {filename: file});
}

// Сохраняем улов с катера и открываем его заново вместе с береговыми записями.
{
  const saved={};
  const open=()=>loadGame('games/fishing.html','{logbook,BoatTackle,FishingBait,FishingSpecies,document}',saved).api;
  const game=open();
  const {document,logbook,BoatTackle,FishingBait,FishingSpecies}=game;
  document.body=document.createElement('body');
  const create=document.createElement;
  document.createElement=tag=>{
    const el=create(tag);
    if(tag==='dialog')el.querySelectorAll=()=>[create('div'),create('div'),create('div')];
    return el;
  };
  const locked=FishingBait.baits.map(b=>b.unlock).filter(Boolean);
  const perch=FishingSpecies.fish.find(f=>f.id==='perch');
  logbook.add({...perch,weight:.25});
  assert.equal(BoatTackle.lures.length,6);
  for(const lure of BoatTackle.lures){
    saved.fishingBoatTackle1=JSON.stringify({rod:'#f67a22',lure:lure.id});
    const rig=BoatTackle.create({logbook});
    assert.equal(rig.rod.name,'Маяк');
    assert.equal(rig.lure.name,lure.name);
    assert.equal(rig.choose('',()=>.99,FishingBait.limit).id,'gold');
    for(let i=0;i<100;i++){
      const caught=rig.choose('',()=>i/100,0,['pike','zander']);
      assert.ok(!locked.includes(caught.id),'Нельзя обойти подарки золотой рыбки');
    }
    logbook.add({...perch,weight:.8},lure.id,'У маяка');
  }
  const restored=open().logbook;
  restored.add({...perch,weight:.5});
  const entries=JSON.parse(saved.fishingLog1);
  assert.equal(entries.length,8);
  assert.deepEqual(entries.filter(e=>e.place==='У маяка').map(e=>e.bait),Array.from(BoatTackle.lures,l=>l.id));
  assert.equal(entries.at(-1).bait,'worm');
  // После явной смены наживки на берегу катер сохраняет удочку, но не прежний воблер.
  saved.fishingM2='1';
  const shore=loadGame('games/fishing.html','{logbook}',saved);
  shore.elements.get('baitBtn').listeners.click();
  shore.elements.get('baitList').children.find(b=>b.value==='meat').listeners.click();
  shore.elements.get('attach').listeners.click();
  assert.equal(open().logbook.bait.id,'meat');
  assert.deepEqual(JSON.parse(saved.fishingBoatTackle1),{rod:'#f67a22',lure:null});
}

// Сопоставляем полёт, видимый масштаб и реальную длину вываживания.
const casting=loadGame('games/fishing.html',`{
  update,resize,toReady,startCharge,releaseCharge,hookIt,
  inspect(){
    const rod=rodPath();
    return {phase,meters:castMeters,ms:castFlightDur,scale:viewScale(),x:floatX,y:floatY,
      line:fight?.length,rod:rod.points,grip:rod.grip,catchWidth:shoreSize({id:'pike',weight:4})*2.35};
  },
  forceBite(){currentFish=mkFish(FISH[3]);hookIt();},
  pull(){fight.left=1;}
}`,{fishingM2:'1'});
for(const [w,h] of [[320,568],[390,844],[568,320],[844,390],[768,1024],[1280,800]]){
  casting.viewport(w,h);
  const shots=[];
  for(const ms of [0,250,750]){
    casting.api.toReady();
    casting.api.startCharge();
    casting.step(ms);
    casting.api.releaseCharge();
    const start=casting.api.inspect();
    casting.step(start.ms-1);
    assert.equal(casting.api.inspect().phase,'casting');
    casting.step(2);
    const shot=casting.api.inspect();
    assert.equal(shot.phase,'waiting');
    assert.ok(shot.y>h*.38 && shot.y<h*.7);
    assert.ok(shot.rod.every(p=>Math.hypot(p.x-shot.x,p.y-shot.y)>30),'Поплавок отделён от удочки');
    assert.ok(shot.catchWidth<w*.41 && shot.catchWidth<shot.grip.scale*390,'Улов соразмерен рукояти');
    casting.api.forceBite();
    assert.equal(casting.api.inspect().line,shot.meters);
    casting.api.pull();
    assert.ok(casting.api.inspect().scale>=shot.scale);
    shots.push(shot);
  }
  const [short,mid,far]=shots;
  assert.equal(short.meters,4);
  assert.equal(far.meters,30);
  assert.ok(short.ms<mid.ms && far.ms>short.ms*3);
  assert.ok(short.y>mid.y && mid.y>far.y && short.scale>far.scale*1.9);
}

const fishing = loadGame('games/fishing.html', `{
  missedBite, update, loop, doCatch, resize, hookIt, reelTap,
  crank:()=>crankAngle,
  motion(turn){
    const saved=crankAngle;
    crankAngle=turn;
    const pose={rod:getHandle(),grip:crankPose(turn)};
    crankAngle=saved;
    return pose;
  },
  fishOnScreen(){
    const draw=drawFishByName;
    let count=0;
    drawFishByName=()=>count++;
    try {render();} finally {drawFishByName=draw;}
    return count;
  },
  catchSize:()=>liftPose.size,
  shoreSize:()=>shoreSize(currentFish),
  species:FishingSpecies, baits:FishingBait, logbook, pickFish, toReady, startCharge,
  bite() { currentFish=mkFish(FISH[0]); phase='bite'; biteEndTime=1; },
  catchFish(junk=false) { currentFish=mkFish(FISH.find(f=>!!f.junk===junk)); score=20; doCatch(); },
  prepare(index,edge=1) { currentFish=mkFish(FISH[index]); currentFish.hp=FISH[index].fightHP*1.3; floatTargetX=edge<0?22:W-22; floatTargetY=H*.6; startNibble(); },
  stats() { return {phase,id:currentFish.id,tension:tensionPct,remaining:fight?.left,holding,rest:runHint,inRun:performance.now()<fishRunUntil,x:floatX,y:floatY,elapsed:performance.now()-fightStartTime}; },
  breakAtFinish() { fight.left=0; tensionPct=100; },
  fixedFight() { currentFish=mkFish(FISH[0]); currentFish.weight=.65; currentFish.size=.5; currentFish.profile={...currentFish.profile,rest:[3000,3000],run:[2000,2000],pull:20,recovery:10}; hookIt(); },
  paint(index) { drawFishByName(ctx,FISH[index].name,200,200,110,.1,1); },
  phase() { return phase; }, score() { return score; },
  deadlines() { return [biteEndTime, fightEndTime, nextFishRunTime, pullStart,nibbleStartTime,biteStartTime,fightStartTime]; }
}`, {fishingM2: '1'});
fishing.api.bite();
for (let frame = 0; frame < 60; frame++) fishing.api.update(1 / 60);
assert.equal(fishing.api.phase(), 'miss');
assert.equal([...fishing.timers.values()].filter(t => t.ms === 800).length, 1, 'Пропущенная поклёвка должна возвращать удочку один раз');
fishing.api.catchFish();
assert.ok(fishing.elements.get('reveal').classList.contains('show'));
assert.ok(fishing.elements.get('revealCv').drawCalls > 5, 'Рыба должна быть нарисована сразу при показе улова');
fishing.api.catchFish(true);
assert.equal(Number(fishing.elements.get('vScore').textContent), fishing.api.score(), 'Штраф за сапог должен обновлять счёт на экране');
const deadlines = Array.from(fishing.api.deadlines());
fishing.visibility(true, 10000);
fishing.visibility(false, 70000);
assert.deepEqual(Array.from(fishing.api.deadlines()), deadlines.map(t => t + 60000), 'В фоне время поклёвки и вываживания не должно истекать');

const species=fishing.api.species;
assert.equal(species.fish.filter(f=>!f.junk).length,22);
assert.equal(new Set(species.fish.map(f=>f.id)).size,23);
assert.equal(new Set(Object.values(species.profiles).map(p=>JSON.stringify(p.stages))).size,23,'Поклёвки должны различаться');
let weightBefore=0;
const totalWeight=species.fish.reduce((sum,f)=>sum+f.rarity,0);
for(const fish of species.fish){
  assert.equal(species.choose(()=>(weightBefore+fish.rarity/2)/totalWeight).id,fish.id,'Каждый вид должен выпадать');
  weightBefore+=fish.rarity;
  const profile=species.profiles[fish.id];
  assert.ok(profile.strike.window>=2300,'На телефоне должно быть время подсечь');
  for(const direction of [-1,1]) for(let ms=0;ms<profile.nibbleMs;ms+=40){
    const pose=species.pose(profile,'nibble',ms,1,direction);
    assert.ok([pose.depth,pose.side,pose.tilt].every(Number.isFinite));
  }
}
assert.ok(species.pose(species.profiles.bream,'bite',800).depth<0,'Лещ поднимает поплавок');
assert.ok(species.pose(species.profiles.pike,'bite',800).side>50,'Щука уводит поплавок в сторону');
assert.ok(species.pose(species.profiles.catfish,'bite',800).depth>40,'Сом топит поплавок');

for(const fps of [30,60,120]){
  fishing.viewport(fps===30?320:390,844);
  for(let index=0;index<species.fish.length;index++){
    const fish=species.fish[index];
    fishing.api.prepare(index,index%2?-1:1);
    assert.equal(fishing.api.fishOnScreen(),0,'При поклёвке рыба не видна');
    const selected=fishing.api.stats().id;
    for(let step=0;step<fps*6 && fishing.api.phase()==='nibble';step++) fishing.step(1000/fps);
    assert.equal(fishing.api.phase(),'bite',fish.name+': должна начаться поклёвка');
    assert.equal(fishing.api.stats().id,selected,'Рыба не должна заменяться при подсечке');
    fishing.api.paint(index);
    fishing.api.hookIt();
    if(fish.junk){ assert.equal(fishing.api.phase(),'catch'); continue; }
    assert.equal(fishing.api.fishOnScreen(),0,'При вываживании рыба под водой');
    const before=fishing.api.stats().remaining;
    fishing.api.reelTap(); const firstTap=fishing.api.stats().remaining;
    fishing.api.reelTap();
    assert.ok(firstTap<before);
    assert.equal(fishing.api.stats().remaining,firstTap,'Двойное событие касания не должно ускорять ловлю');
    for(let step=0;step<fps*55 && fishing.api.phase()==='fight';step++){
      const state=fishing.api.stats();
      if(!state.inRun && state.tension<30) fishing.api.reelTap();
      fishing.step(1000/fps);
      const after=fishing.api.stats();
      assert.ok(after.x>=22 && after.x<=(fps===30?320:390)-22,'Поплавок должен оставаться на экране');
    }
    assert.equal(fishing.api.phase(),'pulling',fish.name+': должна вылавливаться при спокойной ловле, '+fps+' кадров/с '+JSON.stringify(fishing.api.stats()));
    assert.ok(fishing.api.catchSize()>=fishing.api.shoreSize()*.99,'Улов не мельчает на выходе из воды');
    const initialSize=fishing.api.catchSize();
    assert.equal(fishing.api.fishOnScreen(),0,'До всплеска улов ещё скрыт');
    fishing.step(600);
    assert.equal(fishing.api.fishOnScreen(),1,'Рыба показывается из воды при подъёме');
    assert.ok(fishing.api.stats().elapsed>=species.profiles[fish.id].minFight*1000);
    for(let step=0;step<fps*3 && fishing.api.phase()==='pulling';step++) fishing.step(1000/fps);
    assert.equal(fishing.api.phase(),'catch',fish.name+': должен появиться улов');
    assert.ok(fishing.api.catchSize()>initialSize,'Поднятая рыба становится крупнее');
    assert.equal(fishing.elements.get('revealBehavior').textContent,species.profiles[fish.id].note);
  }
}
fishing.api.prepare(0); fishing.api.hookIt(); fishing.api.breakAtFinish(); fishing.step();
assert.equal(fishing.api.phase(),'miss','Разрыв лески важнее одновременной победы');
fishing.api.prepare(9); fishing.api.hookIt();
fishing.viewport(844,390); fishing.step();
assert.ok(fishing.api.stats().y>0 && fishing.api.stats().y<390,'При повороте телефона рыба остаётся в воде на экране');
fishing.viewport(320,568); fishing.step();
assert.ok(fishing.api.stats().x>=22 && fishing.api.stats().x<=298);
fishing.frame(16); fishing.api.prepare(0); fishing.api.hookIt();
const tensionBefore=fishing.api.stats().tension;
fishing.frame(1000);
assert.ok(tensionBefore-fishing.api.stats().tension>=16,'При редкой отрисовке леска должна ослабевать с той же скоростью');
let reference;
for(const frameMs of [1000,100,1000/60]){
  fishing.api.fixedFight();
  for(let step=0;step<Math.round(18000/frameMs);step++) fishing.step(frameMs);
  reference??=fishing.api.stats();
  assert.ok(Math.abs(fishing.api.stats().remaining-reference.remaining)<.01);
  assert.ok(Math.abs(fishing.api.stats().tension-reference.tension)<.01,'Рывки и отдых должны одинаково считаться при любом числе кадров');
}

// Проверяем обычное удержание с задержкой реакции в четверть секунды.
for(let i=0;i<species.fish.length;i++){
  if(species.fish[i].junk) continue;
  const down=()=>fishing.elements.get('actionBtn').listeners.touchstart({preventDefault(){}});
  const up=()=>fishing.elements.get('actionBtn').listeners.touchend({preventDefault(){}});
  fishing.api.prepare(i); fishing.api.hookIt();
  fishing.vibrations.length=0;
  let pulledBack=false;
  for(let n=0;n<240 && fishing.api.phase()==='fight';n++){
    const a=fishing.api.stats();
    if(a.rest && a.holding) up();
    else if(!a.rest && !a.holding) down();
    for(let frame=0;frame<15 && fishing.api.phase()==='fight';frame++) fishing.step();
    if(fishing.api.stats().remaining>a.remaining) pulledBack=true;
  }
  assert.ok(pulledBack && fishing.vibrations.some(v=>Array.isArray(v)),species.fish[i].name);
  assert.equal(fishing.api.phase(),'pulling',JSON.stringify(fishing.api.stats()));
  assert.equal(fishing.elements.get('shore').hidden,true);
}
// Одним касанием подсекаем и тянем. До рывка успеваем отпустить палец.
fishing.api.prepare(4);
fishing.step(5100);
const button=fishing.elements.get('actionBtn');
const label=fishing.elements.get('actionText');
assert.equal(label.textContent,'Подсеки');
fishing.step(1600);
assert.ok(parseFloat(button.style['--time'])>0 && parseFloat(button.style['--time'])<100);
button.listeners.touchstart({preventDefault(){}});
const distance=fishing.api.stats().remaining;
fishing.step(600);
assert.ok(fishing.api.stats().remaining<distance);
assert.ok(fishing.api.crank()>0,'При удержании ручка вращается');
for(const [width,height] of [[320,568],[390,844],[568,320],[844,390],[1280,800]]){
  fishing.viewport(width,height);
  const start=fishing.api.motion(0);
  for(let n=1;n<=12;n++){
    const pose=fishing.api.motion(n*Math.PI/6);
    assert.deepEqual(pose.rod,start.rod,'Вращение ручки не двигает рукоять и вершинку');
    const delta=Math.hypot(pose.grip.x-start.grip.x,pose.grip.y-start.grip.y);
    assert.ok(n===12?delta<1e-6:delta>10,'Кисть описывает замкнутую дугу');
  }
}
fishing.viewport(390,844);
const untilRun=fishing.api.deadlines()[2]-fishing.time();
fishing.step(untilRun-450);
assert.match(fishing.elements.get('fightTip').textContent,/Скоро рывок/);
assert.equal(label.textContent,'Отпусти');
const warningState=fishing.api.stats();
const pausedAngle=fishing.api.crank();
fishing.step(400);
assert.ok(fishing.api.stats().tension<=warningState.tension);
assert.equal(fishing.api.stats().remaining,warningState.remaining);
fishing.step(200);
button.listeners.touchend({preventDefault(){}});
fishing.step();
assert.equal(label.textContent,'Жди');
assert.equal(fishing.api.stats().inRun,true);
assert.equal(fishing.api.crank(),pausedAngle,'Рывок рыбы не прокручивает ручку');
fishing.step(3200);
assert.equal(label.textContent,'Тяни');
assert.equal(fishing.api.crank(),pausedAngle,'На паузе ручка неподвижна');
button.listeners.touchstart({preventDefault(){}});
fishing.step(250);
button.listeners.touchend({preventDefault(){}});
const released=fishing.api.crank();
assert.ok(released>pausedAngle,'Подмотка продолжается');
fishing.step(180);
assert.equal(fishing.api.crank(),released,'При отпускании ручка останавливается сразу');
fishing.api.toReady();
fishing.elements.get('vibrate').listeners.click();
fishing.vibrations.length=0;
fishing.api.fixedFight(); fishing.step(2500);
assert.ok(fishing.vibrations.every(v=>v===0));
fishing.elements.get('actionBtn').listeners.touchstart({preventDefault(){}});
fishing.visibility(true,fishing.time());
assert.equal(fishing.api.stats().holding,false);
fishing.visibility(false,fishing.time()+5000);
const saved={fishingM2:'1',fishingR2:'62',fishingLog1:'bad'};
const play=()=>loadGame('games/fishing.html','{logbook,pickFish,startCharge,phase:()=>phase,catchOne(junk=false){currentFish=mkFish(junk?FISH.find(f=>f.junk):FISH[9]);doCatch();}}',saved);
const trip=play();
const starter=loadGame('games/fishing.html','{logbook}',{fishingM2:'1',fishingLog1:JSON.stringify([
  {id:'gold',time:1,bait:'fly',g:480}
])});
starter.elements.get('kitchenBtn').listeners.click();
assert.equal(starter.elements.get('kTip').textContent,'Карась от мишки','Золотая не попадает на кухню');
assert.equal(starter.api.logbook.goldEntries().length,1);
const click=id=>trip.elements.get(id).listeners.click({});
const types=new Set();
for(const bait of fishing.api.baits.baits){
  const pool=fishing.api.baits.targets(bait.id);
  assert.ok(pool.length>=4 && pool.length<16);
  let gold=0;
  for(let i=0;i<10000;i++){
    const f=fishing.api.baits.choose(bait.id,'',()=>i/10000);
    if(f.id==='gold') gold++;
    if(f.junk) continue;
    assert.ok(pool.includes(f));
    types.add(f.id);
  }
  const rates={worm:3,bread:8,corn:5,fly:10,minnow:1,meat:1,spoon:5,shrimp:6,hopper:8,plug:4,peas:6,cherry:9};
  assert.equal(gold,100*rates[bait.id]);
  assert.equal(fishing.api.baits.choose(bait.id,'',()=>.99,19).id==='gold',false);
  assert.equal(fishing.api.baits.choose(bait.id,'',()=>.99,20).id,'gold');
}
assert.equal(types.size,22);
click('baitBtn');
const corn=trip.elements.get('baitList').children.find(b=>b.value==='corn');
corn.listeners.click();
assert.match(trip.elements.get('targets').textContent,/Карп/);
click('closePanel');
assert.equal(trip.api.logbook.bait.id,'worm');
click('baitBtn'); corn.listeners.click(); click('attach');
assert.equal(trip.api.logbook.bait.id,'corn');
assert.equal(trip.api.pickFish().id==='pike',false);
trip.api.startCharge();
trip.elements.get('actionBtn').listeners.touchcancel();
assert.equal(trip.api.phase(),'ready');
trip.api.catchOne();
assert.equal(trip.elements.get('cookCatch').hidden,false,'Свежую рыбу можно приготовить');
click('showCatches');
assert.equal(trip.elements.get('entries').children.length,1);
click('species');
assert.equal(trip.elements.get('entries').children.length,16);
trip.api.catchOne(true);
assert.equal(trip.elements.get('cookCatch').hidden,true,'Сапог не попадает на кухню');
assert.equal(JSON.parse(saved.fishingLog1).length,1);
const next=play();
assert.equal(next.api.logbook.bait.id,'corn');
next.elements.get('journalBtn').listeners.click();
assert.match(next.elements.get('entries').children[0].children[0].children[1].children[1].textContent,/Кукуруза/);
assert.equal(next.elements.get('vRecord').textContent,62);
const meal=next.elements.get('entries').children[0].children[0].children[1].children[3];
assert.match(meal['aria-label'],/Приготовить: Карп/);
const logBefore=saved.fishingLog1;
meal.listeners.click({preventDefault(){}});
assert.equal(next.elements.get('kitchen').open,true);
assert.match(next.elements.get('kFish')['aria-label'],/^Карп/);
assert.equal(next.elements.get('kSpeak').hidden,true);
next.elements.get('kTools').children[0].listeners.click();
const salt=next.elements.get('kSpices').children[0];
salt.listeners.click({}); salt.listeners.click({});
assert.equal(salt.dataset.amount,'2','Повторное нажатие добавляет вторую порцию');
next.elements.get('kUndo').listeners.click();
assert.equal(salt.dataset.amount,'1','Отмена убирает одну порцию');
next.elements.get('kNext').listeners.click();
assert.equal(next.elements.get('kNext').disabled,true);
assert.ok([...next.timers.values()].some(t=>t.repeat));
next.elements.get('kExit').listeners.click();
next.elements.get('kitchen').listeners.close();
assert.ok(![...next.timers.values()].some(t=>t.repeat || t.ms===3000),'Выход отменяет жарку и звук');
assert.equal(next.elements.get('kitchen').open,false);
assert.equal(saved.fishingLog1,logBefore,'Кухня не списывает рыбу из журнала');
next.elements.get('kitchenBtn').listeners.click();
assert.match(next.elements.get('kTip').textContent,/^Карп/,'С кухни открывается последняя обычная рыба');
for(let i=0;i<20;i++) next.api.logbook.countBite('perch');
const lucky=play().api;
assert.equal(lucky.pickFish().id,'gold','Серия сохраняется после перезапуска');
lucky.logbook.countBite('gold');
assert.equal(lucky.logbook.streak,0);
lucky.logbook.add({id:'gold',weight:.33});
const time=lucky.logbook.latest.time;
assert.ok(lucky.logbook.decide(time,'tank'));
assert.equal(next.api.logbook.decide(time,'ice'),false,'Нельзя отпустить уже поселённую рыбку');
assert.equal(play().api.logbook.goldEntries()[0].choice,'tank');
const gifts=fishing.api.baits.baits.filter(b=>b.unlock);
assert.equal(gifts.length,6);
const journal=JSON.parse(saved.fishingLog1);
gifts.forEach((b,i)=>journal.push({id:'gold',time:100+i,g:400,bait:'fly'}));
saved.fishingLog1=JSON.stringify(journal);
for(const [i,gift] of gifts.entries()){
  const book=play().api.logbook;
  assert.equal(book.available().length,6+i);
  assert.ok(!book.available().some(b=>fishing.api.baits.targets(b.id).some(f=>f.id===gift.unlock)));
  if(i) assert.equal(book.decide(100+i,gifts[0].id),false);
  assert.ok(book.decide(100+i,gift.id));
  assert.equal(book.decide(100+i,'tank'),false);
  const reopened=play();
  assert.equal(reopened.api.logbook.bait.id,gift.id);
  assert.equal(reopened.elements.get('baitList').children.length,7+i);
  assert.equal(fishing.api.baits.targets(gift.id)[0].id,gift.unlock);
  reopened.elements.get('journalBtn').listeners.click();
  reopened.elements.get('species').listeners.click();
  assert.equal(reopened.elements.get('entries').children.length,17+i);
}
console.log('Проверены наживки, журнал, отмена и повторное открытие игры.');
const race = loadGame('games/car-runner.html', `{
  startEngine, stopEngine,
  mute(value) { muted=value; },
  engine() { return engine; }
}`);
race.api.startEngine();
race.api.mute(true);
race.api.stopEngine();
assert.equal(race.api.engine(), null);
assert.ok(race.oscillators.every(o => o.stopped === 1 && o.disconnected === 1), 'Выключение звука должно останавливать оба генератора мотора');
race.api.mute(false);
race.api.startEngine();
assert.equal(race.oscillators.length, 4);
for (const {fn} of race.timers.values()) fn();
assert.ok(race.oscillators.slice(2).every(o => o.stopped === 0), 'Предыдущий мотор не должен выключать новый');
race.api.stopEngine();
race.api.stopEngine();
assert.ok(race.oscillators.every(o => o.stopped === 1));
race.api.startEngine();
race.visibility(true, 10000);
assert.equal(race.api.engine(), null, 'Мотор должен выключаться при уходе из игры');
race.visibility(false, 70000);
const ttt = loadGame('games/tictactoe.html', '{loadTTT, board:()=>board}', {
  bear_ttt: JSON.stringify({board:['X','','','','','','','',''], mode:'bot', myMark:'X', currentMark:'X', myTurn:false})
});
assert.equal(ttt.api.loadTTT(), true);
const botTurn = [...ttt.timers.values()].find(t => t.fn.name === 'botMove');
assert.ok(botTurn, 'После восстановления партии компьютер должен продолжать прерванный ход');
botTurn.fn();
assert.ok(ttt.api.board().includes('O'));
console.log('Проверены 22 рыбы при 30, 60 и 120 кадрах/с: поклёвки, вываживание, рисунки, границы экрана, пауза и разрыв лески. Проверены мотор и синтаксис всех страниц.');
