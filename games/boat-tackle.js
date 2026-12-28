(function(){
  'use strict';

  const storageKey='fishingBoatTackle1';
  function remember(rod,lure){
    try {localStorage.setItem(storageKey,JSON.stringify({rod,lure}));} catch {}
  }
  function savedRig(){
    try {return JSON.parse(localStorage.getItem(storageKey));} catch {return null;}
  }
  function useShoreBait(){
    const saved=savedRig();
    if(saved?.lure) remember(saved.rod,null);
  }
  const rods=[
    {name:'Волна',color:'#2385df',power:1,reel:1},
    {name:'Маяк',color:'#f67a22',power:1.2,reel:.9},
    {name:'Стрела',color:'#19945c',power:.9,reel:1.15}
  ];

  // Порядок совпадает с ячейками рисунка. Коды не пересекаются с подарками журнала.
  const lures=[
    {id:'boat-spoon-silver',name:'Серебристая блесна'},
    {id:'boat-spoon-gold',name:'Золотая блесна'},
    {id:'boat-spoon-red',name:'Красная блесна'},
    {id:'boat-plug-silver',name:'Серебристый воблер'},
    {id:'boat-plug-gold',name:'Золотой воблер'},
    {id:'boat-plug-red',name:'Красный воблер'}
  ];
  const boosts=[
    {trout:9,grayling:9,perch:2,salmon:10},
    {pike:10,zander:9,bream:3,sturgeon:10},
    {perch:5,rudd:5,roach:2,chub:10},
    {zander:13,pike:7,burbot:8,asp:10},
    {carp:10,wildcarp:9,tench:4,amur:10},
    {catfish:17,burbot:12,pike:5,ide:10}
  ];

  function art(type,index){
    const span=document.createElement('span');
    span.className='boat-'+type+'-art';
    if(type==='lure') span.dataset.symbol=index<3?'🎣':'🐟';
    span.setAttribute('aria-hidden','true');
    span.style.backgroundPosition=(index%3)*50+'% '+Math.floor(index/3)*100+'%';
    return span;
  }

  function create({logbook,play,localFish=()=>null}){
    const saved=savedRig();
    let rod=rods.find(r=>r.color===saved?.rod) || rods[0];
    let lure=makeLure(lures.findIndex(item=>item.id===saved?.lure));
    let pendingRod, pendingIndex;

    function makeLure(index){
      return index<0 ? null : {name:lures[index].name,art:art('lure',index),index};
    }

    // Проверяем подарки заново: игрок может открыть новый вид между забросами.
    function lockedSpecies(){
      const unlocked=new Set(logbook.available().map(b=>b.unlock));
      return new Set(FishingBait.baits.filter(b=>b.unlock && !unlocked.has(b.unlock)).map(b=>b.unlock));
    }
    function baitId(){
      const bait=logbook.bait;
      return bait.unlock && lockedSpecies().has(bait.unlock) ? 'worm' : bait.id;
    }
    function chanceId(index){
      return index<0 ? baitId() : index<3 ? 'spoon' : 'plug';
    }
    function pool(index,previous,local){
      const locked=lockedSpecies();
      return FishingSpecies.fish.filter(f=>f.id!=='gold' && !locked.has(f.id)).map(fish=>{
        // Остальная рыба тоже может клюнуть. Повтор и сапог считаем как в FishingBait.
        const base=fish.junk ? .05 : fish.rarity*(boosts[index][fish.id] || .2)*(local?.includes(fish.id)?3:1);
        return {fish,weight:fish.name===previous ? base*.25 : base};
      });
    }
    function choose(previous,random=Math.random,streak=logbook.streak || 0,local){
      if(!lure) return FishingBait.choose(baitId(),previous,random,streak,local);
      const roll=random(), chance=FishingBait.goldChance(chanceId(lure.index))/100;
      if(streak>=FishingBait.limit || roll<chance) return FishingSpecies.fish.find(f=>f.id==='gold');
      const list=pool(lure.index,previous,local);
      let value=(roll-chance)/(1-chance)*list.reduce((sum,item)=>sum+item.weight,0);
      for(const {fish,weight} of list){
        value-=weight;
        if(value<0) return fish;
      }
      return list[list.length-1].fish;
    }
    function targetsFor(index){
      if(index<0) return FishingBait.targets(baitId(),localFish());
      const list=pool(index,null,localFish()).filter(item=>!item.fish.junk)
        .sort((a,b)=>b.weight-a.weight).map(item=>item.fish);
      list.push(FishingSpecies.fish.find(f=>f.id==='gold'));
      return list;
    }

    const dialog=document.createElement('dialog');
    dialog.className='boat-tackle';
    dialog.setAttribute('aria-label','Снасти катера');
    dialog.innerHTML=`
      <div class="panel-top">
        <h2>Снасти катера</h2>
        <button class="round" aria-label="Закрыть без изменений">×</button>
      </div>
      <section class="bt-rods">
        <h3>Спиннинг</h3>
        <div class="bt-grid"></div>
        <p class="bt-stats" aria-live="polite"></p>
      </section>
      <section class="bt-lures">
        <h3>Блёсны</h3>
        <div class="bt-grid"></div>
        <h3>Воблеры</h3>
        <div class="bt-grid"></div>
      </section>
      <button class="bt-bait bt-option"></button>
      <div class="bt-preview" aria-live="polite"><p></p><strong></strong></div>
      <button class="primary">Выбрать снасти</button>`;
    const find=selector=>dialog.querySelector(selector);
    const [rodGrid,spoons,plugs]=dialog.querySelectorAll('.bt-grid');
    const baitButton=find('.bt-bait');

    function option(grid,picture,label,name,select){
      const button=document.createElement('button');
      button.className='bt-option';
      button.setAttribute('aria-label',name);
      button.append(picture,label);
      button.addEventListener('click',()=>{ select(); refresh(); });
      grid.append(button);
      return button;
    }
    const rodButtons=rods.map((r,i)=>option(rodGrid,art('rod',i),r.name,r.name,()=>{ pendingRod=r; }));
    const colors=['Серебро','Золото','Красный'];
    const lureButtons=lures.map((item,i)=>option(i<3?spoons:plugs,art('lure',i),
      colors[i%3],item.name,()=>{ pendingIndex=i; }));
    baitButton.addEventListener('click',()=>{ pendingIndex=-1; refresh(); });
    find('.round').addEventListener('click',()=>dialog.close());
    find('.primary').addEventListener('click',()=>{
      rod=pendingRod;
      lure=makeLure(pendingIndex);
      remember(rod.color,lures[pendingIndex]?.id || null);
      dialog.close();
      document.dispatchEvent(new Event('boat-tackle-change'));
      play?.('bait');
    });
    document.body.append(dialog);

    function refresh(){
      if(!dialog.open) return;
      rodButtons.forEach((button,i)=>button.setAttribute('aria-pressed',String(rods[i]===pendingRod)));
      lureButtons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===pendingIndex)));
      baitButton.setAttribute('aria-pressed',String(pendingIndex<0));
      baitButton.replaceChildren('Обычная наживка · '+logbook.bait.name);
      if(logbook.picture) baitButton.prepend(logbook.picture(logbook.bait,true));
      const percent=value=>Math.round(value*100)+'%';
      find('.bt-stats').textContent='Заброс '+percent(pendingRod.power)+' · Подмотка '+percent(pendingRod.reel);
      find('.bt-preview p').textContent='Чаще клюют: '+targetsFor(pendingIndex).slice(0,3).map(f=>f.name).join(', ');
      find('.bt-preview strong').textContent=logbook.streak>=FishingBait.limit
        ? 'Следующая рыба золотая!' : 'Золотая рыбка · '+FishingBait.goldChance(chanceId(pendingIndex))+'%';
    }
    function open(){
      if(dialog.open) return;
      pendingRod=rod;
      pendingIndex=lure?.index ?? -1;
      dialog.showModal();
      refresh();
      dialog.scrollTop=0;
    }
    function useBait(){
      if(!lure) return;
      lure=null;
      remember(rod.color,null);
      document.dispatchEvent(new Event('boat-tackle-change'));
    }
    return {open,useBait,rodArt:()=>art('rod',rods.indexOf(rod)),get rod(){return rod;},get lure(){return lure;},choose,
      targets:()=>targetsFor(lure?.index ?? -1),refresh};
  }
  window.BoatTackle={create,lures,useShoreBait};
})();
