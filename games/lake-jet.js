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

  // Сложные контуры одинаковы на всех кадрах.
  const paths=new Map();
  function create({sound,haptic,notify,finish}){
    let c,time,hits,targets,shot,won,active,view;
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
    function wake(){
      oval(0,3,78,10,'#00354d80');
      for(let i=0;i<14;i++){
        const k=i/14,a=time*4+i*8;
        oval(Math.sin(a)*9,6+k*45,42*(1-k)+6,2,
          i%3===0?'#fff5b47a':i%2?'#ffa82588':'#ef412766');
      }
      for(let i=0;i<3;i++){
        const k=(time*.69+i/3)%1;
        oval(0,0,61+46*k,6+10*k,null,'rgba(182,251,255,'+(1-k)+')',1.8);
      }
      for(let i=0;i<78;i++){
        const a=i*2.4,k=(time*1.6+i*.37)%1,x=Math.cos(a)*(61+k*31);
        const y=7*Math.sin(a)-k*(1-k)*(9+Math.abs(x)*.63);
        oval(x,y,1+i%4,1+i%3,i%4?'#ffffffdd':'#69e7ff');
      }
    }
    function buoy(t){
      const age=time-t.hit;
      if(age>.85)return;
      const k=t.r/50;
      c.save();c.translate(t.x,t.y+74*k);c.scale(k,k);
      c.globalAlpha*=1-smooth((age-.35)/.5);
      wake();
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
      oval(-6,1,51,50,vertical(-50,51,['#ff9884','#b31827','#53071d','#af291b']),'#731423',2);
      const red=shade(-15,-50,21,50,['#ff6a46','#ff1823','#da0613','#9c0719']);
      const ivory=shade(0,-32,13,35,['#fffef1','#fff1ce','#f6c89d']);
      for(let i=0;i<5;i++){
        const r=50-10*i;
        oval(0,0,r,r,i%2?ivory:red,i?'#95001c66':'#fff8c4',1.1);
      }
      shape('M-44 -13 Q-35 -43 -6 -46 M2 -46 L9 -45',null,'#ffffffce',2.4);
      if(age>=0)oval(0,0,50,50,'rgba(255,255,255,'+(.87*(1-smooth(age/.24)))+')');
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
          box(94,-24-j*21,6,16,2,hits>j?'#7bff28':'#ffc137');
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
        shape('M-7 -7 H0 L7 0 L0 7 H-7 L-1 0Z',hits>i?'#86ff18':'#82afad');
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
      if(water&&k<1)oval(x,y,r*(.5+k*2.3),r*(.1+k*.45),null,'#c7fcff',r*.09*(1-k));
    }
    // Короткое шипение воды и звон диска используют общий звук игры.
    function effect(hit){
      const ac=sound?.();
      if(!ac||ac.state!=='running')return;
      const at=ac.currentTime,g=ac.createGain();
      let source;
      if(hit){
        source=ac.createOscillator();
        source.frequency.setValueAtTime(590+hits*110,at);
        source.frequency.exponentialRampToValueAtTime(1100+hits*120,at+.085);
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
    function start(){
      active=true;time=hits=0;won=Infinity;shot=view=null;
      targets=[0,1,2].map(id=>({id,hit:Infinity}));
    }
    function fire(x,y){
      if(!active||hits===3||shot)return false;
      const auto=x==null&&y==null;
      if(!auto&&(!view||!Number.isFinite(x)||!Number.isFinite(y)))return false;
      let target=null,best=Infinity;
      for(const t of targets){
        if(t.hit!==Infinity)continue;
        if(auto){target=t;break;}
        // Считаем и касание поплавка. При близких целях выбираем ближайший центр.
        const d=Math.hypot(x-t.x,y-t.y);
        if(d<best&&(d<=Math.max(28,t.r*1.24)||
            (Math.abs(x-t.x)<1.32*t.r&&Math.abs(y-t.y-1.24*t.r)<.48*t.r))){
          target=t;best=d;
        }
      }
      shot={target,at:time,u:target?0:x/view.w,v:target?0:y/view.h};
      effect(false);haptic?.(15);
      return true;
    }
    function draw(ctx,w,h,horizon,dt=0){
      if(!active||w<=0||h<=0)return;
      c=ctx;time+=Math.max(0,dt);
      view={w,h,water:horizon};
      const verticalLayout=smooth((1.22-w/h)/.64);
      const mix=(wide,tall)=>wide+(tall-wide)*verticalLayout;
      const age=shot?time-shot.at:Infinity;
      const target=shot?.target;
      if(target&&age>=.27&&target.hit===Infinity){
        target.hit=shot.at+.27;
        if(++hits===3)won=target.hit;
        effect(true);haptic?.([25,36,45]);
        if(hits===3)notify?.('Три попадания!');
      }
      c.save();c.lineCap=c.lineJoin='round';
      gate();
      // Дальняя мишень справа, ближняя слева. Дорожки не пересекаются.
      for(let i=2;i>=0;i--){
        const t=targets[i],a=Math.min(time,t.hit),phase=i*2.7;
        t.r=Math.min(w*mix(.057,.087),h*.076)*[1,.79,.65][i];
        const lane=mix([.185,.355,.519][i],[.207,.43,.72][i]);
        const range=mix([.047,.036,.03][i]*Math.min(1,w/h/1.6),.043);
        t.x=w*(lane+range*Math.sin(a*(.82+i*.15)+phase));
        t.y=horizon+h*(mix([.105,.075,.046][i],[.192,.134,.093][i])+.009*Math.sin(a*1.4+phase))
          +t.r*.05*Math.sin(a*3+phase);
        buoy(t);
      }
      const s=Math.min(w*mix(.00103,.00154),h*.00138);
      const gx=w*mix(.72,.69),gy=h*mix(.502,.6);
      // Стойка водомёта опирается на нос даже на узком экране.
      const foot=h-Math.min(h*.48,w*.80)*.59;
      const metal=c.createLinearGradient(gx-22*s,0,gx+22*s,0);
      [['#193649',0],['#a4ced3',.24],['#fff',.4],['#3d5262',.73],['#152834',1]].forEach(([color,k])=>metal.addColorStop(k,color));
      c.fillStyle=metal;c.fillRect(gx-21*s,gy+60*s,42*s,Math.max(0,foot-gy-60*s));
      let angle=.335,kick=0;
      if(shot){
        const x=target?target.x:shot.u*w;
        const y=target?target.y:Math.max(horizon+h*.025,shot.v*h);
        const aim=smooth(age/.09)*(1-smooth((age-.39)/.27));
        const bearing=Math.atan2(gy-y,gx-x);
        angle+=aim*(Math.max(.22,Math.min(1.86,bearing+.19))-angle);
        kick=8*Math.sin(Math.PI*clamp(age/.23));
        const muzzle=(kick-114)*s;
        if(age<.66)jet(gx+muzzle*Math.cos(angle),gy+muzzle*Math.sin(angle),x,y,8*s,age);
        if(age>=.27)splash(x,y,target?target.r:29*s,age-.27,!target);
        if(age>=.89)shot=null;
      }
      cannon(gx,gy,s,angle,kick);
      c.restore();
      if(time-won>=2.12){
        active=false;
        finish();
      }
    }
    return {start,draw,fire,standing:i=>targets[i]?.hit===Infinity,get hits(){return hits||0;}};
  }
  window.LakeJet={create};
})();
