// Водомёт. Всё рисуется в координатах экрана поверх готового озера.
(() => {
  'use strict';
  const tau=Math.PI*2;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const smooth=x=>clamp(x)**2*(3-2*clamp(x));
  const steel=['#102f48','#8aaac0','#fff','#60809a','#18334b','#edfaff'];
  const gold=['#fff9a6','#ffce06','#ffb400','#b75400','#ffdf32'];
  const orange=['#fff4a8','#ffa400','#ff7200','#bd3400','#f97c00'];
  const aqua=['#caffff','#19eaff','#00a4c0','#005467','#02394c','#07889c'];

  // Очередь поплавков: после попадания на свободную дорожку выплывает следующий.
  const stages=[
    {tip:'Коснись мишени!',line:['red','red','red','red']},
    {tip:'Звезда замедлит мишени',line:['red','star','red','red','star','red']},
    {tip:'Синяя броня: попади дважды',line:['armor','red','star','armor','red','red']},
    {tip:'Лови ныряющие мишени!',line:['dive','star','dive','red','armor','dive','star','dive']},
    {tip:'Попади в знак вопроса!',line:['gift','armor','dive','star','gift','dive','armor','red']},
    {tip:'Финал! Жди корону',line:['dive','gift','armor','star','dive','armor','gift','king']}
  ];
  const strength=kind=>kind==='king'?3:kind==='armor'?2:1;
  const inks={
    red:['#ff6a46','#ff1823','#da0613','#9c0719'],
    armor:['#8defff','#168eff','#1350c4','#182572'],
    star:['#fffda5','#ffcf00','#ff8a00','#c44c00'],
    dive:['#f5aaff','#c53af9','#7825db','#400d86'],
    gift:['#acffde','#00db9d','#00a389','#00614f'],
    king:['#ff90d6','#f63275','#b4004a','#650a35']
  };
  const star='M0 -29 L8 -10 L29 -9 L13 5 L18 26 L0 15 L-18 26 L-13 5 L-29 -9 L-8 -10 Z';
  // Сложные контуры одинаковы на всех кадрах.
  const paths=new Map();
  function create({sound,haptic,notify,finish}){
    let c,time,targets,shot,won,active,view,cursor;
    let hits=0,level=0,combo=0,points=0,goal=stages[0].line.length;
    let next,cleared,motion,slowUntil,wideUntil,scan,lastHint,misses,buttonHint;
    function shade(x,y,u,v,colors){
      const g=c.createLinearGradient(x,y,u,v);
      colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));
      return g;
    }
    const vertical=(y,b,colors)=>shade(0,y,0,b,colors);
    function paint(fill,line,width,path){
      if(fill){c.fillStyle=fill;path?c.fill(path):c.fill();}
      if(line){c.lineWidth=width;c.strokeStyle=line;path?c.stroke(path):c.stroke();}
    }
    function shape(d,fill,line,width=1){
      if(!paths.has(d))paths.set(d,new Path2D(d));
      paint(fill,line,width,paths.get(d));
    }
    function oval(x,y,rx,ry,fill,line,width=1){
      c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);paint(fill,line,width);
    }
    function box(x,y,w,h,r,fill,line,width=1){
      c.beginPath();c.roundRect(x,y,w,h,r);paint(fill,line,width);
    }
    // У каждого буя своя бегущая волна. Пузырьки не скачут на паузе.
    function wake(color,rise){
      oval(0,3,78,10,'#00354d80');
      for(let i=0;i<14;i++){
        const k=i/14,a=time*4+i*8;
        oval(Math.sin(a)*9,6+k*45,42*(1-k)+6,2,
          i%3===0?'#fff5b47a':i%2?'#ffa82588':color+'77');
      }
      for(let i=0;i<3;i++){
        const k=(time*.69+i/3)%1;
        oval(0,0,61+46*k,6+10*k,null,'rgba(182,251,255,'+(1-k)+')',1.8);
      }
      // Две пенистые дуги расходятся от края всплывающего поплавка.
      if(rise<1){
        const k=4*rise*(1-rise);
        for(const side of [-1,1]){
          c.save();c.scale(side,1);
          for(let i=0;i<9;i++){
            const u=i/9;
            oval(46+u*50,-k*(14+25*Math.sin(u*3.1)+9*Math.sin(i*17)),3,6*k,'#beffff');
          }
          c.restore();
        }
      }
      for(let i=0;i<44;i++){
        const a=i*2.4,k=(time*1.6+i*.37)%1,x=Math.cos(a)*(61+k*31);
        const y=7*Math.sin(a)-k*(1-k)*(9+Math.abs(x)*.63);
        oval(x,y,1+i%4,1+i%3,i%4?'#ffffffdd':'#69e7ff');
      }
    }
    function buoy(t){
      const age=time-t.hit;
      if(age>.85)return;
      const k=t.r/50,kind=t.kind==='armor'&&t.hp===1?'red':t.kind;
      const colors=inks[kind],rise=t.rise;
      c.save();c.translate(t.x,t.y+74*k);c.scale(k,k);
      c.globalAlpha*=1-smooth((age-.35)/.5);
      wake(colors[2],rise);
      // Диск уходит за линию воды, на поверхности остаются круги.
      c.beginPath();c.rect(-90,-190,180,197);c.clip();
      c.translate(0,142*(1-rise));
      c.rotate(Math.sin(time*2.9+t.id)*.035);
      // Герметичный поплавок с тёмными ремнями и проушинами.
      box(-60,-26,120,31,15,vertical(-26,5,gold),'#733902',1.7);
      shape('M-59 -10 Q0 -3 59 -10',null,'#723d0980',1.5);
      shape('M-46 -22 Q-31 -26 26 -23 M34 -23 L41 -22',null,'#fffbd1',2.4);
      for(const s of [-1,1]){
        c.save();c.scale(s,1);
        shape('M37 -25 Q45 -16 42 3 L49 2 Q52 -15 43 -25Z',vertical(-25,4,steel),'#332729');
        shape('M17 -26 V-31 Q17 -38 23 -38 Q29 -38 29 -31 V-26',null,'#20313d',6);
        shape('M17 -26 V-31 Q17 -38 23 -38 Q29 -38 29 -31 V-26',null,'#e1faff',2);
        c.restore();
      }
      // Диск откидывается назад вокруг нижней петли.
      c.translate(0,-25);c.scale(1,1-.94*smooth(age/.38));c.translate(0,-49);
      c.scale(1-.08*Math.cos(t.id+time),1);
      oval(-6,1,51,50,vertical(-50,51,colors),'#38213b',2);
      const enamel=shade(-15,-50,21,50,colors);
      const ivory=shade(0,-32,13,35,['#fffef1','#fff1ce','#f6c89d']);
      for(let i=0;i<3;i++){
        const r=50-10*i;
        oval(0,0,r,r,i%2?ivory:enamel,i?'#45153766':'#fff8c4',1.1);
      }
      if(kind==='red'||kind==='dive'){
        oval(0,0,20,20,ivory);oval(0,0,10,10,enamel);
        if(kind==='dive'){
          for(let i=0;i<3;i++){
            const u=(motion+i/3)%1;
            oval(46+8*Math.sin(i+u*5),23-u*65,4+i,4+i,'#a4faffaa','#fff',1.8);
          }
        }
      }else if(kind==='star'){
        c.save();c.rotate(.22*Math.sin(time*4));
        shape(star,vertical(-29,26,gold),'#a84900',5);shape(star,null,'#fffada',2);
        c.restore();
      }else if(kind==='armor'){
        shape('M0 -28 Q12 -19 25 -19 Q27 13 0 29 Q-27 13 -25 -19 Q-12 -19 0 -28Z',vertical(-28,29,steel),'#052f75',2);
        shape('M0 -19 L17 -13 Q16 8 0 20 Q-16 8 -17 -13Z','#105fc4');
        shape('M-6 -6 V6 M6 -6 V6',null,'white',5);
      }else if(kind==='gift'){
        shape('M-14 -11 C-14 -31 17 -29 14 -10 Q13 -4 5 0 Q0 3 0 8',null,'#fff',9);
        oval(0,21,5,5,'#ffec58');
      }else{
        shape('M-25 9 L-29 -19 L-13 -6 L0 -26 L13 -6 L29 -19 L25 9Z',vertical(-26,9,gold),'#fffacc',2);
        for(let i=0;i<3;i++)oval((i-1)*15,19,6,6,i<t.hp?'#ffeb28':'#690325','#fff',1.4);
      }
      shape('M-44 -13 Q-35 -43 -6 -46 M2 -46 L9 -45',null,'#ffffffce',2.4);
      if(time-t.flash<.24)oval(0,0,50,50,'rgba(255,255,255,'+(.87*(1-smooth((time-t.flash)/.24)))+')');
      c.restore();
    }
    function gate(){
      const {w,h,water}=view;
      const open=smooth((time-won-.32)/1.12);
      const size=Math.min(h*.00116,w*.00168);
      c.save();c.translate(w*.51,water+h*.031);c.scale(size,size);
      for(const side of [-1,1]){
        c.save();c.scale(side,1);c.translate(open*45,0);
        // Рваные отражения стоек на воде.
        for(let i=0;i<13;i++){
          oval(102+Math.sin(i*7+time*5)*4,3+i*2.6,15-i*.66,1.3,i%2?'#ffd337a6':'#21ff8b88');
        }
        oval(106,0,26,3,'#022b4c99','#bffbff',1);
        c.save();c.translate(96,-55);c.rotate(open*1.14);
        shape('M0 0 L-66 -30 H-96',null,'#102c45',7);
        shape('M0 -1 L-66 -31 H-96',null,'#f5fcff',2.5);
        c.restore();
        shape('M97 -60 L126 -42 V0 H97Z',shade(98,0,126,0,gold),'#683503',1.4);
        shape('M99 -52 L119 -39 V0 H99Z','#003d46');
        box(87,-78,21,79,4,shade(87,0,108,0,gold),'#472d10',1.6);
        box(91,-72,12,70,3,'#07394a');
        for(let j=0;j<3;j++){
          const lit=level+(points===goal)>j*2+(side===1?1:0);
          box(94,-24-j*21,6,16,2,lit?'#7bff28':'#ffc137');
        }
        box(86,-7,40,8,2,vertical(-7,1,steel));
        if(open>0){
          oval(97,-75,13,13,'rgba(145,255,82,'+open*.4+')');
          const elapsed=time-won-.32;
          if(elapsed<1.01)splash(101,0,17,elapsed,true);
          if(elapsed>.72&&elapsed<1.73)splash(111,0,12,elapsed-.72,true);
        }
        c.restore();
      }
      c.translate(0,-86-36*open);c.scale(1-open*.24,1-open*.24);
      box(-39,-12,78,24,8,vertical(-12,12,['#05756c','#002137']),'#ffdf55',2.5);
      for(let i=0;i<3;i++){
        c.save();c.translate((i-1)*16,0);
        shape('M-7 -7 H0 L7 0 L0 7 H-7 L-1 0Z',points*3>=goal*(i+1)?'#86ff18':'#82afad');
        c.restore();
      }
      c.restore();
    }
    // Сопло и струя пользуются одной точкой поворота, включая отдачу.
    function cannon(x,y,s,angle,kick){
      c.save();c.translate(x,y);c.scale(s,s);
      oval(5,77,75,14,'#03253566');
      shape('M-54 70 L-49 57 H54 L60 70 Q7 88 -54 70Z',vertical(57,81,steel),'#332722',2);
      oval(2,58,52,10,vertical(48,68,orange),'#6b361b',2);
      box(-22,5,50,53,6,shade(-22,0,28,0,steel),'#102535',2);
      shape('M-13 9 L-32 58 L-8 61 L3 22Z',shade(-30,0,3,0,orange),'#923100',2);
      c.rotate(angle);c.translate(kick,0);
      // Латунный обод сопла, бирюзовый ствол и две хромированные стяжки.
      box(-105,-22,78,44,12,vertical(-22,22,aqua),'#033947',2);
      box(-115,-25,19,50,9,vertical(-25,25,orange),'#813312',1.8);
      oval(-111,0,7,23,vertical(-23,23,orange),'#ffe595',1.6);
      oval(-114,0,4,15,'#186080');
      box(-68,-24,12,48,5,vertical(-24,24,steel));
      box(-55,-35,115,70,30,vertical(-35,35,aqua),'#003b50',2);
      box(31,-31,31,62,15,vertical(-31,31,aqua),'#004f61',1.4);
      box(49,-20,29,40,9,vertical(-20,20,orange),'#7a3013',1.4);
      oval(75,0,10,18,vertical(-18,18,['#ff8515','#cb4300']),'#ffd470',2);
      shape('M-44 -27 Q-37 -33 -28 -32 H29 M-90 -19 H-73',null,'#d7ffff',2.4);
      const handle='M-24 -35 Q-24 -49 -13 -49 H13 Q24 -49 24 -35';
      shape(handle,null,'#924003',12);shape(handle,null,vertical(-54,-33,orange),9);
      shape('M-19 -49 Q-14 -53 12 -52',null,'#fff7b6',2);
      // Эмалевый значок с каплей.
      oval(-12,1,25,27,vertical(-26,28,gold),'#664314',1.7);
      oval(-12,1,20,22,vertical(-21,23,['#004064','#099bcf']),'#fff7ae',1.3);
      shape('M-12 -15 C-10 -9 0 0 -2 6 C-5 19 -23 16 -22 5 Q-22 0 -12 -15Z',vertical(-15,15,['white','#9eeaff']));
      shape('M-18 3 Q-20 8 -15 10',null,'white',2.4);
      c.restore();
    }

    // Квадратичная дуга: сначала летит головка струи, затем догоняет хвост.
    function jet(x,y,endX,endY,r,age){
      const start=clamp((age-.39)/.27),end=clamp(age/.27);
      const lift=Math.max(r*3.2,Math.abs(endX-x)*.48);
      const py=u=>y+(endY-y)*u-lift*u*(1-u);
      for(let j=0;j<9;j++){
        c.beginPath();
        for(let i=0;i<=36;i++){
          const u=start+(end-start)*i/36,phase=u*34+j*9-time*32;
          const spread=j<3?0:r*(.35+u)*Math.sin(phase*.31);
          const ax=x+(endX-x)*u+spread*.38;
          const ay=py(u)+spread+Math.sin(phase)*r*.13;
          if(i)c.lineTo(ax,ay);else c.moveTo(ax,ay);
        }
        paint(null,['#a5efff88','#088fdd','#81eaff'][j]||(j%2?'#ffffffed':'#cbffffcb'),
          r*([2.6,1.9,1.36][j]||.14+j*.025));
      }
      for(let i=0;i<64;i++){
        const u=(i*.618+time*2.7)%1;
        if(u<start||u>end)continue;
        const d=r*Math.sin(i*18)*(.6+i%5*.58),b=r*(.07+i%4*.046);
        oval(x+(endX-x)*u+d*.46,py(u)+d,b*1.6,b,i%2?'#fff':'#9aefff');
      }
    }
    function splash(x,y,r,age,water){
      // Разные скорости и углы дают веер крупных капель и мелкой пыли.
      for(let i=0;i<110;i++){
        const a=i*2.4,k=(age-(i%10)*.027)/(.46+i%5*.062);
        if(k<0||k>=1)continue;
        const v=r*(1.1+i%9*.34),dx=Math.cos(a)*v;
        const dy=water?-Math.abs(Math.sin(a))*v:Math.sin(a)*v;
        const px=x+k*dx,py=y+k*dy+k*k*r*2.75;
        const b=r*(.024+i%5*.015)*(1-k);
        if(water&&py>y+r*.22)continue;
        if(i%4===0){
          c.beginPath();c.moveTo(px,py);c.lineTo(px-dx*.13,py-(dy+5.5*k*r)*.13);
          paint(null,'#e1fcffce',b);
        }
        oval(px,py,b,b*1.35,i%3?'#fff':'#34bdff','#defdff',b*.35);
      }
      const k=clamp(age/.78);
      if(water&&k<1){
        for(let i=0;i<3;i++){
          const u=k-i*.16;
          if(u<0)continue;
          oval(x,y,r*(.5+u*2.3),r*(.1+u*.45),null,i===0?'#fff':'#86f9ff',r*.08*(1-k));
        }
      }
    }
    // Короткое шипение воды и звон диска используют общий звук игры.
    function effect(hit){
      const ac=sound?.();
      if(!ac||ac.state!=='running')return;
      const at=ac.currentTime,g=ac.createGain();
      let source;
      if(hit){
        source=ac.createOscillator();
        source.frequency.setValueAtTime(590+Math.min(combo,8)*65,at);
        source.frequency.exponentialRampToValueAtTime(1100+Math.min(combo,8)*85,at+.085);
      }else{
        const buf=ac.createBuffer(1,Math.ceil(ac.sampleRate*.45),ac.sampleRate);
        const data=buf.getChannelData(0);
        let last=0;
        for(let i=0;i<data.length;i++)data[i]=last=last*.8+(Math.random()-.5)*.4;
        source=ac.createBufferSource();source.buffer=buf;
      }
      g.gain.setValueAtTime(.001,at);
      g.gain.linearRampToValueAtTime(hit?.09:.38,at+.025);
      g.gain.exponentialRampToValueAtTime(.001,at+.43);
      source.connect(g);g.connect(ac.destination);source.start(at);source.stop(at+.45);
    }
    function spawn(id){
      const kind=stages[level].line[next++];
      return {id,kind,hp:strength(kind),born:time,phase:next*2.35,
        hit:Infinity,flash:-Infinity,rise:0};
    }
    function beginWave(){
      points=next=motion=scan=0;
      cleared=Infinity;
      const stage=stages[level];
      goal=stage.line.reduce((n,kind)=>n+strength(kind),0);
      targets=[0,1,2].map(spawn);
      notify?.(stage.tip);
      lastHint=time;
    }
    function start(){
      active=true;time=hits=level=combo=slowUntil=wideUntil=misses=0;
      buttonHint=false;
      won=Infinity;shot=view=cursor=null;
      beginWave();
    }
    function hint(text){
      notify?.(text);lastHint=time;
    }
    function explainButton(){
      buttonHint=true;
      hint('Зелёный прицел? Жми каплю!');
    }
    // Касание прощает небольшой промах пальца и попадание в сам поплавок.
    function pick(x,y,button=false){
      let target=null,best=Infinity;
      for(const t of targets){
        if(!t.hp||t.rise<.58)continue;
        const dy=y-t.cy,d=Math.hypot(x-t.x,dy);
        const reach=(button?t.r:Math.max(24,t.r*1.16))*(time<wideUntil?1.55:1);
        const base=!button&&Math.abs(x-t.x)<1.25*t.r&&Math.abs(dy-1.24*t.r)<.43*t.r;
        if(d<best&&(d<=reach||base)){
          target=t;best=d;
        }
      }
      return target;
    }
    function fire(x,y){
      if(!active||!view||cleared!==Infinity||shot||!targets.some(t=>t.hp&&t.rise>=.58))return false;
      const button=x==null&&y==null;
      if(button){x=cursor.x;y=cursor.y;}
      if(!Number.isFinite(x)||!Number.isFinite(y))return false;
      // Решение принимается в момент касания. Нырок во время полёта не отменит попадание.
      const target=pick(x,y,button);
      shot={target,button,at:time,u:x/view.w,v:y/view.h,wide:time<wideUntil};
      effect(false);haptic?.(15);
      return true;
    }
    function impact(){
      shot.done=true;
      const t=shot.target;
      if(!t){
        combo=0;misses++;
        if(shot.button&&time-lastHint>1.3&&(!buttonHint||misses===2))explainButton();
        else if(misses===3)hint('Коснись самой мишени');
        return;
      }
      hits++;points++;combo++;misses=0;
      t.flash=time;
      if(--t.hp===0)t.hit=time;
      effect(true);haptic?.([20,28,30]);
      const gift=t.kind==='gift';
      if(t.kind==='star'||(gift&&Math.random()<.5)){
        slowUntil=time+5;
        shot.bonus='Медленнее!';
      }else if(gift||combo%4===0){
        wideUntil=time+5;
        shot.bonus='Широкая струя!';
      }
      if(points===goal){
        cleared=time;
        if(level===stages.length-1){
          won=time;
          hint('Победа! Ворота открыты!');
        }else hint('Волна '+(level+1)+' пройдена!');
      }else if(t.hp&&time-lastHint>1.6)hint(t.hp===2?'Ещё два раза!':'Ещё раз!');
    }
    function layout(w,h,horizon,mix,dt){
      const speed=time<slowUntil ? .36 : 1;
      motion+=dt*speed;
      scan+=dt*(.92+level*.045);
      const left=mix(.128,.174),step=mix(.196,.302);
      const lanes=[mix(.154,.197),mix(.107,.124),mix(.145,.097)];
      for(let i=0;i<3;i++){
        let t=targets[i];
        const line=stages[level].line;
        if(time-t.hit>1.12&&next<line.length){
          // Для финальной короны освобождаем всё озеро.
          if(line[next]==='king'){
            if(i!==1||targets.some(b=>time-b.hit<1.12))continue;
            hint('В корону три раза!');
          }
          t=targets[i]=spawn(i);
        }
        if(time-t.hit>.85)continue;
        // Звезда идёт восьмёркой, тяжёлый щит плывёт медленнее. Корона меняет берег.
        const king=t.kind==='king',starry=t.kind==='star';
        const pace=t.kind==='armor' ? .72 : starry ? 1.26 : 1;
        const a=motion*(.83+.24*level)*pace+t.phase;
        const dx=king?Math.sin(a*.78):level<2||starry?Math.sin(a):.74*Math.sin(a)+.26*Math.sin(2.4*a);
        const dy=starry?Math.sin(2*a):Math.sin(a*(level<3?1.7:2)+i);
        const amp=mix(.047,.054)*(.52+.1*level);
        const float=Math.sin(a*2.5)*.004;
        if(t.hit===Infinity){
          t.u=left+step*i+dx*(king?step*.84:amp);
          t.v=lanes[i]+dy*(.006+level*.004+(starry ? .012 : 0))+float;
          const depth=(motion*.25+t.phase)%1;
          const dive=t.kind==='dive'?smooth((depth-.68)/.1)*(1-smooth((depth-.9)/.1)):0;
          if(shot?.target!==t)t.rise=smooth((time-t.born)/.36)*(1-dive);
        }
        t.r=Math.min(w*mix(.061,.083),h*.078)*(king?1.18:[1,.92,.89][i]);
        t.x=w*t.u;t.y=horizon+h*t.v;
        t.cy=t.y+2.84*t.r*(1-t.rise);
      }
      // Прицел скользит по дорожкам, не следуя за самими мишенями.
      const u=1-1.35*Math.cos(scan),i=u<1?0:1;
      const x=w*(left+u*step),y=horizon+h*(lanes[i]+(lanes[i+1]-lanes[i])*clamp(u-i));
      cursor={x,y,ready:!!pick(x,y,true)};
    }
    function sight(){
      if(cleared!==Infinity)return;
      const {x,y,ready}=cursor;
      const size=Math.max(14,Math.min(26,view.w*.045,view.h*.048));
      c.save();c.translate(x,y);
      // Дуга показывает, когда можно снова нажать каплю.
      if(shot){
        const k=clamp((time-shot.at)/.89);
        oval(0,0,size,size,null,'#00334c88',4);
        c.beginPath();c.arc(0,0,size,-tau/4,tau*(k-.25));paint(null,'#cffbffcc',2.5);
        c.restore();return;
      }
      const color=ready?'#80ff33':'#fff';
      if(ready)oval(0,0,size*1.15,size*1.15,'#58ff6633',color,2);
      for(const edge of [true,false]){
        c.beginPath();
        for(let i=0;i<4;i++){
          c.moveTo(size*.66,0);c.lineTo(size*1.24,0);
          c.moveTo(size*Math.cos(.26),size*Math.sin(.26));c.arc(0,0,size,.26,1.31);
          c.rotate(Math.PI/2);
        }
        paint(null,edge?'#043047':color,edge?5:2.5);
      }
      oval(0,0,3,3,color,'#033348',1.5);
      c.restore();
    }
    function reward(x,y,r,age){
      const k=clamp(age/.65);
      c.save();c.translate(x,y-r*(1.15+k));c.globalAlpha=1-k**4;
      const size=Math.max(16,Math.min(26,r*.7));
      c.font='900 '+size+'px Arial';c.textAlign='center';
      c.lineWidth=4;c.strokeStyle='#00334f';c.fillStyle='#ffea50';
      const text=shot.bonus||(shot.target.hp?'Ещё!':combo>1?'×'+combo:'+1');
      const pad=6+c.measureText(text).width/2;
      const px=Math.max(pad-x,Math.min(0,view.w-x-pad));
      c.strokeText(text,px,0);c.fillText(text,px,0);
      c.restore();
    }
    function celebrate(){
      const {w,h,water}=view;
      const age=time-cleared;
      if(age<0)return;
      // Салют из водяных фонтанов и золотых звёзд над воротами.
      const final=won!==Infinity;
      if(final){
        const r=Math.min(w,h)*.07;
        for(const side of [-1,1]){
          const x=w*.51+side*r*3.7;
          for(let i=0;i<3;i++){
            const elapsed=age-i*.51;
            if(elapsed>0&&elapsed<1)splash(x+side*i*r,water+h*.115,r,elapsed,true);
          }
        }
      }
      for(let i=0;i<(final?72:18);i++){
        const k=(age-(i%6)*.09)/(final?1.55:.89);
        if(k<0||k>1)continue;
        const side=i%2?1:-1;
        const x=w*(.51+side*(.06+k*(.08+i%11*.045)));
        const y=water+h*(.07+k*(k-.93)*(1+i%7*.16));
        const s=Math.min(w,h)*.00053*(1+i%3*.45)*(1-k*k);
        c.save();c.translate(x,y);c.rotate(k*9+i);c.scale(s,s);
        if(i%3===0)shape(star,'#ffde19','#fff9bd',4);
        else box(-8,-17,16,34,4,['#fff','#20f5ff','#ff5063','#71ff89'][i%4]);
        c.restore();
      }
    }
    function draw(ctx,w,h,horizon,dt=0){
      if(!active||w<=0||h<=0)return;
      c=ctx;dt=Math.max(0,dt);time+=dt;
      view={w,h,water:horizon};
      const verticalLayout=smooth((1.22-w/h)/.64);
      const mix=(wide,tall)=>wide+(tall-wide)*verticalLayout;
      if(time-cleared>=1.55&&won===Infinity){level++;beginWave();}
      layout(w,h,horizon,mix,dt);
      const age=shot?time-shot.at:Infinity;
      const target=shot?.target;
      if(shot&&!shot.done&&age>=.27)impact();
      if(shot&&age>=.89)shot=null;
      if(!buttonHint&&level===0&&time-lastHint>3.1&&!hits&&!shot)explainButton();
      c.save();c.lineCap=c.lineJoin='round';
      gate();
      for(let i=2;i>=0;i--){
        const t=targets[i];
        if(time<slowUntil&&t.hp)oval(t.x,t.y+1.5*t.r,1.55*t.r,.26*t.r,'#bffaff99','#ddffff',2);
        buoy(t);
      }
      sight();
      const s=Math.min(w*mix(.00103,.00154),h*.00138);
      const gx=w*mix(.74,.67),gy=h*mix(.535,.633);
      // Стойка водомёта опирается на нос даже на узком экране.
      const foot=h-Math.min(h*.48,w*.80)*.59;
      const metal=c.createLinearGradient(gx-22*s,0,gx+22*s,0);
      [['#193649',0],['#a4ced3',.24],['#fff',.4],['#3d5262',.73],['#152834',1]].forEach(([color,k])=>metal.addColorStop(k,color));
      c.fillStyle=metal;c.fillRect(gx-21*s,gy+60*s,42*s,Math.max(0,foot-gy-60*s));
      let angle=.335,kick=0;
      if(time<wideUntil){
        const k=(wideUntil-time)/5;
        c.beginPath();c.arc(gx,gy,62*s,-tau/4,tau*(k-.25));
        paint(null,'#fff479',6*s);
      }
      if(shot){
        const x=target?target.x:shot.u*w;
        const y=target?target.cy:Math.max(horizon+h*.025,shot.v*h);
        const aim=smooth(age/.09)*(1-smooth((age-.39)/.27));
        const bearing=Math.atan2(gy-y,gx-x);
        angle+=aim*(Math.max(.12,Math.min(2.42,bearing+.19))-angle);
        kick=8*Math.sin(Math.PI*clamp(age/.23));
        const muzzle=(kick-114)*s;
        if(age<.66)jet(gx+muzzle*Math.cos(angle),gy+muzzle*Math.sin(angle),x,y,(shot.wide?14:8)*s,age);
        if(age>=.27){
          splash(x,y,target?target.r:29*s,age-.27,!target);
          if(target)reward(x,y,target.r,age-.27);
        }
      }
      cannon(gx,gy,s,angle,kick);
      celebrate();
      c.restore();
      if(time-won>=2.55){
        active=false;
        finish();
      }
    }
    return {start,draw,fire,standing:i=>targets?.[i]?.hit===Infinity,
      get hits(){return hits;},get wave(){return level+1;},get waves(){return stages.length;},
      get progress(){return points+'/'+goal;},get combo(){return combo;}};
  }
  window.LakeJet={create};
})();
