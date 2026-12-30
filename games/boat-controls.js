(function(){ // Не добавляем в окно ничего, кроме управления катером.
  'use strict';
  const keys = new Map([ // Физические клавиши работают и при русской раскладке.
    ['ArrowLeft','Left'], ['KeyA','Left'],
    ['ArrowRight','Right'], ['KeyD','Right'],
    ['ArrowUp','Gas'], ['KeyW','Gas'],
    ['ArrowDown','Brake'], ['KeyS','Brake']
  ]);
  const clamp = (x, bound) => Math.max(-bound, Math.min(bound, x)); // Ограничение в обе стороны.

  function create({root, limit = Infinity, blocked = () => false, notify = () => {},maxSpeed = () => 14,course = () => false}){
    const state = {x:0, z:30, heading:0, speed:0, steer:0, tilt:false};
    const buttons = {}; // Кнопки только из переданной панели.
    const held = {}; // У каждой кнопки свой набор пальцев и клавиш.
    let enabled = false; // Игра сама разрешает управление.
    let tiltInput = 0, neutral = null, angle = null; // Поправка руля и исходное положение телефона.
    let tiltRequest = 0, waiting = false, timer; // Защита от запоздалого ответа на запрос доступа.

    function paint(action){
      const active = action === 'Tilt' && state.tilt; // Наклон остаётся выбранным после отпускания.
      buttons[action].classList.toggle('pressed', active || held[action].size > 0);
    }

    function resetTilt(){
      tiltRequest++; // Даже после повторного включения старый запрос уже не действует.
      waiting = state.tilt = false;
      neutral = null; // Следующее включение начнётся с новой калибровки.
      tiltInput = 0;
      window.clearTimeout(timer);
      window.removeEventListener('deviceorientation', orient);
      buttons.Tilt.setAttribute('aria-pressed', 'false');
      paint('Tilt');
    }

    function orient(event){
      const rotation = (window.screen?.orientation?.angle ?? window.orientation ?? 0) % 360;
      const side = Math.abs(rotation) === 90 || Math.abs(rotation) === 270;
      const raw = side ? event.beta : event.gamma; // В альбомном положении меняется ось.
      if (!Number.isFinite(raw)) return; // Пустые показания не считаются калибровкой.
      const value = [180,-180,270,-90].includes(rotation) ? -raw : raw;
      if (neutral === null || angle !== rotation){
        neutral = value; // Первое измерение после поворота экрана задаёт прямой курс.
        angle = rotation;
        window.clearTimeout(timer);
        waiting = false;
        state.tilt = true;
        buttons.Tilt.setAttribute('aria-pressed', 'true');
        paint('Tilt');
      }
      const delta = (value - neutral + 540) % 360 - 180; // Переход через границу углов.
      tiltInput = Math.sign(delta) * Math.min(1, Math.max(0, Math.abs(delta) - 3) / 22);
    }

    function noTilt(){
      resetTilt();
      notify('Наклон недоступен. Управляйте катером кнопками.');
    }

    async function toggleTilt(){
      if (!enabled) return;
      if (state.tilt || waiting) return resetTilt(); // Повторное нажатие отменяет и ожидание.
      const sensor = window.DeviceOrientationEvent;
      if (!sensor) return noTilt();
      const request = ++tiltRequest;
      waiting = true;
      try {
        // Система может разрешить запрос только прямо во время нажатия.
        const permission = sensor.requestPermission ? await sensor.requestPermission() : 'granted';
        if (request !== tiltRequest) return;
        if (permission !== 'granted') return noTilt();
        window.addEventListener('deviceorientation', orient);
        timer = window.setTimeout(noTilt, 2500); // На устройстве может не быть самого датчика.
      } catch {
        if (request === tiltRequest) noTilt();
      }
    }

    const directions=['Left','Right','Gas','Brake'];
    function releasePointer(event){
      for(const action of directions){
        if(held[action].delete(event.pointerId)) paint(action);
      }
    }
    // Убираем нажатие даже при отпускании за кнопкой и при потере захвата браузером.
    for (const name of ['pointerup','pointercancel']){
      window.addEventListener(name,releasePointer,true);
    }
    for (const action of [...directions,'Tilt']){
      const button = buttons[action] = root.querySelector('#helm' + action);
      const sources = held[action] = new Set();
      if(action==='Tilt') continue;
      button.addEventListener('contextmenu',event=>event.preventDefault());
      button.addEventListener('pointerdown', event => {
        if (!enabled || event.button !== 0) return;
        event.preventDefault();
        releasePointer(event);
        try {button.setPointerCapture?.(event.pointerId);} catch {return;}
        sources.add(event.pointerId);
        paint(action);
      });
      function release(event){
        if (sources.delete(event.pointerId)) paint(action); // Остальные пальцы продолжают управлять.
      }
      for (const name of ['pointerup','pointercancel','lostpointercapture']){
        button.addEventListener(name, release);
      }
      button.addEventListener('pointermove',event=>{
        if(!sources.has(event.pointerId)) return;
        const r=button.getBoundingClientRect();
        const dx=event.clientX-(r.left+r.width/2),dy=event.clientY-(r.top+r.height/2);
        if(event.buttons===0 || Math.hypot(dx,dy)>r.width/2+12) release(event);
      });
    }
    buttons.Tilt.addEventListener('click', toggleTilt);

    function keyboard(event){
      const code = event.code || (event.key.length === 1 ? 'Key' + event.key.toUpperCase() : event.key);
      const action = keys.get(code);
      if (!enabled || !action || (event.type==='keydown' && document.querySelector?.('dialog[open]'))) return;
      if (event.type === 'keydown'){
        if (event.ctrlKey || event.altKey || event.metaKey || event.target?.isContentEditable ||
            /^(INPUT|TEXTAREA|SELECT)$/.test(event.target?.tagName)) return;
        if (!event.repeat) held[action].add(code); // После потери фокуса ждём нового нажатия.
      } else if (!held[action].delete(code)) return;
      event.preventDefault();
      paint(action);
    }
    window.addEventListener('keydown', keyboard);
    window.addEventListener('keyup', keyboard);

    function release(){
      state.speed = state.steer = 0; // Координаты и направление сохраняются.
      for (const action of Object.keys(held)){
        held[action].clear();
        paint(action);
      }
    }
    function stop(){
      release();
      resetTilt();
    }
    function enable(on){
      enabled = Boolean(on);
      if (!enabled) stop();
    }
    window.addEventListener('blur', stop);
    window.addEventListener('pagehide', stop);
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
    stop(); // Снимаем подсветку и задаём начальное состояние переключателя.

    function move(distance){
      let x = state.x + Math.sin(state.heading) * distance;
      let z = state.z - Math.cos(state.heading) * distance;
      if(course()){
        state.x=clamp(x,14);
        state.z=Math.min(5,z);
        return true;
      }
      const radius = Math.hypot(x, z);
      if (radius > limit){ // На краю озера оставляем движение вдоль берега.
        x *= limit / radius;
        z *= limit / radius;
      }
      if (Math.hypot(x - state.x, z - state.z) < 1e-9) return false;
      if (blocked(x, z)){ // При косом ударе скользим по свободной оси внутри озера.
        if (Math.abs(x - state.x) > 1e-9 && Math.hypot(x, state.z) <= limit && !blocked(x, state.z)){
          z = state.z;
        } else if (Math.abs(z - state.z) > 1e-9 && Math.hypot(state.x, z) <= limit && !blocked(state.x, z)){
          x = state.x;
        } else return false;
      }
      state.x = x;
      state.z = z;
      return true;
    }

    function step(dt, target, turn){
      // Набираем угол плавно, а после отпускания быстрее возвращаем руль в центр.
      const rateSteer=turn && turn*state.steer>=0 ? 4.2 : 9;
      state.steer += (turn - state.steer) * (1 - Math.exp(-rateSteer * dt));
      if (!turn && Math.abs(state.steer) < .001) state.steer = 0;
      const speed = state.speed;
      const rate = !target ? 3.5+.7*Math.abs(speed) : speed * target < 0 ? 11 : target > 0 ? 6 : 4;
      state.speed += clamp(target - speed, rate * dt); // Торможение сильнее свободного хода.
      const distance = (speed + state.speed) * .5 * dt; // Путь по средней скорости за шаг.
      // На стоянке вращается только руль. Задний ход меняет направление дуги.
      state.heading += state.steer * distance * .62 / (3.4 + Math.abs(speed));
      if(course()){
        // У края трассы выравниваем нос постепенно, до упора в границу.
        const margin=14-Math.sign(state.heading*speed)*state.x;
        const bound=.52*Math.min(1,Math.max(0,margin/3));
        state.heading=clamp(state.heading,bound)*Math.exp(-dt*(turn?.4:2.4));
      }
      if (distance && !move(distance)) state.speed = 0;
    }

    function update(dt){
      if (!enabled || !Number.isFinite(dt) || dt <= 0) return;
      const target = held.Brake.size ? -5 : held.Gas.size ? maxSpeed() : 0;
      const turn = held.Left.size || held.Right.size
        ? Number(held.Right.size > 0) - Number(held.Left.size > 0) : tiltInput;
      const elapsed = Math.min(dt, 1); // После долгой паузы не перемещаемся сразу через всё озеро.
      const count = Math.ceil(elapsed * 120); // При полной скорости шаг короче 12 см.
      for (let i = 0; i < count; i++) step(elapsed / count, target, turn);
    }

    return {state, update, enable, stop, release};
  }
  window.BoatControls = {create};
})();
