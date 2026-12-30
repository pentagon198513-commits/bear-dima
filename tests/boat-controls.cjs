const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const script = new vm.Script(fs.readFileSync(require.resolve('../games/boat-controls.js'), 'utf8'));

function setup(options = {}){
  const window = new EventTarget(), document = new EventTarget();
  const timers = new Set(), messages = [], buttons = {};
  window.setTimeout = fn => timers.add(fn) && fn; // Время ожидания прокручиваем вручную.
  window.clearTimeout = fn => timers.delete(fn);
  const root = {querySelector(selector){
    const button = new EventTarget();
    button.classList = {toggle(name,on){ button[name] = on; }};
    button.setAttribute = (name,value) => { button[name] = value; };
    button.setPointerCapture = id => { button.capture = id; };
    button.getBoundingClientRect = () => ({left:0,top:0,width:60,height:60});
    buttons[selector.slice('#helm'.length)] = button;
    return button;
  }};
  script.runInNewContext({window,document}); // Загружаем обычный скрипт без разметки игры.
  const boat = window.BoatControls.create({root,notify:text => messages.push(text),...options});
  function send(target,type,data){
    target.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),data));
  }
  const key = (code,type='keydown') => send(window,type,{code});
  const pointer = (name,pointerId,type='pointerdown') => send(buttons[name],type,{pointerId,button:0});
  const click = () => send(buttons.Tilt,'click');
  const orient = (gamma,beta=0) => send(window,'deviceorientation',{gamma,beta});
  return {...boat,window,document,buttons,messages,timers,send,key,pointer,click,orient};
}

test('Отпускание газа в меню и повторное нажатие после паузы',()=>{
  const {document,enable,state,key,update}=setup();
  enable(true);
  key('ArrowUp');update(1);
  const speed=state.speed;
  document.querySelector=()=>true;
  key('ArrowUp','keyup');
  key('ArrowRight');
  document.querySelector=()=>null;
  update(.1);
  assert.ok(state.speed<speed);
  assert.equal(state.steer,0);
});

test('Кубок и погони: управление, финиш, поражение и повторный старт',()=>{
  const raceCode=new vm.Script(fs.readFileSync(require.resolve('../games/lake-race.js'),'utf8'));
  for(const kmh of [30,50,70,85]){
    const base=kmh/3.6;
    const {window,enable,state,key,update,release}=setup({
      maxSpeed:()=>base*(race.penalty?.6:race.boost?1.52:1),course:()=>true
    });
    raceCode.runInNewContext({window});
    enable(true);
    const results=[];
    const race=window.LakeRace.create({state,sound:()=>null,haptic(){},notify(){},play(){},
      finish:(win,count,cause)=>results.push({win,count,cause})});
    for(const mode of ['прямо','день','ночь','стоянка',0,1,2,3,4,5]){
      release();
      Object.assign(state,{x:0,z:0,heading:0});
      race.start(mode==='ночь',typeof mode==='number'?mode:-1);
      results.length=0;
      race.tick(.08,base);
      assert.equal(race.time,0);
      assert.ok(race.gateZ(race.course.total-1)>1300);
      key('ArrowUp');
      let held='';
      for(let i=0;i<5000&&!results.length;i++){
        if(mode==='стоянка'&&i===12)key('ArrowUp','keyup');
        if(race.course.kind==='race'&&!race.cooldown&&!race.boost)race.turbo();
        const dx=race.gateX(race.next)-state.x-Math.sin(state.heading)*state.speed*.7;
        const next=mode==='прямо'||Math.abs(dx)<1?'':dx<0?'ArrowLeft':'ArrowRight';
        if(held!==next){
          if(held)key(held,'keyup');
          if(next)key(next);
          held=next;
        }
        update(.08);race.tick(.08,base);
      }
      race.tick(.08,base);
      assert.equal(results.length,1);
      const win=mode!=='стоянка'&&mode!=='прямо';
      assert.equal(results[0].win,win,kmh+' км/ч: '+mode+' '+JSON.stringify(results[0]));
      if(win)assert.ok(results[0].count>=race.course.goal);
    }
  }
});

test('Кубок: нельзя открыть финал в обход этапов, сохраняется лучшее время',()=>{
  const window={},storage=new Map();
  const localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
  vm.runInNewContext(fs.readFileSync(require.resolve('../games/lake-race.js'),'utf8'),{window,localStorage});
  const cup=window.LakeRace;
  assert.equal(cup.save(5,20),undefined);
  for(let i=0;i<6;i++)cup.save(i,120);
  cup.save(1,130);cup.save(0,100);
  assert.deepEqual([...cup.records()],[100,120,120,120,120,120]);
});

test('На стоянке вращается руль, но не корпус. Разгон, выбег и задний ход', () => {
  const {state,enable,key,update,stop,buttons} = setup();
  const initial = {x:0,z:30,heading:0,speed:0,steer:0,tilt:false};
  key('KeyW');
  update(1);
  enable(true);
  update(1);
  assert.deepEqual({...state},initial); // Нажатия до включения не запоминаются.
  key('ArrowRight');
  update(1);
  assert.ok(state.steer > .95 && state.heading === 0 && state.x === 0 && state.z === 30);
  stop();
  key('KeyW');
  for (let i=0;i<3;i++) update(1);
  assert.equal(state.speed,14);
  assert.ok(state.x === 0 && state.z < 6);
  key('KeyW','keyup');
  update(.2);
  assert.ok(state.speed > 0 && state.speed < 14);
  key('ArrowDown');
  update(.5);
  assert.ok(state.speed > 0 && state.speed < 10);
  update(1);
  assert.ok(state.speed < 0);
  const {x,z,heading} = state;
  enable(false);
  assert.equal(buttons.Brake.pressed,false);
  update(1);
  assert.deepEqual({...state},{...initial,x,z,heading});
});

test('Плавная дуга, обратный поворот кормой и короткий выбег', () => {
  for(const fps of [20,60,120]){
    const {state,enable,key,update} = setup();
    enable(true);
    state.speed=14;
    key('KeyW'); key('KeyD');
    for(let i=0;i<fps;i++) update(1/fps);
    assert.ok(state.heading>.36 && state.heading<.41);
    key('KeyD','keyup'); key('KeyW','keyup');
    const course=state.heading;
    for(let i=0;i<fps*2;i++) update(1/fps);
    assert.equal(state.speed,0);
    assert.ok(state.heading-course<.06);
    const stopped=state.heading;
    key('KeyD'); key('KeyS');
    update(1);
    assert.ok(state.heading<stopped);
  }
});

test('Палец сошёл с кнопки или отпущен вне панели', () => {
  const {enable,buttons,pointer,send,window} = setup();
  enable(true);
  pointer('Right',1); pointer('Gas',2);
  send(buttons.Right,'pointermove',{pointerId:1,buttons:1,clientX:32,clientY:31});
  assert.equal(buttons.Right.pressed,true);
  send(buttons.Right,'pointermove',{pointerId:1,buttons:1,clientX:30,clientY:90});
  assert.equal(buttons.Right.pressed,false);
  assert.equal(buttons.Gas.pressed,true);
  send(window,'pointerup',{pointerId:2});
  assert.equal(buttons.Gas.pressed,false);
  pointer('Left',3);
  send(window,'pointercancel',{pointerId:3});
  assert.equal(buttons.Left.pressed,false);
});

test('Несколько пальцев, клавиши и потеря фокуса', () => {
  const {enable,buttons,pointer,key,update,state,send,window,document} = setup();
  enable(true);
  pointer('Gas',1);
  pointer('Left',2);
  pointer('Gas',3);
  assert.equal(buttons.Gas.capture,3);
  pointer('Gas',1,'pointerup');
  update(.5);
  assert.ok(state.speed > 0 && state.x < 0 && state.z < 30);
  key('ArrowUp');
  pointer('Gas',3,'pointercancel');
  assert.equal(buttons.Gas.pressed,true);
  pointer('Left',2,'lostpointercapture');
  assert.equal(buttons.Left.pressed,false);
  send(window,'blur');
  update(.5);
  assert.equal(state.speed,0);
  assert.equal(state.steer,0);
  assert.equal(buttons.Gas.pressed,false);
  key('KeyS');
  update(.5);
  assert.ok(state.speed < 0);
  document.hidden = true;
  send(document,'visibilitychange');
  assert.equal(state.speed,0);
});

test('Граница озера и выход задним ходом от препятствия', () => {
  const {enable,state,key,update} = setup({limit:32,blocked:(x,z) => z <= 28 && z >= 27.8});
  enable(true);
  key('KeyW');
  update(1);
  assert.ok(state.z > 28 && state.z < 28.1); // Даже длинный кадр не пропускает стенку.
  key('KeyW','keyup');
  key('KeyS');
  update(1);
  update(1);
  assert.ok(state.z > 31.9 && Math.hypot(state.x,state.z) <= 32);
  key('KeyS','keyup');
  key('KeyW');
  update(.5);
  assert.ok(state.z < 32);
});

test('Прямой подход к круглому берегу не разворачивает и не сносит катер', () => {
  const {enable,state,key,update} = setup({limit:50});
  enable(true);
  Object.assign(state,{x:30,z:40,heading:Math.atan2(30,-40)});
  key('KeyW');
  update(1);
  assert.ok(Math.hypot(state.x-30,state.z-40) < 1e-8);
  assert.equal(state.speed,0);
  key('KeyD');
  update(.5);
  assert.ok(state.x < 30 && Math.hypot(state.x,state.z) <= 50.000001);
});

test('Скольжение вдоль стены и плавная остановка', () => {
  const {enable,state,key,update} = setup({blocked:x => x > 1});
  enable(true);
  state.heading = Math.PI / 4;
  key('KeyW');
  update(1);
  assert.ok(state.x > .95 && state.x <= 1 && state.z < 28);
  key('KeyW','keyup');
  update(1);
  update(1);
  assert.equal(state.speed,0);
});

test('Наклон: калибровка, поворот экрана, отключение', () => {
  const {enable,state,click,orient,update,buttons,window} = setup();
  window.DeviceOrientationEvent = {};
  enable(true);
  click();
  orient(17);
  update(.2);
  assert.equal(state.heading,0);
  assert.equal(buttons.Tilt['aria-pressed'],'true');
  orient(37);
  update(.2);
  assert.ok(state.steer > .4 && state.steer < .5);
  window.screen = {orientation:{angle:90}};
  orient(37,20);
  update(1);
  assert.equal(state.steer,0);
  orient(37,0);
  update(.2);
  assert.ok(state.steer < -.4 && state.steer > -.5);
  click();
  orient(30);
  assert.equal(state.tilt,false);
  assert.equal(buttons.Tilt['aria-pressed'],'false');
});

test('Нет датчика, нет данных, отказ или позднее разрешение', async () => {
  const {enable,state,click,orient,window,messages,timers,key,update} = setup();
  enable(true);
  click();
  window.DeviceOrientationEvent = {};
  click();
  orient(null);
  for (const expire of timers) expire(); // Датчик есть, но не прислал чисел.
  window.DeviceOrientationEvent.requestPermission = async () => 'denied';
  click();
  await new Promise(setImmediate);
  assert.equal(messages.length,3);
  let resolve;
  window.DeviceOrientationEvent.requestPermission = () => new Promise(done => { resolve = done; });
  click();
  enable(false);
  enable(true);
  resolve('granted');
  await new Promise(setImmediate);
  orient(5);
  assert.equal(state.tilt,false);
  assert.equal(timers.size,0);
  key('KeyD');
  update(.3);
  assert.ok(state.steer > 0); // Обычное управление не зависит от датчика.
});
