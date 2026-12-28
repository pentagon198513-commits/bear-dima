window.FishingHook = {
  create(read) {
    const baitArt = new Image(), giftBait = new Image(), lureArt = new Image(); // Три набора рисунков.
    for(const [image,group] of [[baitArt,'regular'],[giftBait,'gift'],[lureArt,'lure']]){
      image.onerror=()=>document.documentElement.classList.add('missing-'+group);
    }
    baitArt.src = 'baits.webp'; // Обычная наживка.
    giftBait.src = 'gift-baits.webp'; // Подарки из журнала.
    lureArt.src = 'boat-lures.webp'; // Снасти с лодки.

    // Ячейка, место прокола или кольцо в пикселях ячейки, ширина, наклон и наличие своего крючка.
    const baits = {
      worm:   [0, 100, 92, 40, -.22], // Середина изгиба.
      bread:  [1, 94, 98, 31, .12], // Мякиш.
      corn:   [2, 92, 103, 27, -.16], // Стык зёрен.
      fly:    [3, 80, 90, 29, -.25], // Тельце под крыльями.
      minnow: [4, 43, 95, 47, .68], // За головой.
      meat:   [5, 92, 83, 46, .12], // Прокол чуть выше середины кусочка.
      spoon:  [6, 175, 37, 46, -.86, true], // Верхнее кольцо блесны.
      shrimp: [7, 100, 62, 38, -.2], // Спинка креветки.
      hopper: [8, 77, 95, 38, .36], // Сразу за головой.
      plug:   [9, 24, 110, 53, 1.14, true], // Петля над лопастью.
      peas:   [10, 96, 101, 34, -.38], // Средняя горошина.
      cherry: [11, 94, 111, 32, .13] // Между ягодами.
    };
    const spoons = [0, 215, 33, 54, -.73, true]; // Лодочные блёсны висят по диагонали ячейки.
    const plugs = [3, 228, 107, 57, -1.16, true]; // Нос лодочного воблера справа.

    function swing(time, power) {
      return .085*Math.sin(time*2) + power*(.32 + .09*Math.sin(time*4)); // Отставание при замахе.
    }

    function suspended(tip, {H, waterTime, phase, castPower}) {
      const length = Math.min(H*.14, 96); // На низком экране леска короче.
      const angle = swing(waterTime, phase==='ready' ? 0 : castPower/100); // Длина при раскачивании не меняется.
      return {x:tip.x-length*Math.sin(angle), y:tip.y+length*Math.cos(angle)}; // Узел на конце лески.
    }

    function baitPosition() {
      const state = read(); // При отпускании фаза уже может смениться.
      return suspended(state.getRodTip(), state); // Та же точка, что в кадре.
    }

    function steel(ctx, point) {
      ctx.beginPath(); // Загиб прячется за наживкой, жало выходит перед ней.
      if (point) {
        ctx.moveTo(-14, 17); ctx.quadraticCurveTo(-14, 13, -13, 11); // Загнутое внутрь остриё.
        ctx.lineTo(-12, 13.5); // Бородка.
      } else {
        ctx.arc(0, 2.4, 2.4, 0, Math.PI*2); // Ушко.
        ctx.moveTo(0, 4.8); ctx.lineTo(0, 17); // Цевьё.
        ctx.arc(-7, 17, 7, 0, Math.PI); // Загиб.
      }
      ctx.strokeStyle = '#14262c'; ctx.lineWidth = point ? 1.8 : 2.9; ctx.stroke(); // Тёмная кромка.
      ctx.strokeStyle = '#e3eff2'; ctx.lineWidth = point ? .55 : .85; ctx.stroke(); // Отблеск стали.
    }

    // Пока рисунок загружается или недоступен, показываем саму наживку, а не голый крючок.
    function backup(ctx,id,lure){
      if(id==='meat'){
        ctx.fillStyle='#be302e';ctx.strokeStyle='#7d1b16';ctx.lineWidth=1.5;
        ctx.fillRect(-13,-10,26,23);ctx.strokeRect(-13,-10,26,23);
        ctx.lineWidth=2;ctx.strokeStyle='#ffd2bc';ctx.beginPath();
        ctx.moveTo(-12,-5);ctx.lineTo(-2,1);ctx.lineTo(3,12);
        ctx.moveTo(-2,1);ctx.lineTo(8,-9);ctx.stroke();
      }else if(id==='plug'||id==='spoon'){
        const color=lure?['#bedde6','#f4bd45','#d94230'][lure.index%3]:'#52aac9';
        ctx.fillStyle=color;ctx.strokeStyle='#143340';ctx.lineWidth=1.5;
        ctx.beginPath();ctx.ellipse(0,17,id==='plug'?6:8,17,0,0,Math.PI*2);ctx.fill();ctx.stroke();
        ctx.beginPath();ctx.moveTo(0,34);ctx.arc(-4,38,4,0,Math.PI);ctx.stroke();
        ctx.fillStyle='#fff';ctx.fillRect(-3,6,2,14);
      }else{
        const bait=FishingBait.baits.find(b=>b.id===id);
        ctx.font='25px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.fillText(bait.icon,0,0);
      }
    }

    function drawRig(ctx,bait,lure,time){
      const item = lure ? (lure.index<3 ? spoons : plugs) : baits[bait.id];
      const [slot, ax, ay, width, tilt, builtIn] = item; // Размер задан до масштабирования.
      const image = lure ? lureArt : slot<6 ? baitArt : giftBait; // У подарков свой набор.
      const index = lure ? lure.index : slot%6;
      ctx.lineCap=ctx.lineJoin='round';
      if(!builtIn) steel(ctx,false);
      ctx.save();
      if(!builtIn) ctx.translate(-7,21);
      if(image.naturalWidth && image.naturalHeight){
        const w=image.naturalWidth/3,h=image.naturalHeight/2,cell=lure?256:192;
        ctx.rotate(tilt+(builtIn ? .08 : .035)*Math.sin(time));
        ctx.drawImage(image,index%3*w,Math.floor(index/3)*h,w,h,-ax*width/cell,-ay*width/cell,width,width);
      }else backup(ctx,lure?(index<3?'spoon':'plug'):bait.id,lure);
      ctx.restore();
      if(!builtIn) steel(ctx,true);
      ctx.fillStyle='#263738';ctx.fillRect(-1.5,-2,3,3);
      ctx.fillStyle='#f0f3db';ctx.fillRect(-1.5,-1.5,3,.9);
    }

    let preview;
    function drawSample(canvas,bait){
      preview={canvas,bait};
      const ctx=canvas.getContext('2d');
      ctx.clearRect(0,0,180,180);
      ctx.save();
      const builtIn=baits[bait.id][5];
      ctx.translate(builtIn?90:108,22);
      ctx.scale(builtIn?2.45:3.4,builtIn?2.45:3.4);
      ctx.fillStyle='#395868';ctx.fillRect(-.52,-8,1.04,8);
      drawRig(ctx,bait,null,0);
      ctx.restore();
    }
    for(const image of [baitArt,giftBait]){
      image.onload=()=>{if(preview) drawSample(preview.canvas,preview.bait);};
    }

    function paint(state, x, y, t) {
      const {ctx, W, H, waterTime, phase, castPower, activeLure, logbook, floatTargetX} = state;
      const power = phase==='ready' ? 0 : castPower/100; // Прошлый бросок не влияет на покой.
      const flight = Math.sin(Math.PI*t); // В начале и конце полёта отклонение равно нулю.
      const turn = t ? Math.atan2(floatTargetX-x, H*.12)*flight : 0; // Хвост отстаёт по ходу движения.
      const size = Math.max(.94, Math.min(1.22, W/390, H/520))*(1-(.24+.48*state.castDepth)*t);
      ctx.save(); // Не меняем параметры остальной сцены.
      ctx.translate(x, y); ctx.scale(size, size); // Начало координат в узле.
      ctx.rotate(swing(waterTime, power)*(1-t) + turn); // Поворот вокруг ушка.
      drawRig(ctx,logbook.bait,activeLure(),waterTime*3+9*t);
      ctx.restore(); // Восстанавливаем масштаб сцены.
    }

    function drawBait() {
      const state = read(); // Одна выборка на кадр.
      const {ctx, getRodTip, phase, strokeFilament} = state; // Актуальная снасть.
      if (phase!=='ready' && phase!=='charging') return; // В полёте леску рисует игра.
      const tip = getRodTip(); // Центр последнего кольца удилища.
      const {x,y} = suspended(tip, state); // Конец лески.
      ctx.save(); // Сохраняем цвет и толщину линий.
      ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.lineTo(x, y); // Натянутая леска.
      strokeFilament(1.1); ctx.restore(); // Такое же покрытие, как в полёте.
      state.drawAirFloat(tip.x*.48+x*.52,tip.y*.48+y*.52,Math.atan2(tip.x-x,y-tip.y),.85);
      paint(state, x, y, 0); // Наживка под кончиком удилища.
    }

    function drawCastBait(x, y, t) {
      const state = read(); // Полёт использует текущие размеры экрана.
      paint(state, x, y, Math.max(0, Math.min(1, t))); // Леску до узла проводит основная игра.
    }

    return {drawBait, drawCastBait, baitPosition, drawSample};
  }
};
