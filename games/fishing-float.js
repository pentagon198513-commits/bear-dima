(function () {
  'use strict';

  const turn = Math.PI * 2;
  const limit = value => Math.max(0, Math.min(1, value));

  // Координаты в пикселях экрана. Масштаб плотности уже задан в resize.
  function pose(x, y, tilt, depth, time, phase, age) {
    const landing = phase === 'waiting' ? Math.exp(-5 * age) : 0;
    const wave = Math.sin(time * 2.6) + .35 * Math.sin(time * 4.3);
    const surface = y + 5 + wave * .75;
    const angle = tilt + .026 * Math.sin(time * 2.1) + landing * .29 * Math.cos(age * 14);
    const sin = Math.sin(angle), cos = Math.cos(angle);
    // При подъёме грузик остаётся в воде, даже если поплавок ложится на бок.
    const offset = depth - 8 + landing * 13 * Math.sin(age * 17) + wave * .38;
    const cx = x - Math.max(-8, offset) * sin;
    const cy = surface + Math.max(-12, offset * cos);
    // Ушко на плече корпуса. При нырке леска уходит в воду у антенны.
    const crossing = (cy - surface) / Math.max(.12, cos);
    const eye = Math.min(31, Math.max(7, crossing));
    // У поднятого корпуса вода касается нижней части, у нырнувшего только антенны.
    const contact = Math.max(-12, Math.min(31, crossing));
    return {cx, cy, angle, surface, contactX:cx + contact * sin,
      tip:surface - cy + 31 * cos,
      attachment:{x:cx + eye * sin, y:Math.min(surface, cy - eye * cos)}};
  }

  // Прерывистый светлый гребень и более тёмная впадина перед ним.
  function ripple(ctx, x, y, radius, strength) {
    ctx.save();
    ctx.lineWidth = 1;
    ctx.globalAlpha = strength * .48;
    ctx.strokeStyle = '#123d42';
    ctx.beginPath();
    ctx.ellipse(x, y + 1, radius, radius * .25, 0, .18, 2.9);
    ctx.stroke();
    ctx.globalAlpha = strength;
    ctx.strokeStyle = '#e6ffff';
    ctx.beginPath();
    ctx.ellipse(x, y, radius, radius * .25, 0, .04, 2.67);
    ctx.moveTo(x - radius, y);
    ctx.ellipse(x, y, radius, radius * .25, 0, Math.PI, 5.84);
    ctx.stroke();
    ctx.restore();
  }

  function body(ctx, colors) {
    const [light, paint, shade] = colors;
    ctx.lineCap = 'round';
    function stem(top, bottom, width, color) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(0, top);
      ctx.lineTo(0, bottom);
      ctx.stroke();
    }
    stem(-29, 24, 2.6, '#182e30');
    stem(-29, -17, 4.6, '#263636');
    stem(-29, -24, 3.6, '#fff399');
    stem(-20, -17, 3.4, '#fffdf1');
    const gloss = ctx.createLinearGradient(-8, 0, 8, 0);
    gloss.addColorStop(0, shade);
    gloss.addColorStop(.28, light);
    gloss.addColorStop(.58, paint);
    gloss.addColorStop(1, shade);
    ctx.fillStyle = gloss;
    ctx.strokeStyle = '#19302f';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.bezierCurveTo(10, -12, 10, 4, 0, 14);
    ctx.bezierCurveTo(-10, 4, -10, -12, 0, -12);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = '#f6f5e9';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.quadraticCurveTo(0, 4, 9, 0);
    ctx.stroke();
    ctx.restore();
    stem(-8, -5, 1.5, '#ffffffae');
  }

  function create(read) {
    let previous = null;
    const waves = [];

    function floatAttachment() {
      const {floatX, floatY, floatTilt, floatSubmerge, waterTime, phase, lastTime, splashTime, scale} = read();
      if (phase !== 'waiting' && phase !== 'nibble' && phase !== 'bite' && phase !== 'fight')
        return {x:floatX, y:floatY};
      const eye=pose(0, 0, floatTilt, floatSubmerge, waterTime, phase,
        Math.max(0, lastTime - splashTime) / 1000).attachment;
      return {x:floatX+eye.x*scale,y:floatY+eye.y*scale};
    }

    // Волны остаются там, где поплавок сдвинул воду, а не едут за ним.
    function wake(ctx, p, depth, time, phase, scale) {
      const x = p.contactX, y = p.surface;
      const dt = previous ? time - previous.time : Infinity;
      const last = waves[waves.length - 1];
      if (!previous || dt > .25 || dt < 0 || (phase === 'waiting' && previous.phase !== phase)) {
        waves.length = 0;
      } else if (dt > 0) {
        const speed = Math.hypot(x - previous.x, depth - previous.depth) / dt;
        const force = limit(speed / 95) * limit((p.tip + 8) / 12);
        if (force > .09 && (!last || time - last.time > .17)) {
          waves.push({x, y, time, force, scale});
        }
      }
      previous = {x, y, depth, time, phase};
      while (waves.length && time - waves[0].time >= .8) waves.shift();
      for (const w of waves) {
        const t = (time - w.time) / .8;
        ripple(ctx, w.x, w.y, w.scale*(6 + t * (19 + 26 * w.force)), (.18 + .48 * w.force) * (1 - t));
      }
    }

    function drawFloat() {
      const {ctx, floatX, floatY, floatTilt, floatSubmerge, waterTime, phase,
        lastTime, splashTime, currentFish, magic, scale} = read();
      if (floatX < 0) return;
      ctx.save();
      const p = pose(0, 0, floatTilt, floatSubmerge, waterTime, phase,
        Math.max(0, lastTime - splashTime) / 1000);
      wake(ctx, {contactX:floatX+p.contactX*scale,surface:floatY+p.surface*scale,tip:p.tip},
        floatSubmerge, waterTime, phase, scale);
      ctx.translate(floatX,floatY);
      ctx.scale(scale,scale);
      if (currentFish?.id === 'gold' && ['nibble','bite','fight'].includes(phase)) {
        ctx.save();
        magic.sparkle(ctx, waterTime);
        ctx.restore();
      }
      const visible = limit((p.tip + 1) / 6);
      const width = 3 + 6 * limit((p.surface - p.cy + 11) / 14) * limit((15 + p.cy - p.surface) / 7);
      ctx.globalAlpha = .26 * visible;
      ctx.fillStyle = '#0c3639';
      ctx.beginPath();
      ctx.ellipse(p.contactX, p.surface + 1, width + 2, 2.1, 0, 0, turn);
      ctx.fill();
      ctx.globalAlpha = 1;
      // Тонкий слой воды ещё пропускает цвет; глубже контур пропадает.
      const colors = magic.colors;
      for (const below of [true, false]) {
        if (below && p.tip <= -8) continue;
        if (!below && p.tip < -1) continue;
        ctx.save();
        ctx.beginPath();
        ctx.rect(p.cx - 55, p.surface, 110, below ? 8 : -65);
        ctx.clip();
        if (below) ctx.globalAlpha = .19 * limit((p.tip + 8) / 8);
        ctx.translate(p.cx, p.cy);
        ctx.rotate(p.angle);
        body(ctx, colors);
        ctx.restore();
      }
      if (visible) ripple(ctx, p.contactX, p.surface, width + .6 * Math.sin(waterTime * 4), .66 * visible);
      ctx.restore();
    }

    function drawSplash() {
      const {ctx, splashTime, splashX, splashY, phase, lastTime, scale:perspective} = read();
      const t = Math.max(0, lastTime - splashTime) / 600;
      if (t >= 1) return;
      const scale = phase === 'pulling' ? 1 : (phase === 'fight' ? 1 : .73)*perspective;
      ctx.save();
      ctx.translate(splashX, splashY + (phase === 'fight' ? 0 : 5));
      ctx.scale(scale, scale);
      ripple(ctx, 0, 0, 7 + 61 * t, .85 * (1 - t));
      if (t > .14) ripple(ctx, 0, 0, 5 + 44 * (t - .14), .6 * (1 - t));
      // У каждой капли постоянная траектория и своё время падения.
      ctx.fillStyle = '#ebffff';
      for (let i = 0; i < 11; i++) {
        const a = i * 2.4;
        const u = t / (.44 + (i * 7 % 11) * .039);
        if (u >= 1) continue;
        const r = 5 + u * (18 + i * 13 % 25);
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r * .26 - 4 * u * (1 - u) * (11 + i * 17 % 24);
        ctx.globalAlpha = .85 * limit((1 - u) * 4);
        ctx.beginPath();
        ctx.ellipse(x, y, .9 + i % 3 * .26, 1.4 + Math.abs(2 * u - 1), Math.cos(a) * (1 - 2 * u), 0, turn);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawAirFloat(x,y,angle,size){
      const {ctx,magic}=read();
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(angle);
      ctx.scale(size,size);
      body(ctx,magic.colors);
      ctx.restore();
    }

    return {drawFloat, drawSplash, floatAttachment, drawAirFloat};
  }

  window.FishingFloat = {create};
})();
