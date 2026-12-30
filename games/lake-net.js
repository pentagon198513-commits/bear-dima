(function () {
  'use strict';

  const key = 'fishingLakeNet1';
  const capacity = 6, interval = 60000, liftTime = 1600;
  // В справочнике подарочные виды не помечены. Берём только обычных рыб.
  const regular = new Set([
    'crucian', 'perch', 'bream', 'pike', 'catfish', 'roach', 'rudd', 'tench',
    'carp', 'wildcarp', 'zander', 'trout', 'grayling', 'burbot', 'ruffe'
  ]);

  function makeFish({id, name, minW, maxW, points}) {
    // Как при ловле удочкой: вес в килограммах, за крупную рыбу больше очков.
    const weight = +(minW + Math.random() * (maxW - minW)).toFixed(2);
    const size = (weight - minW) / (maxW - minW || 1);
    return {id, name, weight, points:Math.round(points * (1 + size * .5))};
  }

  function create({onCatch, play, haptic, notify}) {
    const pool = window.FishingSpecies.fish.filter(f => regular.has(f.id) && !f.junk && !f.gift);
    let since, place, timer, frame, holder = null, started;
    // Храним время постановки, а не число тиков: сеть работает и при закрытой игре.
    function reset(time) {
      since = time;
      try { localStorage.setItem(key, String(time)); } catch { /* Играем без сохранения. */ }
    }
    try { since = Number(localStorage.getItem(key)); } catch { /* Хранилище недоступно. */ }
    if (!(since > 0) || since > Date.now()) reset(Date.now() - 3 * interval);

    function count() {
      const now = Date.now();
      if (since > now) reset(now);
      return Math.min(capacity, Math.floor((now - since) / interval));
    }

    const dialog = document.createElement('dialog');
    dialog.className = 'lake-net';
    dialog.setAttribute('aria-label', 'Моя сеть');
    dialog.innerHTML = `
      <div class="ln-scene" aria-hidden="true"><div class="ln-spray"></div></div>
      <div class="ln-top">
        <button class="ln-back" aria-label="Назад за руль">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
        </button>
        <strong>Моя сеть</strong>
        <span class="ln-count" role="status">
          <svg viewBox="0 0 48 24" aria-hidden="true">
            <path fill="currentColor" stroke="none" fill-rule="evenodd" d="M10 10Q18 5 21 5L19 1Q27 1 31 4Q40 4 47 12Q41 20 29 20L23 23L24 20Q16 19 10 14L1 20L4 12L1 4ZM36 10a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0"/>
          </svg>
          <span></span>
        </span>
      </div>
      <div class="ln-bottom">
        <button class="ln-wheel">
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <circle cx="16" cy="16" r="14"/><circle cx="16" cy="16" r="4"/>
            <path d="M3 15Q16 9 29 15M3 15Q16 15 16 30Q16 15 29 15"/>
          </svg>За руль
        </button>
        <div class="ln-controls">
          <div class="ln-meter" aria-hidden="true"><div></div></div>
          <button class="ln-lift" aria-label="Удерживай, чтобы поднять сеть">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5m-7 7 7-7 7 7"/></svg>
            <span>Поднять</span>
          </button>
        </div>
      </div>`;
    document.body.append(dialog);
    const find = selector => dialog.querySelector(selector);
    const lift = find('.ln-lift'), label = find('.ln-lift span');
    const counter = find('.ln-count span'), spray = find('.ln-spray');

    // Капли вылетают из-под сети в разные стороны и падают обратно.
    for (let i = 0; i < 32; i++) {
      const drop = document.createElement('i');
      drop.style.left = (15 + Math.random() * 70) + '%';
      drop.style.setProperty('--drift', (Math.random() - .5) * 32 + 'vmin');
      drop.style.setProperty('--height', -(5 + Math.random() * 14) + 'vmin');
      drop.style.animationDelay = (Math.random() * .55) + 's';
      spray.append(drop);
    }

    function refresh() {
      const n = count();
      const text = n + ' / ' + capacity;
      if (counter.textContent !== text) counter.textContent = text;
      lift.disabled = !n;
      dialog.classList.toggle('ln-empty',!n);
      const seconds = Math.ceil((since + interval - Date.now()) / 1000);
      label.textContent = n ? 'Поднять' : Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    }

    function stop() {
      cancelAnimationFrame(frame);
      holder = null;
      dialog.classList.remove('ln-pulling');
      dialog.style.removeProperty('--lift');
    }

    function update() {
      if (!dialog.open || document.hidden || holder === null) return stop();
      const progress = Math.min(1, (performance.now() - started) / liftTime);
      dialog.style.setProperty('--lift', progress);
      if (progress < 1) {
        frame = requestAnimationFrame(update);
        return;
      }

      const n = count(), spot = place;
      stop();
      if (!n) return;
      // Обнуляем сеть до передачи улова: повторное отпускание ничего не выдаст.
      reset(Date.now());
      refresh();
      for (let i = 0; i < n; i++) {
        onCatch(makeFish(pool[Math.floor(Math.random() * pool.length)]), spot);
      }
      play?.('catch');
      haptic?.([35, 45, 70]);
      notify?.('Улов из сети: ' + n + (n === 1 ? ' рыба' : n < 5 ? ' рыбы' : ' рыб'));
    }

    function start(id) {
      if (holder !== null || !dialog.open || !count()) return;
      holder = id;
      started = performance.now();
      dialog.classList.add('ln-pulling');
      frame = requestAnimationFrame(update);
      play?.('splash');
      haptic?.(20);
    }

    // Один указатель для мыши и пальца. Последующий щелчок не начинает второй подъём.
    lift.addEventListener('pointerdown', e => {
      if (e.button !== 0 || !e.isPrimary || holder !== null) return;
      e.preventDefault();
      lift.setPointerCapture(e.pointerId);
      start(e.pointerId);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      lift.addEventListener(type, e => {
        if (holder === e.pointerId) stop();
      });
    }
    lift.addEventListener('contextmenu', e => e.preventDefault());
    lift.addEventListener('keydown', e => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      if (!e.repeat) start(e.key);
    });
    lift.addEventListener('keyup', e => {
      if (holder === e.key) stop();
    });
    lift.addEventListener('blur', stop);
    window.addEventListener('blur', stop);
    document.addEventListener('visibilitychange', stop);
    window.addEventListener('storage', e => {
      if (e.key !== key || !(Number(e.newValue) > 0)) return;
      stop();
      since = Number(e.newValue);
      if (dialog.open) refresh();
    });
    for (const button of dialog.querySelectorAll('.ln-back, .ln-wheel')) {
      button.addEventListener('click', () => dialog.close());
    }
    dialog.addEventListener('close', () => {
      if (dialog.open) return;
      stop();
      clearInterval(timer);
    });

    return {
      open(placeName) {
        if (dialog.open) return;
        place = placeName;
        stop();
        refresh();
        dialog.showModal();
        clearInterval(timer);
        timer = setInterval(refresh, 1000);
      },
      get ready() { return count(); }
    };
  }

  window.LakeNet = {create};
})();
