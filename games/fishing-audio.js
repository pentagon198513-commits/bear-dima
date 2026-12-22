(function () { // Оставляем игре только одну общую функцию воспроизведения.
  'use strict'; // Не даём случайно создать лишние глобальные переменные.

  const states = new WeakMap(); // У каждого звукового контекста свой шум и свои паузы.
  const gaps = new Map(Object.entries({ // Минимальные паузы между одинаковыми звуками в секундах.
    cast: .24, splash: .16, nibble: .085, bite: .28, hook: .15, // Не теряем быстрые касания поплавка.
    reel: .14, strain: .32, run: .29, slack: .4, catch: .48, break: .25, bait: .09, // Приглушаем частые повторы.
    sprinkle: .055, paprika: .055, pour: .08, boil: .2, stir: .08, chop: .06,
    sizzle: .09, flip: .3, garnish: .08, magic: .7
  }));

  function makeState(ctx) { // Готовим один запас шума для воды, лески и катушки.
    const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .75), ctx.sampleRate); // Три четверти секунды.
    const samples = noise.getChannelData(0); // Достаточно одного канала.
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1; // Ровный белый шум.
    return {noise, last: new Map()}; // Пока ни один звук не проигран.
  }

  function play(ctx, event) { // Контекст уже запущен игрой.
    if (!ctx || ctx.state !== 'running' || !gaps.has(event)) return; // Не будим игру на паузе.
    if (!states.has(ctx)) states.set(ctx, makeState(ctx)); // Заполняем буфер только один раз.
    const {noise, last} = states.get(ctx); // Берём данные именно этой игры.
    const now = ctx.currentTime; // Все слои звука сверяем с одними звуковыми часами.
    if (last.has(event) && now - last.get(event) < gaps.get(event)) return; // Убираем дубли.
    last.set(event, now); // Запоминаем начало звука.

    // Время задаём в секундах, высоту в герцах. Без фильтра звучит чистый мягкий тон.
    function layer(delay, length, attack, volume, from, to, q = 0) { // q задаёт узость полосы шума.
      const start = now + delay; // Учитываем задержку отдельной капли или ноты.
      const end = start + length; // Каждому слою заранее назначаем конец.
      const source = q ? ctx.createBufferSource() : ctx.createOscillator(); // Шум или синусоида.
      const voice = q ? ctx.createBiquadFilter() : source; // У шума выделяем нужную полосу частот.
      if (q) { // Берём новый фрагмент шума при каждом запуске.
        source.buffer = noise; // Сам буфер остаётся общим.
        voice.type = 'bandpass'; // Убираем гул снизу и резкое шипение сверху.
        voice.Q.value = q; // Чем больше число, тем звонче звук.
        source.connect(voice); // Пропускаем шум через фильтр.
      }
      voice.frequency.setValueAtTime(from, start); // Начальная высота.
      voice.frequency.exponentialRampToValueAtTime(to, end); // Плавное скольжение высоты.
      const level = ctx.createGain(); // Отдельная громкость для каждого слоя.
      level.gain.setValueAtTime(0, start); // Начинаем с тишины, без щелчка.
      level.gain.linearRampToValueAtTime(volume, start + attack); // Мягко набираем громкость.
      level.gain.exponentialRampToValueAtTime(volume * .01, end - .004); // Даём звуку затихнуть.
      level.gain.linearRampToValueAtTime(0, end); // Последние четыре миллисекунды доводим до нуля.
      voice.connect(level); // Управляем громкостью после фильтра.
      level.connect(ctx.destination); // Используем выход игры.
      if (q) source.start(start, Math.random() * (noise.duration - length)); // Меняем рисунок шума.
      else source.start(start); // Ноту начинаем с нулевой фазы.
      source.stop(end); // После остановки на узлы больше нет ссылок из игры.
    }

    function bubble(delay, hz, volume) { // Всплывающий пузырёк быстро повышает тон.
      const pitch = hz * (.94 + Math.random() * .12); // Капли немного отличаются размером.
      layer(delay, .085, .005, volume, pitch, pitch * 1.85); // Короткое округлое бульканье.
    }

    function gear(delay, hz, strength) { // Один зубец катушки.
      const pitch = hz * (.96 + Math.random() * .08); // Небольшая неровность механизма.
      layer(delay, .023, .0015, .21 * strength, pitch * 2.6, pitch * 2, 2.4); // Тихий стук зубца.
      layer(delay, .036, .002, .034 * strength, pitch, pitch * .86); // Отзвук корпуса.
    }

    function note(delay, hz, length, volume) { // Мягкий деревянный колокольчик.
      layer(delay, length, .009, volume, hz, hz); // Основная нота.
      layer(delay, length * .48, .006, volume * .16, hz * 2.01, hz * 2); // Тихий верхний призвук.
    }

    switch (event) { // У каждого действия свой короткий звуковой рисунок.
      case 'magic':
        [659,988,1319,1175,1568].forEach((hz,i)=>note(i*.13,hz,.56,.052));
        break;
      case 'sprinkle': // Два коротких взмаха солонкой.
      case 'paprika':
        for(const t of [0,.15]){
          layer(t,.175,.032,.32,event==='sprinkle'?5700:3150,1900,.86);
          for(let i=0;i<8;i++) layer(t+Math.random()*.11,.025,.002,.21,5000,1350,2);
        }
        break;
      case 'stir':
        layer(0,.39,.09,.27,490,1050,.72);
        note(.27,1220,.18,.047);
        bubble(.105,320,.07);
        break;
      case 'pour':
      case 'boil':
        layer(0,.55,.055,.23,590,290,.8);
        for(let i=0;i<7;i++) bubble(i*.055,145+Math.random()*245,.052);
        break;
      case 'chop':
        layer(0,.11,.004,.38,1800,410,.95);
        layer(.025,.12,.003,.12,370,135);
        break;
      case 'sizzle': // Тихое шипение и нерегулярные щелчки масла.
        layer(0,.68,.045,.245,3600,2400,.54);
        for(let i=0;i<6;i++) layer(Math.random()*.32,.042,.002,.1,1800+Math.random()*3000,890,1.7);
        break;
      case 'flip': // Лопатка и лёгкий стук о сковороду.
        layer(0,.29,.085,.23,460,2050,1.25);
        layer(.31,.14,.008,.26,900,240,.9);
        break;
      case 'garnish': // Звон тарелки.
        note(0,785,.18,.052);
        note(.06,1175,.18,.03);
        break;
      case 'cast': // Взмах удочки и сход лески.
        layer(0, .28, .065, .27, 1150, 290, .85); // Воздушный взмах.
        layer(.048, .23, .024, .085, 2450, 820, 2); // Шорох лески.
        break;
      case 'splash': // Удар по поверхности, брызги и капли.
        layer(0, .34, .012, .4, 540, 155, .72); // Низкий всплеск.
        layer(.012, .27, .036, .16, 2300, 720, .95); // Рассыпающиеся брызги.
        bubble(.008, 195, .085); // Погружение поплавка.
        bubble(.063, 365, .05); // Воздух выходит из воды.
        bubble(.115 + Math.random() * .04, 610, .032); // Последняя капля.
        break;
      case 'nibble': // Едва заметное касание поплавка.
        bubble(0, 465, .046); // Один тихий звук на одно касание.
        break;
      case 'bite': // Две восходящие ноты хорошо отличимы от касаний.
        bubble(0, 260, .06); // Поплавок нырнул.
        note(.012, 587, .16, .092); // Первая нота.
        note(.102, 880, .22, .087); // Ответ выше.
        break;
      case 'slack': // Леска ослабла, снова можно крутить катушку.
        gear(0, 460, .7);
        note(.045, 660, .18, .046);
        break;
      case 'hook': // Подсечка.
        layer(0, .115, .014, .19, 650, 2000, 1); // Короткий взмах вверх.
        gear(.024, 720, 1); // Защёлка катушки.
        note(.037, 784, .125, .064); // Подтверждение удачного движения.
        break;
      case 'reel': // Один оборот с замедлением к концу.
        layer(0, .17, .022, .115, 680, 380, 1.2); // Шорох вращения.
        gear(0, 640, 1); // Первый зубец звучит отчётливее.
        gear(.041, 610, .75); // Второй чуть тише.
        gear(.094, 585, .55); // Последний затихает до следующего нажатия.
        break;
      case 'strain': // Натянутая леска тихо поскрипывает.
        layer(0, .19, .032, .046, 410, 620); // Нарастающее натяжение.
        layer(.01, .17, .03, .115, 830, 1240, 4); // Шероховатый призвук.
        break;
      case 'run': // При рывке леска уходит быстрее, чем при подмотке.
        layer(0, .31, .038, .21, 470, 1150, .95); // Шум воды у лески.
        for (let i = 0; i < 7; i++) gear(i * (.039 - .0018 * i), 500 + i * 36, .72 - i * .06); // Учащаем щелчки.
        break;
      case 'catch': // Короткое радостное созвучие.
        [523.25, 659.25, 784].forEach((hz, i) => note(i * .088, hz, .24, .08)); // Три ступеньки вверх.
        break;
      case 'break': // Обрыв без резкого хлопка.
        layer(0, .065, .003, .15, 1580, 620, 1.5); // Леска соскользнула.
        layer(.006, .19, .007, .071, 385, 145); // Натяжение спало.
        break;
      case 'bait': // Выбор наживки.
        note(0, 494, .105, .052); // Негромкий одиночный отклик.
        break;
    }
  }

  window.FishingAudio = {play}; // Игра сама решает, когда включать звук.
})();
