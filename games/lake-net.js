(() => {
  'use strict';

  const spots = [
    {name:'Тихая бухта', goal:3, ids:['crucian','perch','rudd','bream']},
    {name:'Камыши', goal:5, ids:['tench','pike','roach','carp']},
    {name:'Перекат', goal:7, ids:['grayling','trout','ruffe','zander']},
    {name:'Омут', goal:9, ids:['catfish','wildcarp','burbot','pike']}
  ];
  const key = 'fishingNetArcade1';
  const clamp = (x, lo=0, hi=1) => Math.min(hi, Math.max(lo,x));
  const mix = (a,b,t) => a+(b-a)*t;
  const kg = w => w.toFixed(2).replace('.',',')+' кг';
  const tau = 2*Math.PI;

  function create({onCatch, play, haptic}) {
    const species = window.FishingSpecies.fish.filter(f=>!f.junk);
    const sheet = new Image();
    sheet.src = 'fish.webp';
    const dialog = document.createElement('dialog');
    dialog.className = 'lake-net';
    dialog.setAttribute('aria-label','Моя сеть');
    dialog.innerHTML = `
      <canvas class="ln-water" tabindex="0" aria-label="Выбери место заброса"></canvas>
      <div class="ln-top">
        <button class="ln-back" aria-label="За руль" title="За руль">
          <svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>
        </button>
        <div class="ln-spot"><b></b><span></span></div>
        <div class="ln-goal" title="Рыб поймано / цель">
          <svg viewBox="0 0 44 24"><path fill="currentColor" fill-rule="evenodd" stroke="none" d="M10 10Q18 5 21 5L19 1Q27 1 31 4Q40 4 43 12Q38 20 29 20L23 23L24 20Q16 19 10 14L1 20L4 12L1 4ZM32 10a2 2 0 1 0 4 0a2 2 0 1 0-4 0"/></svg><span></span>
        </div>
        <div class="ln-score" title="Очки"><svg viewBox="0 0 24 24"><path fill="#ffcf32" stroke="#fff499" stroke-width="1.5" d="m12 2 3 6.4 7 1-5 5 1.2 7L12 18l-6.2 3.4 1.2-7-5-5 7-1z"/></svg><span></span></div>
      </div>
      <div class="ln-bottom">
        <div class="ln-tip" role="status"></div>
        <div class="ln-force" hidden>
          <span></span><div><i></i></div>
        </div>
        <button class="ln-lift" hidden>
          <svg viewBox="0 0 24 24"><path d="M12 20V4m-7 7 7-7 7 7"/></svg><span></span>
        </button>
      </div>
      <section class="ln-result" hidden>
        <h2></h2>
        <div class="ln-list"></div>
        <div class="ln-total"></div>
        <button class="ln-again"></button>
      </section>`;
    document.body.append(dialog);
    const find = name => dialog.querySelector('.ln-'+name);
    const canvas = find('water'), c = canvas.getContext('2d');
    const lift = find('lift'), tip = find('tip'), force = find('force');
    const result = find('result'), again = find('again');
    const meter = find('force i'), pressure = find('force span');
    const label = find('lift span');

    let level=0, goal=0, score=0, place;
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (spots[saved?.level] && Number.isInteger(saved.level)) {
        level=saved.level;
        goal=clamp(Number(saved.goal)||0,0,spots[level].goal);
        score=Math.max(0,Number(saved.score)||0);
      }
    } catch { /* Можно играть без сохранения. */ }

    let w,h,top,bottom,rx,ry,unit,frame,last,time=0;
    let phase,age,aim,drag,holder,fish=[],caught=[],drops=[],rings=[];
    let progress,tension,lost,reel,inside,warning;
    const complete = () => goal>=spots[level].goal;
    const target = () => ({x:aim.x*w, y:mix(top,bottom,aim.y)});
    const mass = () => caught.reduce((sum,f)=>sum+f.weight,0);

    function stats(save=false) {
      dialog.dataset.level=level+1;
      find('spot b').textContent=level+1;
      find('spot span').textContent=spots[level].name;
      find('goal span').textContent=goal+'/'+spots[level].goal;
      find('score span').textContent=score;
      if (save) {
        try { localStorage.setItem(key,JSON.stringify({level,goal,score})); }
        catch { /* Прогресс останется до закрытия страницы. */ }
      }
    }

    // Координаты храним в долях акватории: поворот телефона не сбивает заброс.
    function resize() {
      const dpr=Math.min(2,window.devicePixelRatio||1);
      w=canvas.clientWidth;
      h=canvas.clientHeight;
      canvas.width=Math.round(w*dpr);
      canvas.height=Math.round(h*dpr);
      c.setTransform(dpr,0,0,dpr,0,0);
      top=h*.245;
      bottom=Math.min(h*.855,h-Math.max(54,find('bottom').offsetHeight)-14);
      unit=Math.min(w*.31,h*.244);
      rx=unit*(1-level*.072);
      ry=Math.min(rx*.76,(bottom-top)*(.235-level*.014));
      drops=[]; rings=[];
    }

    // У каждой рыбы свои вес и очки с момента появления, в том числе у соседок одного вида.
    function populate() {
      fish=[];
      const rows=w<h ? 4 : 3;
      const groups=Math.max(1,Math.round(w/(unit*3.15)));
      const first=Math.floor(Math.random()*spots[level].ids.length);
      for (let row=0; row<rows; row++) {
        const dir=row%2 ? -1 : 1;
        const speed=dir*(.077+.024*level)*(1+row*.085+Math.random()*.1);
        const shift=(Math.random()-.5)*(.21+.08*level);
        for (let j=0; j<groups; j++) {
          const id=spots[level].ids[(first+row+j)%4];
          const index=species.findIndex(f=>f.id===id);
          const {name,minW,maxW,points}=species[index];
          const image=window.fishFrame(index);
          for (let i=0; i<3; i++) {
            const weight=+(minW+Math.random()*(maxW-minW)).toFixed(2);
            const size=(weight-minW)/(maxW-minW);
            const x=(j+[.31,.61,.43,.69][row]+shift)/groups + dir*(i===0 ? .35 : -.28)*unit/w;
            const y=(row+.5+(i===0 ? 0 : i===1 ? -.195 : .195))/rows;
            fish.push({id,name,weight,points:Math.round(points*(1+.5*size)),
              image,x,y,speed,dir,seed:Math.random()*tau,size:.55+size*.16});
          }
        }
      }
    }

    function change(next,message='') {
      phase=next; age=0;
      dialog.dataset.phase=next;
      tip.textContent=message;
      tip.hidden=!message;
      lift.hidden=next!=='wait' && next!=='pull';
      force.hidden=next!=='pull';
      result.hidden=next!=='result';
      find('bottom').hidden=next==='result';
      if (next==='wait') {
        inside=-1;
        label.textContent='Поднять';
      }
    }

    function start() {
      drag=holder=null;
      caught=[]; lost=0; progress=tension=reel=warning=0;
      aim={x:.5,y:.5};
      change('aim','Коснись воды для заброса');
      stats();
      resize();
      populate();
      canvas.focus({preventScroll:true});
    }

    function splash(x,y,r,count) {
      rings.push({x,y,r,life:1});
      for (let i=0;i<count;i++) {
        const a=tau*Math.random(), v=.45+Math.random();
        drops.push({x:x+r*Math.cos(a),y:y+r*.36*Math.sin(a),
          vx:Math.cos(a)*unit*v,vy:-unit*v*1.55,life:.36+Math.random()*.35});
      }
    }

    function cast() {
      change('fly','Заброс!');
      play?.('cast');
      haptic?.(12);
    }

    function inNet(f) {
      const {x,y}=target();
      return ((f.px-x)/rx)**2+((f.py-y)/ry)**2<=1;
    }

    // Проверяем центр каждой рыбы именно при нажатии, не в конце подъёма.
    function pull(id) {
      if (holder!==null) return;
      if (phase==='wait') {
        const {x,y}=target();
        caught=fish.filter(inNet);
        fish=fish.filter(f=>!caught.includes(f));
        for (const f of caught) {
          f.dx=(f.px-x)/rx;
          f.dy=(f.py-y)/ry;
        }
        splash(x,y,rx,20);
        play?.('hook');
        haptic?.(28);
        if (!caught.length) return change('rise','Мимо!');
        change('pull');
      }
      if (phase==='pull') holder=id;
    }

    function finish() {
      change('result');
      holder=null;
      const list=find('list');
      list.replaceChildren();
      let points=0;
      for (const {id,name,weight,points:value,image} of caught) {
        const row=document.createElement('div');
        const icon=document.createElement('canvas');
        icon.width=140; icon.height=84;
        const {sx,sy,sw,sh}=image;
        const k=Math.min(140/sw,84/sh);
        if (sheet.naturalWidth) icon.getContext('2d').drawImage(sheet,sx,sy,sw,sh,
          (140-sw*k)/2,(84-sh*k)/2,sw*k,sh*k);
        row.append(icon);
        for (const valueText of [name,kg(weight),'+'+value]) {
          const span=document.createElement('span');
          span.textContent=valueText;
          row.append(span);
        }
        list.append(row);
        points+=value;
        onCatch({id,name,weight,points:value},place);
      }
      goal=Math.min(spots[level].goal,goal+caught.length);
      score+=points;
      stats(true);
      const lastSpot=level===spots.length-1;
      find('result h2').textContent=complete() ? (lastSpot?'Все места пройдены!':'Место пройдено!') :
        caught.length?'Твой улов':lost?'Рыба ускользнула!':'Пустая сеть';
      find('total').textContent=caught.length ? 'Всего: '+kg(mass())+'  ·  +'+points+' очк.' :
        lost?'Отпускай кнопку на красном':'Подними сеть, когда рыба внутри';
      again.textContent=complete() ? (lastSpot?'Начать заново':'Дальше: '+spots[level+1].name) : 'Ещё заброс';
      play?.(caught.length?'catch':'slack');
      haptic?.(caught.length?[30,40,55]:18);
      again.focus({preventScroll:true});
    }

    again.onclick=()=>{
      if (complete()) {
        level=(level+1)%spots.length;
        goal=0;
        if (!level) score=0;
        stats(true);
      }
      start();
    };

    function update(dt) {
      time+=dt; age+=dt;
      for (const f of fish) {
        f.x+=f.speed*dt;
        if (f.x>1.12) f.x-=1.24;
        if (f.x<-.12) f.x+=1.24;
        f.px=f.x*w;
        f.py=mix(top,bottom,f.y+.027*Math.sin(time*1.7+f.x*5)+.009*Math.sin(time*3+f.seed));
      }
      const {x,y}=target();
      if (phase==='fly' && age>=.72) {
        change('sink','Сеть погружается');
        splash(x,y-ry*.44,rx,50);
        play?.('splash'); haptic?.(30);
      } else if (phase==='sink' && age>=.45) {
        change('wait','Лови момент');
      }
      if (phase==='wait') {
        const n=fish.filter(inNet).length;
        if (n!==inside) {
          if (n>0 && inside<=0) play?.('nibble');
          inside=n;
          tip.textContent=n?'В сети: '+n:'Жди рыбу';
          lift.classList.toggle('ln-hot',n>0);
        }
      } else if (phase==='pull') {
        const pulling=holder!==null;
        const load=Math.min(1,mass()/12);
        warning-=dt;
        if (pulling) {
          progress+=dt/(1.68+level*.24+load*.66);
          tension+=dt*(.385+level*.07+load*.22);
          reel-=dt;
          if (reel<=0) {
            play?.('reel');
            reel=.31;
            splash(x,y,rx*.74,4);
          }
        } else tension=Math.max(0,tension-dt*.96);
        if (tension>=1 && progress<1) {
          const escaped=caught.pop();
          fish.push(escaped);
          escaped.x=x/w;
          escaped.y=aim.y;
          escaped.speed*=2;
          tension=.15; warning=.62; lost++;
          splash(x,y,rx*.55,22);
          play?.('break'); haptic?.(75);
        }
        pressure.textContent=warning>0?'Ушла!':tension>.74?'Отпусти!':pulling?'Тяни!':'Удерживай';
        force.classList.toggle('ln-red',tension>.74 || warning>0);
        meter.style.left=(tension*100)+'%';
        label.textContent=Math.floor(clamp(progress)*100)+'%';
        if (progress>=1 || !caught.length) {
          holder=null;
          change('rise',caught.length?'Есть улов!':'Сорвалась!');
          splash(x,y,rx*.8,54);
          play?.('splash');
        }
      } else if (phase==='rise' && age>=1.38) finish();
      for (const d of drops) {
        d.x+=d.vx*dt; d.y+=d.vy*dt;
        d.vy+=unit*6*dt; d.life-=dt;
      }
      for (const r of rings) r.life-=dt*1.4;
      drops=drops.filter(d=>d.life>0);
      rings=rings.filter(r=>r.life>0);
    }

    function ellipse(x,y,a,b,fill,stroke,width=1) {
      c.beginPath(); c.ellipse(x,y,a,b,0,0,tau);
      if (fill) { c.fillStyle=fill; c.fill(); }
      if (stroke) { c.strokeStyle=stroke; c.lineWidth=width; c.stroke(); }
    }

    function drawFish(f,x,y,len,active,held=false) {
      if (!sheet.naturalWidth) return;
      const {sx,sy,sw,sh}=f.image;
      const height=len*sh/sw, beat=time*(held?15:8)+f.seed;
      c.save();
      c.translate(x,y);
      c.scale(f.dir,1);
      c.rotate(Math.sin(beat*.55)*(held ? .24 : .065));
      if (!held) ellipse(0,height*.55,len*.43,height*.18,'#023c5644');
      if (active) {
        c.shadowBlur=12;
        c.shadowColor='#fff460';
        c.drawImage(sheet,sx,sy,sw,sh,-len/2,-height/2,len,height);
        c.shadowBlur=0;
      }
      // Хвост ходит из стороны в сторону, а голова остаётся почти неподвижной.
      for (let i=0;i<12;i++) {
        const t=i/12;
        const wave=Math.sin(beat+t*4)*len*.084*Math.max(0,1-t*1.65)**2;
        c.drawImage(sheet,sx+sw*t,sy,sw/12,sh,len*(t-.5),wave-height/2,len/12+.55,height);
      }
      c.restore();
    }

    function line(x,y,u,v,color,width) {
      c.strokeStyle=color; c.lineWidth=width;
      c.beginPath(); c.moveTo(x,y); c.lineTo(u,v); c.stroke();
    }

    function guide(x,y) {
      c.save();
      c.setLineDash([9,8]);
      c.lineDashOffset=-time*15;
      ellipse(x,y,rx,ry,'#9bfff825','#063e52a1',5);
      ellipse(x,y,rx,ry,null,'white',2.6);
      c.setLineDash([]);
      for (let i=0;i<4;i++) {
        const a=i*tau/4;
        const u=x+rx*Math.cos(a),v=y+ry*Math.sin(a);
        ellipse(u,v,5,5,'#ffcc2d','#fff',2);
      }
      const r=unit*.115;
      for (const color of ['#075267','#fff']) {
        const width=color==='#fff'?3:6;
        line(x-r,y,x+r,y,color,width);
        line(x,y-r,x,y+r,color,width);
      }
      c.restore();
    }

    function net() {
      const t=target();
      let x=t.x,y=t.y,a=rx,b=ry,bag=0,air=0;
      if (phase==='fly') {
        const p=clamp(age/.72);
        x=mix(w*.5,x,p); y=mix(h*1.05,y-ry*.44,p)-Math.sin(p*Math.PI)*h*.31;
        a*=.16+.84*p; b*=.2+.8*p;
        air=Math.sin(p*Math.PI);
      } else if (phase==='sink') {
        y-=ry*.44*(1-age/.45);
      } else if (phase==='pull' || phase==='rise' || phase==='result') {
        const p=phase==='pull'?0:phase==='result'?1:1-(1-clamp(age/1.05))**3;
        bag=phase==='pull'?Math.min(1,age*2)*.34+progress*.32:mix(.34+progress*.32,1,p);
        const side=w>h*1.2;
        x=mix(x,w*(side ? .25 : .5),p);
        y=mix(y-ry*.45*progress,h*(side ? .405 : .235),p)-Math.sin(p*Math.PI)*h*.095;
        a=mix(rx*(1-bag*.24),Math.min(w*(side ? .193 : .36),h*.29),p);
        b=mix(ry*(1-bag*.55),a*.22,p);
        air=p;
      }
      const depth=a*bag*.82;
      const stroke=clamp(unit*.022,2,6);
      c.save();
      if (air>0) ellipse(x,mix(t.y,h*.78,bag),a,b*.72,'#00334b38');
      if (bag>.04) {
        for (const s of [-1,0,1]) {
          line(x+s*a,y,x,y-a*.83,'#60391b',stroke*1.5);
          line(x+s*a,y,x,y-a*.83,'#fff0ac',stroke*.72);
        }
        line(x,y-a*.83,x,-10,'#ffe19a',stroke);
      } else {
        line(w*.5,h+5,x,y+b,'#00384670',stroke*1.75);
        line(w*.5,h+5,x,y+b,'#fff0b5ae',stroke*.8);
      }
      // Мешок вытягивается вниз. Рыба находится между задней и передней стенками.
      const mid=y+depth*.52, half=b+depth*.61;
      ellipse(x,mid,a,half,'#05405848','#fff7cc99',stroke*.7);
      caught.forEach((f,i)=>{
        const cols=caught.length>2?2:1, rows=Math.ceil(caught.length/cols);
        const offset=cols===1 || (i===caught.length-1 && i%2===0) ? 0 : (i%2 ? .41 : -.41);
        const xx=mix(f.dx,offset,bag)*a;
        const yy=mix(f.dy,((Math.floor(i/cols)+.5)/rows-.5)*1.3,bag)*half;
        drawFish(f,x+xx,mid+yy,mix(unit*f.size,a*(cols===1?1.12:.82),bag),false,true);
      });
      c.save();
      ellipse(x,mid,a,half);
      c.clip();
      const mesh=a/5;
      for (let i=-12;i<=12;i++) {
        for (const s of [-1,1]) {
          line(x+i*mesh-half*s,mid-half,x+i*mesh+half*s,mid+half,'#fffbd48c',stroke*.44);
        }
      }
      c.restore();
      const hot=phase==='wait' && inside>0;
      ellipse(x,y,a,b,null,'#593f25',stroke*2.35);
      ellipse(x,y,a,b,null,hot?'#81ff76':'#ffce54',stroke*1.54);
      ellipse(x,y-1,a,b,null,'#fffbd8',stroke*.47);
      for (let i=0;i<12;i++) {
        const angle=i*tau/12+(phase==='fly'?age*4:0);
        const u=x+a*Math.cos(angle),v=y+b*Math.sin(angle);
        ellipse(u,v,stroke*1.72,stroke*1.72,i%2?'#fff5ce':'#ff6636','#803d1a',stroke*.42);
        ellipse(u-stroke*.42,v-stroke*.55,stroke*.62,stroke*.45,'white');
      }
      c.restore();
    }

    function paint() {
      c.clearRect(0,0,w,h);
      c.lineCap='round';
      for (const f of fish) {
        const hot=phase==='wait' && inNet(f);
        c.globalAlpha=phase==='result' ? .35 : phase==='wait' && !hot ? .74 : 1;
        drawFish(f,f.px,f.py,unit*f.size,hot);
      }
      c.globalAlpha=1;
      for (const r of rings) {
        c.globalAlpha=r.life*.8;
        ellipse(r.x,r.y,r.r*(2-r.life),r.r*.48*(2-r.life),null,'#c9ffff',3*r.life);
      }
      c.globalAlpha=1;
      if (phase==='aim') guide(target().x,target().y);
      else net();
      for (const d of drops) {
        c.globalAlpha=clamp(d.life*5);
        ellipse(d.x,d.y,unit*.016,unit*.032,'#8de6ff','white',1);
      }
      c.globalAlpha=1;
    }

    function point(x,y) {
      aim.x=clamp(x/w,rx/w,1-rx/w);
      aim.y=clamp((y-top)/(bottom-top),ry/(bottom-top),1-ry/(bottom-top));
    }

    canvas.onpointerdown=e=>{
      if (!e.isPrimary || e.button!==0 || phase!=='aim' || e.clientY<top-12) return;
      drag=e.pointerId;
      canvas.setPointerCapture(drag);
      point(e.clientX,e.clientY);
      tip.textContent='Отпусти для заброса';
    };
    canvas.onpointermove=e=>{
      if (drag===e.pointerId) point(e.clientX,e.clientY);
    };
    canvas.onpointerup=e=>{
      if (drag!==e.pointerId) return;
      drag=null;
      point(e.clientX,e.clientY);
      cast();
      lift.classList.remove('ln-hot');
    };
    canvas.onkeydown=e=>{
      if (phase!=='aim') return;
      const {x,y}=target();
      if (e.key==='Enter'||e.key===' ') cast();
      else if (e.key==='ArrowLeft') point(x-rx*.35,y);
      else if (e.key==='ArrowRight') point(x+rx*.35,y);
      else if (e.key==='ArrowUp') point(x,y-ry*.4);
      else if (e.key==='ArrowDown') point(x,y+ry*.4);
      else return;
      e.preventDefault();
    };
    lift.onpointerdown=e=>{
      if (!e.isPrimary || e.button!==0) return;
      e.preventDefault();
      lift.setPointerCapture(e.pointerId);
      pull(e.pointerId);
    };
    lift.onpointerup=e=>{ if (holder===e.pointerId) holder=null; };
    dialog.onkeydown=e=>{
      if ((phase==='pull'||phase==='wait') && (e.key===' '||e.key==='Enter') && e.target!==find('back')) {
        e.preventDefault();
        if (!e.repeat) pull(e.key);
      }
    };
    dialog.onkeyup=e=>{ if (holder===e.key) holder=null; };
    dialog.oncontextmenu=e=>e.preventDefault();
    function release() {
      drag=holder=null;
      if (phase==='aim') tip.textContent='Коснись воды для заброса';
    }
    dialog.onpointercancel=dialog.onlostpointercapture=release;
    window.addEventListener('blur',release);
    document.addEventListener('visibilitychange',release);
    window.addEventListener('resize',()=>{
      if (!dialog.open) return;
      const portrait=w<h;
      resize();
      if (phase==='aim' && portrait!==(w<h)) populate();
    });
    find('back').onclick=()=>dialog.close();
    dialog.onclose=()=>{
      if (dialog.open) return;
      release();
      cancelAnimationFrame(frame);
    };

    function tick(now) {
      if (!dialog.open) return;
      const dt=clamp((now-last)/1000,0,.065);
      last=now;
      if (!document.hidden) {
        update(dt);
        paint();
      }
      frame=requestAnimationFrame(tick);
    }

    return {
      get level() { return level+1; },
      open(placeName) {
        if (dialog.open) return;
        place=placeName;
        cancelAnimationFrame(frame);
        dialog.showModal();
        start();
        if (complete()) {
          change('result');
          find('list').replaceChildren();
          find('result h2').textContent='Место пройдено!';
          find('total').textContent='Очки: '+score;
          again.textContent=level===spots.length-1?'Начать заново':'Дальше: '+spots[level+1].name;
        }
        last=performance.now();
        tick(last);
      }
    };
  }
  window.LakeNet={create};
})();
