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
    const jet=LakeJet.create({...options,finish:()=>finish(true,3)});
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
      score.hidden=mode==='lake';
      el('location').hidden=mode!=='lake';
      el('cameraBtn').setAttribute('aria-label','Сменить вид: '+['сзади','за рулём','спереди'][camera]);
    };
    function countNet(){
      menu.querySelector('[data-trip=net]').textContent='Моя сеть · '+net.ready+'/6';
    }
    let netTimer;
    menu.onclose=()=>clearInterval(netTimer);
    function pause(){
      engine.stop();
      clearInterval(netTimer);
      netTimer=setInterval(countNet,1000);
      el('lakeCoins').textContent=garage.coins.toLocaleString('ru-RU');
      el('lakeSound').classList.toggle('silent',isMuted());
      countNet();
      menu.showModal();
    }
    function launch(trip){
      menu.close();result.close();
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
        mode=trip==='net'?'day':trip;
        if(chase()){
          race.start(mode==='night');
          score.innerHTML=star.repeat(5)+'<b></b>';
          notify('Пройди 3 пары зелёных буйков');
        }else{
          jet.start();camera=1;score.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg><b></b>';
        }
      }
      refresh();
    }
    function finish(ok,count){
      if(result.open)return;
      const reward=ok?(mode==='jet'?45:count*(mode==='night'?35:25)):0;
      if(reward)garage.earn(reward);
      engine.stop();controls.release();
      result.classList.toggle('lost',!ok);
      el('resultTitle').textContent=ok?(mode==='jet'?'Ворота открыты!':'Оторвались!'):(race.next===5?'Не хватило звёзд':'Патруль догнал!');
      el('racePrize').textContent=(mode==='jet'?'Мишени: 3 из 3':'Звёзды: '+count+' из 5')+(reward?'  ·  +'+reward+' монет':'');
      result.showModal();
      play(ok?'catch':'break');haptic(ok?[35,45,65]:65);
    }
    el('lakePause').onclick=el('lakeMenu').onclick=pause;
    el('resume').onclick=()=>menu.close();
    el('dock').onclick=()=>{launch('lake');stop(false);};
    el('lakeSound').onclick=()=>{toggleMute();el('lakeSound').classList.toggle('silent',isMuted());};
    menu.querySelectorAll('[data-trip]').forEach(b=>b.onclick=()=>launch(b.dataset.trip));
    el('anchor').onclick=()=>inside(state)?launch('day'):stop(true);
    el('retry').onclick=()=>launch(mode);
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
        for(let i=0;i<5;i++)score.children[i].classList.toggle('won',i<race.stars);
        const gap=Math.max(0,Math.round(race.gap))+' м';
        if(score.lastChild.textContent!==gap)score.lastChild.textContent=gap;
        score.classList.toggle('danger',race.gap<12);
        const turbo=el('turboBtn');
        turbo.disabled=race.cooldown>0;
        const label=race.boost?'Турбо!':race.cooldown?Math.ceil(race.cooldown)+' с':'Турбо';
        if(turbo.lastChild.textContent!==label)turbo.lastChild.textContent=label;
      }else if(mode==='jet')score.lastChild.textContent=jet.hits+' / 3';
      else{
        const now=inside(state);
        if(now!==restricted){
          restricted=now;
          el('anchor').classList.toggle('restricted',now);
          if(now)notify('За буйками! Рыбалка вызовет погоню');
        }
      }
    }
    refresh();
    return {tick,refresh,jet,race,zone,get mode(){return mode;},get camera(){return camera;},
      get maxSpeed(){return config.speed/3.6*(chase()&&race.boost?1.52:1);},
      get restricted(){return restricted;},get config(){return config;},earn:amount=>garage.earn(amount)};
  }
  window.LakeAdventures={create};
})();
