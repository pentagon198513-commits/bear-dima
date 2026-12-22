(function(){
  'use strict';
  const byId=id=>document.getElementById(id);
  const floats={
    red:['Красный','#ff7070','#cc1818','#700606'],
    sun:['Солнечный','#fffab1','#ffb900','#ac4300'],
    ice:['Ледяной','#d0fffc','#00daff','#163fb4'],
    berry:['Ягодный','#ffc9f7','#fd228d','#841076']
  };
  const gifts=['sun','ice','berry'];

  function sparkle(ctx,time){
    ctx.save();
    const light=ctx.createRadialGradient(0,0,4,0,0,90);
    light.addColorStop(0,'#ffec70b8');
    light.addColorStop(1,'#ffce3300');
    ctx.fillStyle=light;
    ctx.fillRect(-90,-90,180,180);
    for(let i=0;i<14;i++){
      const a=i*2.4+time*.6;
      const r=30+(i*29)%55;
      const s=3+2.6*Math.sin(time*5+i);
      ctx.save();
      ctx.translate(Math.cos(a)*r,Math.sin(a)*r*.49-12);
      ctx.scale(s,s);
      ctx.fillStyle=i%2?'#fffbd3':'#ffce25';
      ctx.beginPath();
      ctx.moveTo(0,-1.5);
      for(let j=0;j<4;j++){
        ctx.quadraticCurveTo(0,0,1.5,0);
        ctx.rotate(Math.PI/2);
      }
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function create(log,play,haptic){
    const tank=byId('aquarium'),title=byId('tankTitle'),message=byId('tankMessage');
    const actions=byId('tankActions'), water=byId('swimmers');
    const owned=()=>new Set(['red',...log.goldEntries().map(e=>e.choice).filter(c=>gifts.includes(c))]);
    const initial=log.read('magicFloat');
    let active=owned().has(initial)?initial:'red';
    let feeding;
    function wear(id){
      active=id;
      log.write('magicFloat',id);
      play('magic');
      haptic(32);
    }
    function button(text,click,cls=''){
      const b=document.createElement('button');
      b.textContent=text;
      b.className=cls;
      b.addEventListener('click',click);
      actions.append(b);
      return b;
    }
    function show(heading,hint,count){
      clearTimeout(feeding);
      title.textContent=heading;
      message.textContent=hint;
      actions.replaceChildren();
      water.replaceChildren();
      water.className=count===1?'solo':'';
      // В аквариуме видны до шести рыбок одновременно. Считаем всех жильцов.
      const total=Math.min(6,count);
      for(let i=0;i<total;i++){
        const swimmer=document.createElement('div');
        swimmer.className='swimmer';
        swimmer.style.top=(i+.5)*100/total+'%';
        swimmer.style.animationDelay=-i*2.9+'s';
        swimmer.style.animationDuration=7+i*.8+'s';
        const fish=document.createElement('span');
        fish.className='fish-art';
        swimmer.append(fish);
        water.append(swimmer);
      }
      if(!tank.open) tank.showModal();
      tank.scrollTop=0;
    }
    function feed(){
      clearTimeout(feeding);
      const meal=document.createElement('div');
      meal.className='flakes';
      for(let i=0;i<14;i++){
        const crumb=document.createElement('i');
        crumb.style.left=(20+i*37%61)+'%';
        crumb.style.animationDelay=i*.052+'s';
        meal.append(crumb);
      }
      water.append(meal);
      water.classList.add('feeding');
      message.textContent='Ням-ням! Спасибо, Дима!';
      play('splash');
      haptic(22);
      actions.children[0].disabled=true;
      feeding=setTimeout(()=>{
        water.classList.remove('feeding');
        meal.remove();
        actions.children[0].disabled=false;
        message.textContent='Рыбки сыты и довольны!';
      },2450);
    }
    function home(hint){
      const entries=log.goldEntries();
      const count=entries.filter(e=>e.choice==='tank').length;
      const waiting=entries.find(e=>!e.choice);
      show('Мой аквариум',hint || (count?'Золотых рыбок: '+count:waiting?'Рыбка ждёт твоего решения!':'Поймай золотую рыбку. Попробуй муху или хлеб!'),count);
      if(count) button('Покормить',feed,'special');
      if(waiting) button('Выбрать для рыбки',()=>visit(waiting));
      if(owned().size>1) button('Поплавки',()=>collection());
      if(!actions.children.length) button('На рыбалку',()=>{
        tank.close();
        byId('tackle').close();
      },'special');
    }
    function floatButton(id,click){
      const b=button(floats[id][0],click,'bobber');
      b.style.setProperty('--tone',floats[id][2]);
      b.style.setProperty('--shade',floats[id][3]);
      return b;
    }
    function collection(){
      show('Поплавки','Сейчас: '+floats[active][0],log.goldEntries().filter(e=>e.choice==='tank').length);
      for(const id of owned()){
        const b=floatButton(id,()=>{wear(id);home('Твой поплавок: '+floats[id][0]);});
        b.setAttribute('aria-pressed',String(id===active));
      }
      button('Назад',()=>home());
    }
    function finish(entry,choice){
      if(!log.decide(entry.time,choice)){visit(entry);return;}
      const bait=FishingBait.baits.find(b=>b.id===choice);
      if(choice==='tank'){
        play('magic');
        haptic([30,50,45]);
        home('У рыбки новый дом!');
      }else{
        if(bait){play('magic');haptic([30,50,45]);}
        else wear(choice);
        const hint=bait?bait.name+' на крючке! Новая рыба: '+target(bait).name+'.':'Рыбка на воле! Твой поплавок: '+floats[choice][0];
        show('Спасибо, Дима!',hint,1);
        water.classList.add('leaving');
        button('Готово',()=>tank.close(),'special');
      }
      if(!log.saved) message.textContent+=' До закрытия игры.';
      if(log.latest?.time===entry.time) byId('goldCatch').textContent='Мой аквариум';
    }
    function target(bait){
      return FishingSpecies.fish.find(f=>f.id===bait.unlock);
    }
    function baitGifts(entry){
      show('Новая наживка','Выбери наживку и открой новую рыбу',0);
      const unlocked=log.available();
      const list=document.createElement('div');
      list.className='gift-grid';
      for(const bait of FishingBait.baits.filter(b=>b.unlock)){
        const fish=target(bait);
        const b=button(bait.name,()=>finish(entry,bait.id));
        b.disabled=unlocked.includes(bait);
        const pair=document.createElement('span');
        pair.append(log.picture(bait,true),log.picture(fish));
        const label=document.createElement('small');
        label.textContent=b.disabled?'Уже есть':fish.name;
        b.prepend(pair);
        b.append(label);
        list.append(b);
      }
      water.append(list);
      button('Назад',()=>wishes(entry));
    }
    function wishes(entry){
      const found=owned();
      show('Выбери подарок','Новая наживка или поплавок?',1);
      const all=log.available().length===FishingBait.baits.length;
      if(!all) button('Новая наживка',()=>baitGifts(entry),'special open-gifts');
      else message.textContent='Все наживки твои! Выбери поплавок.';
      const locked=gifts.filter(id=>!found.has(id));
      for(const id of gifts){
        const b=floatButton(id,()=>finish(entry,id));
        if(locked.length && found.has(id)){
          b.disabled=true;
          b.textContent+=' ✓';
        }
      }
      if(!locked.length && all) message.textContent='Все подарки открыты! Выбери поплавок на удачу.';
      button('Назад',()=>visit(entry));
    }
    function visit(entry){
      if(!entry || entry.id!=='gold') return;
      const current=log.goldEntries().find(e=>e.time===entry.time);
      if(!current || current.choice){home();return;}
      show('Золотая рыбка',log.weight(current.g)+' · Куда отправим рыбку?',1);
      button('В аквариум',()=>finish(current,'tank'),'special');
      button('Отпустить за подарок',()=>wishes(current));
    }
    byId('aquariumBtn').addEventListener('click',()=>home());
    byId('tankClose').addEventListener('click',()=>tank.close());
    tank.addEventListener('close',()=>{ if(!tank.open) clearTimeout(feeding); });
    return {visit,sparkle,get colors(){return floats[active].slice(1);}};
  }
  window.FishingGold={create};
})();
