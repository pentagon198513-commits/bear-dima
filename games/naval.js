(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const online = byId('online');
  const modes = byId('modes');
  function showNetwork(show) {
    online.hidden = !show;
    modes.hidden = show;
    (show ? online.querySelector('button') : byId('onlineBtn')).focus({preventScroll: true});
  }
  byId('onlineBtn').onclick = () => showNetwork(true);
  byId('leaveOnline').onclick = () => showNetwork(false);
  byId('joinCode').oninput = event => {
    const field = event.target;
    field.value = field.value.replace(/\D/g, '').slice(0, 6);
  };

  // Цельный корпус лежит поверх клеток, но под отметками попаданий.
  const paints = ['', '#ff7546', '#ffd239', '#44e990', '#f4faff'];
  function drawShip(grid, ship) {
    const {len, dir, x, y} = ship;
    const cell = grid.children[y * G + x];
    if (!cell || ship.hits >= len) return;
    const length = len * 48;
    const deck = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    deck.setAttribute('class', 'vessel');
    deck.setAttribute('aria-hidden', 'true');
    deck.setAttribute('viewBox', dir ? '0 0 48 ' + length : '0 0 ' + length + ' 48');
    // Учитываем зазор в два пикселя между соседними клетками.
    const span = `calc(${len * 100}% + ${(len - 1) * 2}px)`;
    deck.style.width = dir ? '100%' : span;
    deck.style.height = dir ? span : '100%';
    const cabin = len === 1 ? 26 : 64;
    const turret = (pos, side) => `
      <g transform="translate(${pos} 24) scale(${side} 1)">
        <path d="M0 -3H-16V3H0Z" fill="#d4e4ef"/>
        <circle r="9" fill="#779eb6"/><circle cy="-1" r="5" fill="#e1f6ff" stroke="none"/>
      </g>`;
    deck.innerHTML = `
      <g transform="${dir ? 'translate(48) rotate(90)' : ''}" stroke="#062e50" stroke-width="2.6" stroke-linejoin="round">
        <path fill="${paints[len]}" d="M3 24Q14 5 31 5H${length-10}Q${length-4} 6 ${length-4} 13V35Q${length-4} 43 ${length-10} 43H31Q14 43 3 24Z"/>
        <path d="M13 18Q22 9 32 9H${length-10}" fill="none" stroke="#fff" opacity=".8"/>
        <path d="M17 33Q24 39 32 39H${length-8}" fill="none" stroke="#002847" opacity=".3" stroke-width="5"/>
        <g transform="translate(${cabin} 24)">
          <rect x="-11" y="-13" width="22" height="26" rx="6" fill="#f3fbff"/>
          <path d="M-5-7V7M1-7V7" stroke-width="4" stroke-linecap="round"/>
        </g>
        ${len > 1 ? turret(28, 1) : ''}
        ${len > 2 ? turret(length-25, -1) : ''}
        ${len === 4 ? '<rect x="89" y="12" width="44" height="24" rx="7" fill="#5c8ca7"/><path d="M101 17v14m9-14v14m9-14v14" stroke-width="5"/><path d="M141 8v32" stroke="#ff583c" stroke-width="8"/>' : ''}
      </g>`;
    cell.append(deck);
  }

  // Обновляем только свой флот. При передаче телефона поле остаётся пустым.
  for (const id of ['setupGrid', 'myGrid']) {
    const grid = byId(id);
    new MutationObserver(() => {
      if (grid.childElementCount === G * G) myShips.forEach(ship => drawShip(grid, ship));
    }).observe(grid, {childList: true});
  }

  const enemy = byId('enemyGrid');
  new MutationObserver(() => {
    Array.from(enemy.children).forEach((cell, i) => {
      if (cell.matches('.miss,.hit,.sunk')) return;
      cell.tabIndex = 0;
      cell.setAttribute('role', 'button');
      cell.setAttribute('aria-label', 'Выстрел: ' + 'АБВГДЕЖЗ'[i % G] + (1 + Math.floor(i / G)));
    });
  }).observe(enemy, {childList: true});
  enemy.onkeydown = event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!event.repeat) event.target.click();
    }
  };

  // Один звуковой канал для выстрелов: выключатель глушит и хвост всплеска.
  let output, noise;
  function play(type) {
    if (!window.BearSound?.sfxEnabled) return;
    const ctx = BearSound._ctx();
    if (!output) {
      output = ctx.createGain();
      output.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    const now = ctx.currentTime;
    function pulse(delay, duration, from, to, volume, filterType) {
      const t = now + delay;
      const gain = ctx.createGain();
      const source = filterType ? ctx.createBufferSource() : ctx.createOscillator();
      const voice = filterType ? ctx.createBiquadFilter() : source;
      if (filterType) {
        source.buffer = noise;
        voice.type = filterType;
        source.connect(voice);
      }
      voice.frequency.setValueAtTime(from, t);
      voice.frequency.exponentialRampToValueAtTime(to, t + duration);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(volume, t + .008);
      gain.gain.exponentialRampToValueAtTime(.0001, t + duration);
      voice.connect(gain).connect(output);
      source.start(t);
      source.stop(t + duration);
    }
    // Короткий хлопок орудия, затем вода или удар по металлу.
    pulse(0, .18, 220, 48, .24);
    pulse(0, .15, 3200, 390, .38, 'lowpass');
    if (type === 'miss') {
      pulse(.1, .49, 4200, 530, .42, 'bandpass');
      pulse(.12, .14, 340, 940, .11);
      pulse(.21, .16, 510, 1550, .07);
    } else {
      pulse(.1, .48, 2600, 110, .53, 'lowpass');
      pulse(.1, .38, 156, 36, .34);
      pulse(.1, .25, 1170, 690, .075);
      if (type === 'sunk') pulse(.26, .47, 365, 65, .21);
    }
  }
  byId('sfxBtn').addEventListener('click', () => {
    if (output && !BearSound.sfxEnabled) {
      output.disconnect();
      output = null;
    }
  });

  // Дожидаемся перерисовки, даже если выстрел пришёл до неё.
  function burst(whose, x, y, type) {
    const cell = byId(whose === 'enemy' ? 'enemyGrid' : 'myGrid').children[y * G + x];
    if (!cell || !cell.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const water = type === 'miss';
    const colors = water ? ['#fff', '#a7faff'] : ['#fff382', '#ff6517'];
    const size = cell.offsetWidth;
    for (let i = 0; i <= 12; i++) {
      const part = document.createElement('i');
      part.className = i ? 'spark' : 'shock';
      part.style.color = colors[i % 2];
      cell.append(part);
      const angle = i * Math.PI / 6;
      const radius = size * (i % 2 ? .82 : 1.16);
      const end = i ? 'translate(' + Math.cos(angle) * radius + 'px,' +
        (Math.sin(angle) - .22) * radius + 'px) scale(.25)' : 'scale(2.2)';
      const animation = part.animate([
        {transform: 'scale(.2)', opacity: 0},
        {transform: 'scale(1)', opacity: 1, offset: .24},
        {transform: end, opacity: 0}
      ], {duration: type === 'sunk' ? 620 : 510, easing: 'ease-out'});
      animation.onfinish = () => part.remove();
    }
  }
  window.NavalFX = {
    shot(whose, x, y, type) {
      queueMicrotask(() => burst(whose, x, y, type));
      play(type);
    }
  };
})();
