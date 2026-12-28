(function () { // Не смешиваем внутренние настройки катера с остальной игрой.
  'use strict'; // Защищаемся от случайных глобальных переменных.

  const buffers = new WeakMap(); // При повторном включении используем прежний шум, пока жив контекст.

  function noiseBuffer(ctx) { // Готовим один запас шума для мотора и воды.
    if (buffers.has(ctx)) return buffers.get(ctx); // Не заполняем его заново при каждом старте.
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate); // Четыре секунды в одном канале.
    const data = buffer.getChannelData(0); // Записываем звук прямо в буфер.
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1; // Белый шум без внешних записей.
    buffers.set(ctx, buffer); // Не храним в этом запасе работающие узлы.
    return buffer; // Оба потока читают одни данные с разной скоростью.
  }

  function start(ctx) { // Собираем звуковую цепочку один раз на поездку.
    const now = ctx.currentTime; // Все источники запускаем по одним часам.
    const nodes = []; // При остановке отсоединим и источники, и фильтры.

    function connect(node, output) { // Запоминаем каждый новый узел.
      nodes.push(node); // Общий выход игры в список не попадает.
      node.connect(output); // Передаём звук или управляющий сигнал дальше.
      return node; // Позволяем настроить узел после подключения.
    }

    function gain(output, value) { // Задаём громкость отдельного слоя.
      const level = connect(ctx.createGain(), output); // Подключаем регулятор.
      level.gain.value = value; // Начальное значение задаём до запуска.
      return level; // На ходу громкость можно будет менять плавно.
    }

    function filter(output, type, hz) { // Отсекаем лишние частоты без резкого свиста.
      const band = connect(ctx.createBiquadFilter(), output); // Фильтруем до смешивания.
      band.type = type; // Оставляем верхнюю или нижнюю часть шума.
      band.frequency.value = hz; // Граница в герцах.
      band.Q.value = -3; // Не подчёркиваем частоты у самой границы.
      return band; // Границу можно двигать вместе с оборотами.
    }

    function noise(output, rate) { // Читаем шум по кругу без перезапуска на кадрах.
      const source = connect(ctx.createBufferSource(), output); // Создаём независимый поток.
      source.buffer = noiseBuffer(ctx); // Используем готовые случайные отсчёты.
      source.loop = true; // Фильтры продолжают работать и на стыке повторов.
      source.playbackRate.value = rate; // Разводим рисунки мотора и волн.
      return source; // Остановим поток вместе со всем катером.
    }

    const master = gain(ctx.destination, 0); // Начинаем с полной тишины.
    const motor = gain(master, 0); // На стоянке слышна только вода.
    const exhaust = gain(motor, .24); // Низкий рокот с пульсацией выхлопа.
    const rumble = filter(exhaust, 'lowpass', 240); // Убираем звон и треск.
    const engine = noise(rumble, 1); // Шероховатость работающего двигателя.
    const crank = connect(ctx.createOscillator(), gain(motor, .031)); // Едва слышимый звук вращения.
    const pulses = new Float32Array([0, .35, 1, .24, .54, .12, .17]); // Два чуть разных толчка за оборот.
    crank.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(pulses.length), pulses)); // Только низкие призвуки.
    crank.frequency.value = 20; // Начинаем с низких оборотов.
    crank.connect(gain(exhaust.gain, .18)); // Каждый толчок усиливает шум выхлопа.
    engine.connect(filter(gain(crank.frequency, 85), 'lowpass', 5)); // Слегка меняем обороты случайным образом.

    const water = gain(master, 0); // Вода звучит независимо от мотора.
    const foam = filter(water, 'lowpass', 750); // Смягчаем шипение пены.
    const waves = noise(filter(foam, 'highpass', 160), .89); // Освобождаем низкие частоты для двигателя.
    const sources = [engine, crank, waves]; // Только эти узлы сами производят звук.
    for (const source of sources) source.start(now); // Все работают непрерывно.
    master.gain.setTargetAtTime(1, now, .025); // Мягко открываем общий выход катера.

    function move(speed, steer) { // На каждом кадре меняем только параметры.
      const t = ctx.currentTime; // Волны не зависят от частоты кадров.
      const pace = Math.min(1, Math.abs(speed) / 14); // Задний ход тоже создаёт след.
      const turn = pace * Math.min(1, Math.abs(steer)); // На стоянке поворот не шумит.
      const load = Math.sqrt(pace); // На малом ходу обороты растут быстрее скорости.
      const swell = 1 + .21 * Math.sin(t * 2.3) + .12 * Math.sin(t * 5.17); // Неровный накат волн.
      crank.frequency.setTargetAtTime(20 + 33 * load - 2 * turn, t, .16); // Даём мотору время набрать обороты.
      rumble.frequency.setTargetAtTime(240 + 220 * load, t, .16); // На ходу рокот становится плотнее.
      motor.gain.setTargetAtTime(load, t, .09); // При сбросе газа плавно убираем двигатель.
      foam.frequency.setTargetAtTime(750 + 860 * pace + 220 * turn, t, .12); // На повороте больше брызг.
      water.gain.setTargetAtTime((.029 + .082 * pace + .035 * turn) * swell, t, .08); // Сохраняем тихий плеск у борта.
    }

    function release() { // Отсоединяем только собственные узлы катера.
      engine.onended = null; // Убираем ссылку на обработчик остановки.
      ctx.removeEventListener('statechange', onStateChange); // Больше не следим за паузой.
      for (const node of nodes) node.disconnect(); // Разрываем также связи с частотой и громкостью.
    }

    function onStateChange() { // На паузе звуковые часы могут остановиться до конца затухания.
      if (ctx.state !== 'running') release(); // Не ждём возобновления звука для отключения.
    }

    function fade() { // Завершаем поездку без резкого обрыва волны.
      const t = ctx.currentTime; // Считаем время от момента выключения.
      const active = ctx.state === 'running'; // Если звук уже выключен, ждать не нужно.
      master.gain.setTargetAtTime(0, t, .01); // За 90 миллисекунд громкость падает почти до нуля.
      engine.onended = release; // После затухания освобождаем именно эту цепочку.
      ctx.addEventListener('statechange', onStateChange); // Учитываем паузу в момент выключения.
      for (const source of sources) source.stop(t + (active ? .09 : 0)); // Останавливаем оба шума и вращение.
      if (!active) release(); // У спящего контекста не ждём события окончания.
    }

    return {ctx, move, fade}; // Управление одной поездкой.
  }

  function create() { // До первого кадра не занимаем звуковые ресурсы.
    let trip = null; // У каждого катера своя цепочка.
    function stop() { // Повторная остановка безопасна.
      if (trip) trip.fade(); // Даём старому звуку затихнуть.
      trip = null; // Новую поездку можно начать сразу.
    }
    function update(ctx, speed, steer) { // Получаем контекст от самой игры.
      if (!ctx || ctx.state !== 'running') return stop(); // Не включаем звук самостоятельно.
      if (trip && trip.ctx !== ctx) stop(); // Не оставляем мотор в прежнем контексте.
      if (!trip) trip = start(ctx); // Создаём узлы только при включении.
      trip.move(speed, steer); // Подстраиваем мотор и воду под движение.
    }
    return {update, stop}; // Игре нужны только эти два действия.
  }

  window.BoatAudio = {create}; // Открываем игре создание звука катера.
})(); // Остальные функции остаются внутри модуля.
