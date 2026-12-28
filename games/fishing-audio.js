(function () { // Оставляем игре только одну общую функцию воспроизведения.
  'use strict'; // Не даём случайно создать лишние глобальные переменные.

  const states = new WeakMap(); // У каждого звукового контекста свой шум и свои паузы.
  const gaps = new Map(Object.entries({ // Минимальные паузы между одинаковыми звуками в секундах.
    cast: .24, splash: .16, nibble: .085, bite: .28, hook: .15, // Не теряем быстрые касания поплавка.
    reel: .14, run: .29, slack: .4, catch: .48, break: .25, bait: .09, // Приглушаем частые повторы.
    sprinkle: .055, paprika: .055, pour: .08, boil: .2, stir: .08, chop: .06,
    sizzle: .09, flip: .3, garnish: .08, magic: .7
  }));

  function makeState(ctx) { // Готовим один запас шума для воды, лески и катушки.
    const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .75), ctx.sampleRate); // Три четверти секунды.
    const samples = noise.getChannelData(0); // Достаточно одного канала.
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1; // Ровный белый шум.
    return {noise, last: new Map()}; // Пока ни один звук не проигран.
  }

  function play(ctx, event, details={}) { // Контекст уже запущен игрой.
    if (!ctx || ctx.state !== 'running' || !gaps.has(event)) return; // Не будим игру на паузе.
    if (!states.has(ctx)) states.set(ctx, makeState(ctx)); // Заполняем буфер только один раз.
    const {noise, last} = states.get(ctx); // Берём данные именно этой игры.
    const now = ctx.currentTime; // Все слои звука сверяем с одними звуковыми часами.
    if (last.has(event) && now - last.get(event) < gaps.get(event)) return; // Убираем дубли.
    last.set(event, now); // Запоминаем начало звука.

    // Время задаём в секундах, высоту в герцах. Без фильтра звучит чистый мягкий тон.
    function layer(delay, length, attack, volume, from, to, q = 0, sustain = 0) { // Длительность ровного звучания после нарастания.
      const start = now + delay; // Учитываем задержку отдельной капли или ноты.
      const end = start + length; // Каждому слою заранее назначаем конец.
      const source = q ? ctx.createBufferSource() : ctx.createOscillator(); // Шум или синусоида.
      const voice = q ? ctx.createBiquadFilter() : source; // У шума выделяем нужную полосу частот.
      if (q) { // Берём новый фрагмент шума при каждом запуске.
        source.buffer = noise; // Сам буфер остаётся общим.
        source.loop = length > noise.duration;
        voice.type = 'bandpass'; // Убираем гул снизу и резкое шипение сверху.
        voice.Q.value = q; // Чем больше число, тем звонче звук.
        source.connect(voice); // Пропускаем шум через фильтр.
      }
      voice.frequency.setValueAtTime(from, start); // Начальная высота.
      voice.frequency.exponentialRampToValueAtTime(to, end); // Плавное скольжение высоты.
      const level = ctx.createGain(); // Отдельная громкость для каждого слоя.
      level.gain.setValueAtTime(0, start); // Начинаем с тишины, без щелчка.
      level.gain.linearRampToValueAtTime(volume, start + attack); // Мягко набираем громкость.
      if (sustain) { // Плавно соединяем соседние обороты без удара на каждом стыке.
        level.gain.setValueAtTime(volume, start + attack + sustain);
      } else {
        level.gain.exponentialRampToValueAtTime(volume * .01, end - .004);
      }
      level.gain.linearRampToValueAtTime(0, end); // Последние четыре миллисекунды доводим до нуля.
      voice.connect(level); // Управляем громкостью после фильтра.
      level.connect(ctx.destination); // Используем выход игры.
      if (q) source.start(start, Math.random() * Math.max(0,noise.duration - length));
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
      case 'cast': {
        const depth=details.depth||0, flight=(details.seconds||.6)-.06;
        layer(0,.22+.1*depth,.062,.17+.14*depth,930+520*depth,290,.85);
        // Шелест сходит на нет к моменту касания воды.
        layer(.06,flight,.065,.053+.044*depth,2750+930*depth,790,1.65,flight*.34);
        layer(.09,flight-.03,.09,.032+.025*depth,1200,420,.82,flight*.18);
        break;
      }
      case 'splash': {
        const depth=details.depth||0, volume=1-.44*depth;
        layer(0,.34,.012,.4*volume,540,155,.72);
        layer(.012,.27,.036,.16*volume,2300-850*depth,720,.95);
        bubble(.008,195,.085*volume);
        bubble(.063,365,.05*volume);
        bubble(.115+Math.random()*.04,610,.032*volume);
        break;
      }
      case 'nibble': // Едва заметное касание поплавка.
        bubble(0, 465, .046); // Один тихий звук на одно касание.
        break;
      case 'bite': // Две восходящие ноты хорошо отличимы от касаний.
        bubble(0, 260, .06); // Поплавок нырнул.
        note(.012, 587, .16, .092); // Первая нота.
        note(.102, 880, .22, .087); // Ответ выше.
        break;
      case 'slack': // Леска ослабла, снова можно крутить катушку.
        note(0, 660, .18, .035);
        break;
      case 'hook': // Подсечка.
        layer(0, .115, .014, .19, 650, 2000, 1); // Короткий взмах вверх.
        gear(.024, 720, 1); // Защёлка катушки.
        note(.037, 784, .125, .064); // Подтверждение удачного движения.
        break;
      case 'reel': { // Ровный шелест лески на ролике, без щелчков и тонального скрипа.
        const speed = .95 + Math.random() * .1;
        layer(0, .36, .12, .023, 980 * speed, 920 * speed, 1.1, .12);
        layer(0, .36, .12, .008, 2350 * speed, 2210 * speed, 1.6, .12);
        break;
      }
      case 'run': // Один всплеск и тихий сход лески в начале рывка.
        layer(0, .38, .05, .095, 760, 420, .78);
        layer(.025, .48, .09, .029, 1650, 2140, 1.5, .07);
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
