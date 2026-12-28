window.FishingHook = {
  create(read) {
    const baitArt = new Image(), giftBait = new Image(), lureArt = new Image(); // Три набора рисунков.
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
      meat:   [5, 90, 90, 32, .15], // Центр кусочка.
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

    function paint(state, x, y, t) {
      const {ctx, W, H, waterTime, phase, castPower, activeLure, logbook, floatTargetX} = state; // Снимок кадра.
      const lure = activeLure(); // Лодочная снасть имеет приоритет.
      const item = lure ? (lure.index<3 ? spoons : plugs) : baits[logbook.bait.id]; // Опора рисунка.
      const [slot, ax, ay, width, tilt, builtIn] = item; // Размер задан до масштабирования.
      const image = lure ? lureArt : slot<6 ? baitArt : giftBait; // У подарков свой набор.
      const cell = lure ? 256 : 192, index = lure ? lure.index : slot%6; // В каждой строке три ячейки.
      const loaded = image.naturalWidth>0; // До загрузки показываем пустой крючок.
      const hook = !builtIn || !loaded; // У блёсен и воблеров крючки уже есть.
      const power = phase==='ready' ? 0 : castPower/100; // Прошлый бросок не влияет на покой.
      const flight = Math.sin(Math.PI*t); // В начале и конце полёта отклонение равно нулю.
      const turn = t ? Math.atan2(floatTargetX-x, H*.12)*flight : 0; // Хвост отстаёт по ходу движения.
      const size = Math.max(.8, Math.min(1.22, W/390, H/520))*(1-(.24+.48*state.castDepth)*t); // Вдали наживка меньше.
      ctx.save(); // Не меняем параметры остальной сцены.
      ctx.translate(x, y); ctx.scale(size, size); // Начало координат в узле.
      ctx.rotate(swing(waterTime, power)*(1-t) + turn); // Поворот вокруг ушка.
      ctx.lineCap = ctx.lineJoin = 'round'; // Скруглённая проволока.
      if (hook) steel(ctx, false); // Задняя часть крючка.
      if (loaded) {
        ctx.save(); // Вращаем рисунок вокруг точки крепления.
        if (hook) ctx.translate(-7, 20); // Насаживаем на загиб.
        ctx.rotate(tilt + (builtIn ? .08 : .035)*Math.sin(waterTime*3+9*t)); // Лёгкое покачивание.
        ctx.drawImage(image, index%3*cell, Math.floor(index/3)*cell, cell, cell,
          -ax*width/cell, -ay*width/cell, width, width); // Центр кольца всегда на леске.
        ctx.restore(); // Возвращаемся к ушку.
      }
      if (hook) steel(ctx, true); // Жало видно поверх наживки.
      ctx.fillStyle = '#263738'; ctx.fillRect(-1.5, -2, 3, 3); // Затянутый узел у кольца.
      ctx.fillStyle = '#f0f3db'; ctx.fillRect(-1.5, -1.5, 3, .9); // Светлая обмотка.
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

    return {drawBait, drawCastBait, baitPosition}; // Только три точки входа.
  }
};
