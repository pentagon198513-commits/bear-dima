(function(){
  'use strict';
  const byId=id=>document.getElementById(id);
  const ingredients=['Соль','Паприка','Масло','Лимон','Укроп','Помидоры'];
  const fish=FishingSpecies.fish.filter(f=>!f.junk);

  function create(logbook,play,haptic,muted){
    const dialog=byId('kitchen'), scene=byId('kScene'), vessel=byId('kVessel');
    const tip=byId('kTip'), dish=byId('kDish'), tools=byId('kTools'), next=byId('kNext');
    const sprite=byId('kFish'), speak=byId('kSpeak'), steps=byId('kSteps');
    const award=byId('kAward'), roast=new Image();
    let step, title, drag, timer, frying, voice;
    const picks=new Set();

    function silence(){
      if(voice) window.speechSynthesis.cancel();
      voice=null;
    }
    function stop(){
      clearTimeout(timer);
      clearInterval(frying);
      silence();
      drag?.icon.remove();
      drag=null;
    }
    function say(text){
      silence();
      tip.textContent=text;
    }
    speak.addEventListener('click',()=>{
      silence();
      voice=new SpeechSynthesisUtterance(tip.textContent);
      voice.lang='ru-RU';
      voice.rate=.88;
      window.speechSynthesis.speak(voice);
    });
    byId('kExit').addEventListener('click',()=>dialog.close());
    dialog.addEventListener('close',stop);
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden && dialog.open) silence();
    });

    function art(i,cls=''){
      const icon=document.createElement('span');
      icon.className='k-art '+cls;
      icon.style.backgroundPosition=i%3*50+'% '+Math.floor(i/3)*100+'%';
      return icon;
    }
    function particle(cls,x,y,delay,color){
      const dot=document.createElement('i');
      dot.className=cls;
      dot.style.left=x+'%';
      dot.style.top=y+'%';
      dot.style.animationDelay=delay+'s';
      if(color) dot.style.backgroundColor=color;
      return dot;
    }
    function season(i){
      // Рассыпаем крупинки от середины к краям рыбки.
      const layer=document.createElement('span');
      const count=i===2?10:60;
      for(let j=0;j<count;j++){
        const a=j*2.39+i,r=Math.sqrt(j/count);
        const x=22*Math.cos(a)*r,y=10*Math.sin(a)*r-x*.12;
        layer.append(particle(i===2?'oil':'grain',50+x,51+y,j*.006,['white','#ae330c','#efad1bbb'][i]));
      }
      return layer;
    }
    function choose(i,button,drop=false){
      const selected=picks.has(i);
      if(selected && drop) return;
      if(selected){
        picks.delete(i);
        byId('kItem'+i).remove();
      }else{
        picks.add(i);
        const item=i<3?season(i):art(i,['lemon','dill','tomato'][i-3]);
        item.id='kItem'+i;
        dish.append(item);
      }
      button.setAttribute('aria-pressed',String(!selected));
      play(selected?'bait':i<2?'sprinkle':i===2?'nibble':'garnish');
      haptic(16);
    }

    // Короткое касание, перетаскивание и клавиатура выбирают продукт только один раз.
    function ingredient(i){
      const button=document.createElement('button');
      button.className='tool';
      button.append(art(i),ingredients[i]);
      button.setAttribute('aria-pressed','false');
      let moved=false;
      button.addEventListener('pointerdown',e=>{
        if(!e.isPrimary || e.button!==0) return;
        moved=false;
        button.setPointerCapture(e.pointerId);
        drag={id:e.pointerId,x:e.clientX,y:e.clientY,icon:art(i,'k-drag')};
      });
      button.addEventListener('pointermove',e=>{
        if(drag?.id!==e.pointerId) return;
        if(!moved && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<12) return;
        if(!moved) dialog.append(drag.icon);
        moved=true;
        drag.icon.style.left=e.clientX+'px';
        drag.icon.style.top=e.clientY+'px';
      });
      function end(e){
        if(drag?.id!==e.pointerId) return;
        drag.icon.remove();
        drag=null;
        if(!moved || e.type!=='pointerup') return;
        const box=scene.getBoundingClientRect();
        if(e.clientX>=box.left && e.clientX<=box.right && e.clientY>=box.top && e.clientY<=box.bottom){
          choose(i,button,true);
        }
      }
      button.addEventListener('pointerup',end);
      button.addEventListener('pointercancel',end);
      button.addEventListener('click',e=>{ if(!moved || !e.detail) choose(i,button); });
      return button;
    }

    function status(text){
      const label=document.createElement('div');
      label.className='k-status';
      label.textContent=text;
      tools.replaceChildren(label);
      return label;
    }
    function stage(n,hint,action){
      step=n;
      steps.textContent=n<=3?'Шаг '+n+' из 3':'Кухня Димы';
      if(n<=3) for(let j=1;j<=3;j++){
        const marker=document.createElement('i');
        if(j<=n) marker.className='done';
        steps.append(marker);
      }
      say(hint);
      next.className=n===1?'cook':'';
      next.textContent=action;
      next.disabled=false;
      vessel.className=n===1?'board':n===2?'pan':'plate';
      if(n===1 || n===3){
        dish.replaceChildren();
        const i=n===1?0:3;
        tools.replaceChildren(ingredient(i),ingredient(i+1),ingredient(i+2));
      }
    }

    function bubbles(){
      const count=picks.has(2)?68:40;
      for(let i=0;i<count;i++){
        const a=i*2.39,r=1+Math.sin(i)*.12;
        dish.append(particle('bubble',49+32*Math.cos(a)*r,50+18*Math.sin(a)*r,-(i%11)/10));
      }
      for(let i=0;i<3;i++) dish.append(particle('steam',36+14*i,19,-i*.6));
    }
    function heat(second){
      next.disabled=true;
      if(second){
        next.textContent='Жарим…';
        say('Жарим вторую сторону');
      }
      const label=status(second?'Вторая сторона':'Первая сторона');
      const track=document.createElement('div');
      track.append(document.createElement('i'));
      label.append(track);
      const sizzle=()=>{ if(!document.hidden && dialog.open) play('sizzle'); };
      sizzle();
      frying=setInterval(sizzle,330);
      // Время закончилось: ждём ребёнка без штрафа и без непрерывного шипения.
      timer=setTimeout(()=>{
        clearInterval(frying);
        if(!dialog.open) return;
        next.disabled=false;
        next.textContent=second?'На тарелку':'Перевернуть';
        say(second?'Рыбка готова!':'Переверни рыбку');
        label.firstChild.textContent=second?'Обе стороны готовы':'Первая сторона готова';
        play('garnish');
        haptic([22,48,22]);
      },3000);
    }
    next.addEventListener('click',()=>{
      if(next.disabled) return;
      if(step===1){
        stage(2,'Жарим первую сторону','Жарим…');
        bubbles();
        heat(false);
      }else if(step===2 && !sprite.classList.contains('roasted')){
        sprite.classList.add('turn');
        play('flip');
        haptic(35);
        next.disabled=true;
        timer=setTimeout(()=>{
          sprite.classList.add('roasted');
          dish.replaceChildren();
          bubbles();
          heat(true);
        },320);
      }else if(step===2){
        stage(3,'Укрась блюдо','Подать на стол');
        play('garnish');
      }else if(step===3){
        stage(4,'Дима, ты повар!','Угостить мишку');
        status(title+' · от шефа Димы');
        play('catch');
        haptic([25,40,45]);
      }else if(step===4){
        stage(5,'Спасибо, Дима!','Готово');
        status('Очень вкусно!');
        sprite.classList.add('eaten');
        dish.classList.add('eaten');
        award.hidden=false;
        play('catch');
      }else dialog.close();
    });

    return entry=>{
      const index=fish.findIndex(f=>f.id===entry.id);
      if(index<0 || dialog.open) return;
      stop();
      picks.clear();
      award.hidden=true;
      if(!roast.src) roast.src='kitchen/roast.webp';
      title=fish[index].name+' · '+logbook.weight(entry.g);
      sprite.setAttribute('aria-label',title);
      sprite.className='fish-art';
      sprite.style.backgroundPosition=index%4*100/3+'% '+Math.floor(index/4)*100/3+'%';
      dish.className='';
      speak.hidden=muted() || !window.speechSynthesis || !window.SpeechSynthesisUtterance;
      stage(1,'Приправь рыбку','На сковороду');
      dialog.showModal();
      play('bait');
    };
  }
  window.FishingKitchen={create};
})();
