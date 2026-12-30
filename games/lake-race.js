(() => {
  'use strict';
  // Каждый маршрут задаёт своё условие финиша. Две погони доступны и вне кубка.
  const stages=[
    {name:'Гонка у маяка',kind:'race',total:22,goal:8,rank:2,art:'cup'},
    {name:'Бухта спасателей',kind:'rescue',total:24,goal:12,art:'net-lake'},
    {name:'Каменный пролив',kind:'slalom',total:26,goal:16,art:'menu0'},
    {name:'Большой обгон',kind:'race',total:30,goal:15,rank:1,art:'cup'},
    {name:'Уйти от патруля',kind:'chase',total:32,goal:18,art:'menu1'},
    {name:'Ночной финал',kind:'race',total:36,goal:20,rank:1,night:true,art:'menu2'}
  ];
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  const key='dimaLakeCup1';
  function records(){
    try{
      const data=JSON.parse(localStorage.getItem(key));
      return stages.map((_,i)=>Number.isFinite(data?.[i])&&data[i]>0?data[i]:0);
    }catch{return stages.map(()=>0);}
  }
  function save(index,time){
    const times=records();
    if(index<0||index>=stages.length||index&& !times[index-1])return;
    times[index]=Math.min(times[index]||Infinity,time);
    try{localStorage.setItem(key,JSON.stringify(times));}catch{}
    return times;
  }
  function goalText(stage){
    if(stage.kind==='rescue')return 'Собери '+stage.goal+' кругов из '+stage.total;
    const gates=stage.goal+' ворот из '+stage.total;
    if(stage.kind==='race')return (stage.rank===1?'1-е место':'1-е или 2-е место')+' · '+gates;
    if(stage.kind==='chase')return 'Уйди от патруля и пройди '+gates;
    return 'Пройди '+gates+' до конца отсчёта';
  }
  function create({state,notify,sound,haptic,finish,play}){
    let elapsed,gap,next,stars,boost,cooldown,warning,done,level,course,started,streak,limit;
    let gates=[],logs=[],rivals=[],flash=null,penalty=0;
    const gateX=i=>gates[i]?.x??0;
    const gateZ=i=>gates[i]?.z??Infinity;
    const rank=()=>1+rivals.filter(r=>r.z> -state.z).length;
    const beamX=()=>10*Math.sin(elapsed*.9);
    const bridgeDistance=()=>Math.abs((-state.z+616)%616-132);
    function start(dark,index=-1){
      level=index;
      course=stages[index]||{kind:'chase',goal:dark?17:13,total:dark?28:24,night:dark,name:dark?'Ночная погоня':'Дневная погоня'};
      elapsed=next=stars=boost=cooldown=warning=streak=penalty=0;
      gap=48;done=started=false;flash=null;
      const pattern=[0,-1,1,1,-1,0,1,-1,0,-1,1,0,1,1,-1,-1,0,1,-1,1,0,-1,-1,1,0,1,-1,0,-1,1,1,0,-1,1,0,-1];
      let z=0;
      gates=Array.from({length:course.total},(_,i)=>{
        const sign=i===0?0:pattern[(i+Math.max(0,level)*3)%pattern.length];
        z+=i===0?54:58+(i*7%5)*4;
        return {x:sign*(7.5+(i%3)*1.25),z};
      });
      // Между воротами есть свободный коридор. Бревно лежит в стороне от него.
      limit=150;logs=[];
      for(let i=1;i<gates.length;i++){
        if((i+level)%3===0||level===0&&i<5)continue;
        const mid=(gateX(i)+gateX(i-1))/2;
        logs.push({x:mid>0?-6-i%4:6+i%4,z:(gateZ(i)+gateZ(i-1))/2,hit:false});
      }
      rivals=course.kind==='race'?[{x:-6,z:5,speed:0},{x:6,z:5,speed:0}]:[];
    }
    function siren(){
      const ac=sound();
      if(!ac)return;
      const t=ac.currentTime,osc=ac.createOscillator(),gain=ac.createGain();
      osc.frequency.setValueAtTime(460,t);
      osc.frequency.exponentialRampToValueAtTime(805,t+.24);
      osc.frequency.exponentialRampToValueAtTime(430,t+.65);
      gain.gain.setValueAtTime(0,t);
      gain.gain.linearRampToValueAtTime(.043,t+.05);
      gain.gain.linearRampToValueAtTime(0,t+.65);
      osc.connect(gain);gain.connect(ac.destination);osc.start(t);osc.stop(t+.66);
    }
    function turbo(){
      if(cooldown||done)return;
      boost=2.7;cooldown=7;play('cast',{seconds:.6,depth:1});haptic(38);
    }
    function opponents(dt,base){
      for(const [i,r] of rivals.entries()){
        const side=i?1:-1;
        const lead=r.z+state.z;
        const factor=(level===0?.89:level===3?.975:1.005)+.041*side+.07*Math.sin(elapsed*.46+i*3);
        // Лодки идут своим ходом. Сокращаем слишком большой отрыв, но не переносим их.
        const chase=clamp((-lead-12)*.15,0,base*.42);
        const target=base*factor+clamp(-lead*.037,-1.7,2.1)+chase;
        r.speed+=clamp(target-r.speed,-5*dt,6.6*dt);
        r.z+=r.speed*dt;
        const desired=side*(4.9+1.65*Math.sin(r.z*.039+i));
        const avoid=Math.abs(lead)<10&&Math.abs(desired-state.x)<4;
        r.x+=clamp((avoid?state.x+(desired<state.x?-4:4):desired)-r.x,-4*dt,4*dt);
      }
    }
    function stop(win,cause){
      done=true;
      finish(win,stars,cause);
    }
    function tick(dt,base){
      if(done||dt<=0)return;
      if(!started&&state.speed<=0)return;
      if(!started)limit=Math.ceil(gates.at(-1).z/base*1.14+5);
      started=true;
      elapsed+=dt;
      cooldown=Math.max(0,cooldown-dt);boost=Math.max(0,boost-dt);
      penalty=Math.max(0,penalty-dt);
      opponents(dt,base);
      if(course.kind==='chase'){
        const beam=course.night&&bridgeDistance()>24&&Math.abs(state.x-beamX())<2.8;
        const chase=base*(course.night?.93:.88)+(beam?2.3:0);
        if(elapsed>2)gap=clamp(gap+(state.speed*Math.cos(state.heading)-chase)*dt,0,58);
        warning-=dt;
        if(warning<=0){siren();warning=gap<12?2.8:9;}
        if(!gap)return stop(false,'Патруль догнал!');
      }
      if(course.kind==='slalom'&&elapsed>limit)return stop(false,'Время вышло');
      const distance=-state.z;
      for(const log of logs){
        if(log.hit||Math.abs(distance-log.z)>1.8||Math.abs(state.x-log.x)>3.45)continue;
        log.hit=true;state.speed*=.46;boost=0;penalty=1;streak=0;
        play('splash',{depth:1});haptic([50,28,40]);flash={text:'Бревно!',at:elapsed,bad:true};
      }
      if(distance<gateZ(next))return;
      const hit=Math.abs(state.x-gateX(next))<=(course.kind==='rescue'?4.3:6);
      if(hit){
        stars++;streak++;gap=Math.min(58,gap+6);haptic(25);play('bait');
        if(streak%3===0){boost=Math.max(boost,2);cooldown=0;}
        flash={text:streak%3===0?'Серия! Турбо':course.kind==='rescue'?'+1 круг':'+1',at:elapsed};
      }else{
        streak=0;gap-=7;play('splash',{depth:.6});haptic([30,40,30]);
        flash={text:'Мимо',at:elapsed,bad:true};
      }
      next++;
      if(course.kind==='chase'&&gap<=0)return stop(false,'Патруль догнал!');
      if(next===course.total){
        if(stars<course.goal)return stop(false,course.kind==='rescue'?'Мало кругов':'Мало ворот');
        if(course.rank&&rank()>course.rank)return stop(false,'Финиш: '+rank()+' место');
        stop(true,course.kind==='race'?rank()+' место!':course.kind==='chase'?'Оторвались!':'Этап пройден!');
      }
    }
    return {start,tick,turbo,gateX,gateZ,beamX,bridgeDistance,rank,
      get course(){return course;},get level(){return level;},get started(){return started;},get limit(){return limit;},
      get logs(){return logs;},get rivals(){return rivals;},get flash(){return flash;},
      get next(){return next;},get stars(){return stars;},get penalty(){return penalty;},
      get gap(){return gap;},get boost(){return boost;},get cooldown(){return cooldown;},get time(){return elapsed;}};
  }
  window.LakeRace={create,stages,goalText,records,save};
})();
