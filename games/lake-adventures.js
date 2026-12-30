(() => {
  'use strict';
  const el=id=>document.getElementById(id);
  const zone={x:31,z:-17,r:22};
  const inside=s=>Math.hypot(s.x-zone.x,s.z-zone.z)<zone.r;
  const star='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/></svg>';
  function create(options){
    const {state,controls,engine,notify,play,haptic,toggleMute,isMuted,onCatch,stop,place}=options;
    const root=el('helm'),menu=el('voyages'),result=el('raceResult'),score=el('missionScore');
    const garage=LakeGarage.create();
    const net=LakeNet.create({...options,onCatch(f,p){onCatch(f,p);garage.earn(5);}});
    const race=LakeRace.create({...options,finish});
    const jet=LakeJet.create({...options,finish:()=>finish(true,jet.hits)});
    let mode='lake',camera=0,home=null,config=garage.config,restricted=false;
    const chase=()=>mode==='day'||mode==='night';
    const refresh=()=>{
      root.dataset.mode=mode;
      root.dataset.camera=camera;
      el('bow').hidden=camera!==1;
      el('spray').hidden=mode!=='jet';
      el('lakeMenu').hidden=mode!=='lake';
      el('anchor').hidden=mode!=='lake';
      el('turboBtn').hidden=!chase();
      el('jetBtn').hidden=mode!=='jet';
      el('cameraBtn').hidden=mode==='jet';
      el('courseBar').hidden=!chase();
      score.classList.remove('danger');
      score.hidden=mode==='lake';
      el('location').hidden=mode!=='lake';
      el('cameraBtn').setAttribute('aria-label','Сменить вид: '+['сзади','за рулём','спереди'][camera]);
    };
    const cup=el('cup'),stages=LakeRace.stages;
    let times=LakeRace.records(),selection=0;
    // Маршрут проходит по открытой воде, не пересекает острова и зону патруля.
    const tokens=[[0,8],[-46,-9],[-78,-56],[-24,-98],[24,-66],[81,-28],[111,25],[28,74]];
    let found=0;
    try{found=Number(localStorage.getItem('lakeTokens1'))&255;}catch{}
    function treasure(){
      for(const [i,[x,z]] of tokens.entries()){
        if(found&(1<<i)||Math.hypot(state.x-x,state.z-z)>4)continue;
        found|=1<<i;
        const complete=found===255;
        garage.earn(complete?170:20);
        const count=found.toString(2).replaceAll('0','').length;
        notify(complete?'Все жетоны! +170 монет':'Жетоны: '+count+'/8 · +20 монет');
        play(complete?'catch':'bait');haptic(35);
        try{localStorage.setItem('lakeTokens1',String(found));}catch{}
      }
    }
    const timeLabel=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
    function menuState(){
      el('lakeCoins').textContent=garage.coins.toLocaleString('ru-RU');
      el('lakeSound').classList.toggle('silent',isMuted());
      menu.querySelector('[data-trip=net]').textContent='Моя сеть · '+net.level;
      menu.querySelector('[data-trip=cup]').textContent='Кубок озера · '+times.filter(Boolean).length+'/6';
    }
    function pause(){
      engine.stop();
      menuState();
      menu.showModal();
    }
    function select(i){
      selection=i;
      const stage=stages[i];
      [...el('cupStages').children].forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
      cup.querySelector('#cupInfo b').textContent=stage.name;
      cup.querySelector('#cupInfo span').textContent=LakeRace.goalText(stage);
    }
    function choose(){
      menu.close();
      el('cupWins').textContent=times.filter(Boolean).length+' / '+stages.length;
      el('cupStages').replaceChildren(...stages.map((s,i)=>{
        const b=document.createElement('button');
        b.disabled=i>0&&!times[i-1];
        b.style.backgroundImage='url(adventure/'+s.art+'.webp)';
        b.innerHTML='<small></small><span></span>';
        b.firstChild.textContent=times[i]?'Лучшее '+timeLabel(times[i]):b.disabled?'Закрыто':'Старт';
        b.lastChild.textContent=(i+1)+'. '+s.name;
        b.onclick=()=>select(i);
        return b;
      }));
      select(Math.min(times.filter(Boolean).length,stages.length-1));
      cup.showModal();
    }
    el('cupBack').onclick=()=>{cup.close();pause();};
    cup.oncancel=e=>{e.preventDefault();el('cupBack').click();};
    el('cupGo').onclick=()=>launch('cup',selection);
    function launch(trip,index=-1){
      if(trip==='cup'&&index<0)return choose();
      menu.close();result.close();cup.close();
      controls.release();
      if(home){
        Object.assign(state,home);
        home=null;
      }
      mode='lake';camera=0;
      if(trip==='garage')garage.open();
      else if(trip==='net'&&!inside(state))net.open(place().name);
      else if(trip!=='lake'){
        // Временная трасса не меняет место, где Дима рыбачил.
        home={x:state.x,z:state.z,heading:state.heading};
        Object.assign(state,{x:0,z:0,heading:0});
        mode=index>=0?(stages[index].night?'night':'day'):trip==='net'?'day':trip;
        if(chase()){
          race.start(mode==='night',index);
          score.innerHTML='<span></span>'+star+'<b></b>';
          const icon=score.querySelector('svg');
          icon.classList.add('won');
          if(race.course.kind==='rescue')icon.remove();
          el('courseBar').firstChild.style.transform='scaleX(0)';
          notify(LakeRace.goalText(race.course));
        }else{
          jet.start();camera=1;score.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg><b></b>';
        }
      }
      refresh();
    }
    function finish(ok,count,cause){
      if(result.open)return;
      const shooting=mode==='jet',level=shooting?-1:race.level;
      const first=level>=0&&!times[level];
      const reward=ok?(shooting?jet.hits*4:count*6+(first?150:30)):0;
      if(reward)garage.earn(reward);
      if(ok&&level>=0){
        const stored=LakeRace.save(level,race.time);
        if(stored)times=stored;
        else times[level]=Math.min(times[level]||Infinity,race.time);
      }
      engine.stop();controls.release();
      result.classList.toggle('lost',!ok);
      const final=level===stages.length-1&&ok;
      el('resultTitle').textContent=shooting?'Все волны пройдены!':final?'Кубок озера твой!':cause;
      const summary=shooting?'Попаданий: '+jet.hits:(race.course.kind==='rescue'?'Круги: ':'Ворота: ')+count+' / '+race.course.total+' · '+timeLabel(race.time);
      el('racePrize').textContent=summary+(reward?' · +'+reward+' монет':'')+(first&&final?' · Золотой след открыт!':'');
      el('nextStage').hidden=level<0;
      el('nextStage').textContent=ok&&!final?'Следующий этап':'К этапам';
      el('nextStage').onclick=()=>{
        result.close();
        if(ok&&!final)launch('cup',level+1);
        else{launch('lake');choose();}
      };
      result.showModal();
      play(ok?'catch':'break');haptic(ok?[35,45,65]:65);
    }
    el('lakePause').onclick=el('lakeMenu').onclick=pause;
    el('resume').onclick=()=>menu.close();
    el('dock').onclick=()=>{launch('lake');stop(false);};
    el('lakeSound').onclick=()=>{toggleMute();el('lakeSound').classList.toggle('silent',isMuted());};
    menu.querySelectorAll('[data-trip]').forEach(b=>b.onclick=()=>launch(b.dataset.trip));
    el('anchor').onclick=()=>inside(state)?launch('day'):stop(true);
    el('retry').onclick=()=>launch(mode,chase()?race.level:-1);
    el('returnLake').onclick=()=>launch('lake');
    result.oncancel=e=>{e.preventDefault();launch('lake');};
    el('cameraBtn').onclick=()=>{camera=(camera+1)%3;refresh();};
    el('turboBtn').onclick=()=>race.turbo();
    el('jetBtn').onclick=()=>jet.fire();
    root.addEventListener('pointerdown',e=>{
      if(mode==='jet'&&!e.target.closest('button,dialog'))jet.fire(e.clientX,e.clientY);
    });
    function tick(dt){
      config=garage.config;
      if(chase()){
        race.tick(dt,config.speed/3.6);
        const course=race.course;
        const status=course.kind==='chase'?Math.ceil(Math.max(0,race.gap))+' м':course.kind==='race'?race.rank()+' место':
          course.kind==='slalom'?timeLabel(Math.max(0,race.limit-race.time)):'Круги';
        const tally=race.stars+'/'+course.goal;
        if(score.firstChild.textContent!==status)score.firstChild.textContent=status;
        if(score.lastChild.textContent!==tally)score.lastChild.textContent=tally;
        score.classList.toggle('danger',course.kind==='chase'&&race.gap<12);
        el('courseBar').firstChild.style.transform='scaleX('+Math.min(1,Math.max(0,-state.z/race.gateZ(course.total-1)))+')';
        const turbo=el('turboBtn');
        turbo.disabled=race.cooldown>0;
        const label=race.boost?'Турбо!':race.cooldown?Math.ceil(race.cooldown)+' с':'Турбо';
        if(turbo.lastChild.textContent!==label)turbo.lastChild.textContent=label;
      }else if(mode==='jet'){
        const tally=jet.progress+(jet.combo>1?' ×'+jet.combo:'');
        if(score.lastChild.textContent!==tally)score.lastChild.textContent=tally;
      }
      else{
        treasure();
        const now=inside(state);
        if(now!==restricted){
          restricted=now;
          el('anchor').classList.toggle('restricted',now);
          if(now)notify('За буйками! Рыбалка вызовет погоню');
        }
      }
    }
    refresh();
    return {tick,refresh,jet,race,zone,tokens,collected:i=>Boolean(found&(1<<i)),
      get champion(){return times.every(Boolean);},get mode(){return mode;},get camera(){return camera;},
      get maxSpeed(){return config.speed/3.6*(chase()&&race.penalty?.6:chase()&&race.boost?1.52:1);},
      get restricted(){return restricted;},get config(){return config;},earn:amount=>garage.earn(amount)};
  }
  window.LakeAdventures={create};
})();
