// Нужны Chrome и Playwright. Путь к модулю можно указать после имени файла теста.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const {chromium} = require(process.argv[2] || 'playwright');
const games = path.join(__dirname, '..', 'games');
const url = 'https://bear.test/games/battleship.html';

async function main() {
  const browser = await chromium.launch({channel: 'chrome', headless: true});
  try {
    const context = await browser.newContext({viewport: {width: 390, height: 844}});
    const errors = [];
    // Читаем общую папку без сервера и не обращаемся к внешним сайтам.
    await context.route('**/*', route => {
      const file = new URL(route.request().url());
      const name = path.join(games, path.basename(file.pathname));
      if (file.origin === 'https://bear.test' && fs.existsSync(name)) return route.fulfill({path:name});
      return route.abort();
    });
    async function open() {
      const page = await context.newPage();
      page.on('pageerror', e => errors.push(e.message));
      await page.clock.install({time: new Date('2026-03-01T10:00:00Z')});
      await page.clock.pauseAt(new Date('2026-03-01T10:00:02Z'));
      // Настоящий BearMP, но вместо внешнего сервера пакеты передаёт тест.
      await page.addInitScript(() => {
        window.outbox = [];
        window.mqtt = {connect() {
          const events = {};
          window.receive = packet => events.message('test', packet);
          queueMicrotask(() => events.connect());
          return {
            on(name, fn) { events[name] = fn; },
            subscribe(topic, options, ready) { ready(); },
            publish(topic, packet) { outbox.push(packet); },
            end() {}
          };
        }};
      });
      await page.goto(url);
      await page.evaluate(() => {
        window.fx = [];
        const shot = NavalFX.shot;
        NavalFX.shot = (...args) => {
          fx.push(args);
          shot(...args);
        };
      });
      return page;
    }
    const p = await open();
    const run = fn => p.evaluate(fn);
    const step = ms => p.clock.fastForward(ms);
    const state = () => run(() => [phase, myTurn, shotsCount, myBoard.flat().filter(v => ['H','K','M'].includes(v)).length]);
    // Два быстрых нажатия после попадания и гарантированное попадание бота.
    await run(() => {
      startBot();
      confirmSetup();
      const {x,y} = enemyShipsData[0].cells[0];
      enemyGrid.children[y * G + x].click();
      queueMicrotask(() => { window.burstVisible = !!enemyGrid.querySelector('.hit .shock'); });
      fireAt((x + 1) % G, y);
      const target = myShips[0].cells[0];
      window.random = Math.random;
      Math.random = () => (target.y * G + target.x + 0.5) / 64;
    });
    assert.deepEqual(await state(), ['battle',false,1,0]);
    assert.equal(await run(() => window.burstVisible), true);
    assert.equal(await run(() => JSON.parse(localStorage.bear_bs).myTurn), false);
    await step(700);
    assert.deepEqual(await state(), ['battle',false,1,0]);
    await step(800);
    await run(() => { Math.random = window.random; });
    await step(2000);
    assert.deepEqual(await state(), ['battle',true,1,1]);
    assert.deepEqual(await run(() => fx.map(a => [a[0], a[3]])), [['enemy','hit'],['my','hit']]);
    assert.equal(await run(() => JSON.parse(localStorage.bear_bs).myTurn), true);

    // Перезагрузка на чужом ходу, затем возврат из истории и перезапуск.
    await run(() => {
      const {x,y} = enemyShipsData[4].cells[0];
      fireAt(x,y);
    });
    await p.reload();
    assert.equal(await run(() => loadBS()), true);
    await run(() => {
      dispatchEvent(new Event('pagehide'));
      dispatchEvent(new Event('pageshow'));
      dispatchEvent(new Event('pageshow'));
    });
    await step(1600);
    assert.deepEqual(await state(), ['battle',true,2,2]);
    assert.equal(await run(() => enemyShipsLeft.textContent), '5');
    await run(() => {
      const n = enemyBoard.flat().indexOf('');
      fireAt(n % 8, Math.floor(n / 8));
      startBot();
      confirmSetup();
    });
    await step(1600);
    assert.deepEqual(await state(), ['battle',true,0,0]);
    assert.equal(await run(() => enemyShipsLeft.textContent), '6');

    // Вручную вызываем даже отменённый обработчик, когда снова очередь бота.
    await run(() => {
      const timer = window.setTimeout;
      let stale;
      window.setTimeout = (fn, delay, ...args) => {
        if (delay >= 800) stale = fn;
        return timer(fn, delay, ...args);
      };
      fireAt(0,0);
      window.setTimeout = timer;
      startBot();
      confirmSetup();
      fireAt(1,1);
      stale();
    });
    assert.deepEqual(await state(), ['battle',false,1,0]);
    await step(1500);
    assert.deepEqual(await state(), ['battle',true,1,1]);
    await run(() => { startBot(); confirmSetup(); });

    // Потопление последнего корабля, очистка сохранения и отмена старого окна победы.
    await run(() => {
      for (const ship of enemyShipsData.slice(0,-1)) {
        for (const {x,y} of ship.cells) applyShot('enemy', x, y, checkHit(x,y,enemyShipsData));
      }
      const {x,y} = enemyShipsData.at(-1).cells[0];
      fireAt(x,y);
    });
    assert.equal(await run(() => phase), 'end');
    assert.equal(await run(() => enemyShipsLeft.textContent), '0');
    assert.equal(await run(() => localStorage.getItem('bear_bs')), null);
    await run(() => { startBot(); confirmSetup(); });
    await step(1800);
    assert.equal(await run(() => winModal.classList.contains('show')), false);
    assert.deepEqual(await state(), ['battle',true,0,0]);

    // У игрока осталась одна палуба, бот попадает в неё и завершает игру.
    await run(() => {
      for (const ship of myShips.slice(0,-1)) {
        for (const {x,y} of ship.cells) applyShot('my',x,y,checkHit(x,y,myShips));
      }
      const free = myBoard.flat().filter(v => !v || v === 'S');
      window.random = Math.random;
      Math.random = () => (free.indexOf('S') + .5) / free.length;
      fireAt(0,0);
    });
    await step(1500);
    await step(600);
    await run(() => { Math.random = window.random; });
    assert.deepEqual(await state(), ['end',false,1,13]);
    assert.equal(await run(() => myShipsLeft.textContent), '0');
    assert.equal(await run(() => winModal.classList.contains('show')), true);
    assert.equal(await run(() => localStorage.getItem('bear_bs')), null);
    await run(() => { startBot(); confirmSetup(); });

    // Окно передачи не должно оставлять доступных клеток даже после Escape.
    await run(() => startLocal());
    async function pass(name) {
      assert.match(await p.locator('#passTitle').textContent(), name);
      await p.keyboard.press('Escape');
      assert.equal(await run(() => passScreen.open && phase === 'pass'), true);
      assert.equal(await p.locator('.gcell').count(), 0);
      await run(() => passReady.click());
    }
    await pass(/папе/);
    await run(() => { randomSetup(); confirmSetup(); confirmSetup(); });
    await pass(/Диме/);
    assert.ok(await run(() => myShips !== localPlayers[0].ships && myBoard !== localPlayers[0].board));
    await run(() => confirmSetup());
    await pass(/папе/);
    assert.equal(await p.locator('#enemyGrid .ship').count(), 0);
    assert.equal(await p.locator('#enemyGrid .vessel').count(), 0);
    assert.equal(await p.locator('#myGrid .vessel').count(), 6);
    await run(() => {
      const {x,y} = enemyShipsData[4].cells[0];
      fireAt(x,y);
      fireAt((x+1)%8,y);
    });
    assert.deepEqual(await state(), ['battle',false,1,0]);
    await step(700);
    await pass(/Диме/);
    assert.deepEqual(await state(), ['battle',true,0,1]);
    assert.equal(await p.locator('#myGrid .sunk').count(), 1);
    assert.equal(await run(() => myShipsLeft.textContent), '5');
    assert.equal(await run(() => enemyShipsLeft.textContent), '6');
    await run(() => {
      const n = enemyBoard.flat().indexOf('');
      fireAt(n%8, Math.floor(n/8));
    });
    await step(700);
    await pass(/папе/);
    assert.deepEqual(await state(), ['battle',true,1,1]);
    assert.equal(await run(() => enemyShipsLeft.textContent), '5');
    assert.equal(await run(() => myShipsLeft.textContent), '6');
    await run(() => {
      const {x,y} = enemyShipsData[4].cells[0];
      fireAt(x,y);
    });
    assert.deepEqual(await state(), ['battle',true,1,1]);
    assert.ok(await run(() => localStorage.bear_bs));

    // Два независимых окна. Повторяем каждый пакет два раза.
    const host = await open(), guest = await open();
    async function deliver(from, to) {
      const messages = await from.evaluate(() => outbox.splice(0));
      for (const packet of messages) {
        await to.evaluate(msg => { receive(msg); receive(msg); }, packet);
      }
    }
    await host.evaluate(() => { onlineBtn.click(); return createRoom(); });
    const code = await host.evaluate(() => BearMP.code);
    await guest.evaluate(code => { onlineBtn.click(); joinCode.value = code; return joinRoom(); }, code);
    await deliver(guest, host);
    await deliver(host, guest);
    for (const page of [host,guest]) await page.evaluate(() => { confirmSetup(); randomSetup(); });
    await deliver(host, guest);
    await deliver(guest, host);
    await deliver(host, guest);
    const turns = () => Promise.all([host,guest].map(page => page.evaluate(() => [phase,myTurn,shotsCount,fx.length])));
    assert.deepEqual(await turns(), [['battle',true,0,0],['battle',false,0,0]]);
    const [hit,miss] = await guest.evaluate(() => {
      const n = myBoard.flat().indexOf('');
      return [myShips[0].cells[0], {x:n%8,y:Math.floor(n/8)}];
    });
    for (const cell of [hit,miss]) {
      await host.evaluate(({x,y}) => {
        fireAt(x,y);
        fireAt((x+1)%8,y);
        handleData({type:'result',x:(x+1)%8,y,result:'miss'});
      }, cell);
      await deliver(host,guest);
      await deliver(guest,host);
      await host.evaluate(() => {
        for (const type of ['join','ready','bothReady']) handleData({type});
      });
    }
    assert.deepEqual(await turns(), [['battle',false,2,2],['battle',true,0,2]]);
    await guest.evaluate(() => fireAt(0,0));
    await deliver(guest,host);
    await deliver(host,guest);
    assert.equal(await host.evaluate(() => fx.length), 3);
    assert.equal(await guest.evaluate(() => fx.length), 3);
    assert.deepEqual(errors, []);
    console.log('Проверено: бот, сохранение, возврат, передача телефона, два окна и дубли сообщений.');
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
