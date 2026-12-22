(function(){
  'use strict';
  const byId=id=>document.getElementById(id);
  const ingredients=['Соль','Паприка','Масло','Лимон','Укроп','Помидоры','Лук','Чеснок','Базилик','Морковь','Картофель','Грибы'];
  const pages=[[0,1,2],[6,7,8],[9,10,11],[3,4,5]];
  const fish=FishingSpecies.fish.filter(f=>!f.junk);
  const methods={
    Fry:['Жарить','Жареная рыба','На сковороду'],
    Soup:['Уха','Уха','В кастрюлю'],
    Bake:['Запечь','Запечённая рыба','В духовку']
  };
  const bookKey='fishingRecipes1';

  function create(logbook,play,haptic,muted,toggleMute){
    const dialog=byId('kitchen'), scene=byId('kScene'), vessel=byId('kVessel');
    const tip=byId('kTip'), dish=byId('kDish'), tools=byId('kTools'), next=byId('kNext');
    const sprite=byId('kFish'), speak=byId('kSpeak'), steps=byId('kSteps');
    const award=byId('kAward'), roast=new Image();
    const extra=byId('kExtra'), chef=dialog.querySelector('.k-guide img');
    let step, title, drag, timer, frying, voice, method, catchId;
    const picks=[];
    const shelf=byId('kShelf'), spices=byId('kSpices'), undo=byId('kUndo'), sound=byId('kMute');
    let page=0, heatSound=null, fallback=false, soundVersion=0, simmer;
    function soundLabel(){
      sound.title=muted()?'Включить звук':'Выключить звук';
      sound.setAttribute('aria-label',sound.title);
      sound.setAttribute('aria-pressed',String(!muted()));
      speak.hidden=muted() || !window.speechSynthesis || !window.SpeechSynthesisUtterance;
    }
    // Уходим со страницы или выключаем звук: не оставляем играющую запись.
    function syncHeat(){
      const version=++soundVersion;
      if(!heatSound) return;
      if(muted() || document.hidden || !dialog.open){
        heatSound.pause();
        return;
      }
      heatSound.play().catch(()=>{
        if(version===soundVersion) fallback=true;
      });
    }
    function stopHeat(){
      clearTimeout(simmer);
      clearInterval(frying);
      soundVersion++;
      if(heatSound){
        heatSound.pause();
        heatSound.currentTime=0;
        heatSound=null;
      }
    }
    function startHeat(){
      stopHeat();
      const soup=method==='Soup';
      heatSound=byId(soup?'kBoilSound':'kFrySound');
      heatSound.volume=soup ? .62 : method==='Bake' ? .4 : .9;
      fallback=false;
      syncHeat();
      const pulse=()=>{
        if(document.hidden || !dialog.open || muted()) return;
        if(fallback || heatSound.paused || heatSound.readyState<2) play(soup?'boil':'sizzle');
      };
      pulse();
      frying=setInterval(pulse,350);
    }
    sound.addEventListener('click',()=>{
      toggleMute();
      soundLabel();
      if(muted()) silence();
      syncHeat();
    });
    const portrait=document.createElement('span'), hat=document.createElement('span');
    portrait.className='k-portrait';
    hat.id='kHat';
    chef.replaceWith(portrait);
    portrait.append(chef,hat);

    function button(id,text,action){
      const el=document.createElement('button');
      el.type='button';
      el.id=id;
      el.textContent=text;
      el.addEventListener('click',action);
      return el;
    }
    // У каждой пары «вид рыбы + способ» одна страница с последним украшением.
    function load(){
      try{
        const rows=JSON.parse(logbook.read(bookKey));
        if(Array.isArray(rows)) return rows.filter(r=>r && Object.hasOwn(methods,r.method)
          && r.id!=='gold' && fish.some(f=>f.id===r.id) && Array.isArray(r.items)
          && r.items.every(i=>Number.isInteger(i) && i>=0 && i<ingredients.length)
          && Number.isSafeInteger(r.count) && r.count>0);
      }catch{}
      return [];
    }
    let recipes=load(), saved=true;
    const hats=['','Зелёный','Синий','Золотой'];
    function updateHat(){
      const level=new Set(recipes.map(r=>r.method)).size;
      hat.hidden=!level;
      hat.dataset.level=level;
      hat.textContent='★'.repeat(level);
      hat.title=hats[level]+' колпак';
      chef.alt=level?'Мишка-повар. '+hat.title:'Мишка-повар';
      return level;
    }
    function record(){
      if(saved) recipes=load();
      const old=updateHat();
      const row=recipes.find(r=>r.id===catchId && r.method===method);
      if(row) recipes.splice(recipes.indexOf(row),1);
      recipes.unshift({id:catchId,method,items:[...picks],count:(row?.count||0)+1});
      saved=logbook.write(bookKey,JSON.stringify(recipes));
      const level=updateHat();
      return level>old?hat.title+'!':'Очень вкусно!';
    }
    function book(fromMenu){
      if(!fromMenu && dialog.open) return;
      stop();
      byId('kBook')?.remove();
      if(saved) recipes=load();
      const level=updateHat();
      extra.hidden=false;
      steps.textContent='Книга блюд';
      say(!saved?'Книга только до закрытия страницы':level===3?'Все колпаки твои!':'Способов готовки: '+level+' из 3');
      const list=document.createElement('div');
      list.id='kRecipes';
      if(!recipes.length) list.textContent='Угости мишку, и здесь появится первое блюдо!';
      for(const row of recipes){
        const line=document.createElement('div'), label=document.createElement('b');
        const icon=document.createElement('span');
        icon.className='k-icon '+row.method;
        label.textContent=methods[row.method][1]+' · '+row.count;
        line.append(icon,label,fish.find(f=>f.id===row.id).name);
        if(row.items.length){
          const detail=document.createElement('small');
          const totals=new Map();
          for(const i of row.items) totals.set(i,(totals.get(i)||0)+1);
          detail.textContent=Array.from(totals,([i,n])=>ingredients[i]+(n>1?' × '+n:'')).join(', ');
          line.append(detail);
        }
        list.append(line);
      }
      extra.replaceChildren(list);
      next.hidden=false;
      next.className='';
      next.textContent=fromMenu?'К выбору блюда':'К улову';
      next.disabled=false;
      step=fromMenu?'menuBook':'book';
      soundLabel();
      if(!dialog.open) dialog.showModal();
      extra.scrollTop=0;
    }
    byId('recipeBook')?.addEventListener('click',()=>book(false));

    function menu(){
      step=0;
      method=null;
      extra.hidden=true;
      updateHat();
      steps.textContent='Кухня Димы';
      say(title);
      vessel.className='board';
      tools.replaceChildren();
      for(const [key,[name,,action]] of Object.entries(methods)){
        const choice=button('k'+key,name,()=>{
          method=key;
          byId('kBook').remove();
          next.hidden=false;
          stage(1,'Приправь рыбку',action);
          play('bait');
        });
        choice.className='tool';
        const icon=document.createElement('span');
        icon.className='k-icon '+key;
        choice.prepend(icon);
        tools.append(choice);
      }
      next.hidden=true;
      next.after(button('kBook','Книга блюд',()=>book(true)));
    }

    function silence(){
      if(voice) window.speechSynthesis.cancel();
      voice=null;
    }
    function stop(){
      clearTimeout(timer);
      stopHeat();
      shelf.hidden=undo.hidden=true;
      tools.hidden=false;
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
    dialog.addEventListener('close',()=>{ if(!dialog.open) stop(); });
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden && dialog.open) silence();
      syncHeat();
    });

    function art(i,cls=''){
      const icon=document.createElement('span');
      icon.className='k-art '+cls+(i>=6?' veg':'');
      icon.style.backgroundPosition=i%3*50+'% '+Math.floor(i%6/3)*100+'%';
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
    function season(i,portion){
      // Рассыпаем крупинки от середины к краям рыбки.
      const layer=document.createElement('span');
      const count=i===2?6:23;
      for(let j=0;j<count;j++){
        const a=j*2.39+i+portion*1.35,r=Math.sqrt(j/count);
        const x=22*Math.cos(a)*r,y=10*Math.sin(a)*r-x*.12;
        layer.append(particle(i===2?'oil':'grain',50+x,51+y,j*.006,['white','#ae330c','#efad1bbb'][i]));
      }
      return layer;
    }
    function counts(){
      undo.disabled=!picks.length;
      for(const b of spices.children){
        const n=picks.filter(id=>id===Number(b.value)).length;
        b.dataset.amount=n?String(n):'';
        b.setAttribute('aria-label',ingredients[b.value]+(n?' · '+n:''));
      }
    }
    function showPage(index){
      page=(index+pages.length)%pages.length;
      spices.replaceChildren(...pages[page].map(ingredient));
      counts();
    }
    byId('kPrev').addEventListener('click',()=>showPage(page-1));
    byId('kMore').addEventListener('click',()=>showPage(page+1));
    // Число порций не ограничиваем, но не закрываем блюдо сотнями картинок.
    function lay(i,portion,slot){
      const item=i<3?season(i,portion):art(i,'topping');
      item.classList.add('portion');
      item.dataset.spice=i<3?'yes':'no';
      if(i>=3){
        // Сначала занимаем свободные участки над рыбой и под ней.
        const positions=[[36,26],[63,73],[64,25],[37,75],[23,36],[77,63],[49,20],[50,80],[20,59],[79,34],[42,37],[59,63]];
        const [x,y]=positions[slot%positions.length];
        const scale=method==='Soup' && step>1 ? .81 : 1;
        item.style.left=(50+(x-50)*scale)+'%';
        item.style.top=(50+(y-50)*scale)+'%';
        item.style.rotate=(slot*47%90-45)+'deg';
      }
      dish.append(item);
    }
    function redraw(){
      dish.querySelectorAll('.portion').forEach(el=>el.remove());
      let grains=0, slices=0;
      for(const i of picks) i<3?grains++:slices++;
      let slot=0;
      picks.forEach((i,n)=>{
        if(i<3){ if(grains--<=7) lay(i,n,0); }
        else if(slices--<=12) lay(i,n,slot++);
      });
      counts();
    }
    undo.addEventListener('click',()=>{
      picks.pop();
      redraw();
      play('bait');
    });
    function choose(i){
      picks.push(i);
      const list=dish.querySelectorAll(i<3?'[data-spice=yes]':'[data-spice=no]');
      if(list.length>=(i<3?7:12)) list[0].remove();
      lay(i,picks.length-1,picks.filter(id=>id>=3).length-1);
      counts();
      play(['sprinkle','paprika','pour'][i] || (i>=6?'chop':'garnish'));
      if(step===2) play(method==='Soup'?'boil':'sizzle');
      haptic(16);
    }

    // Короткое касание, перетаскивание и клавиатура выбирают продукт только один раз.
    function ingredient(i){
      const button=document.createElement('button');
      button.id='kTool'+i;
      button.className='tool';
      button.append(art(i),ingredients[i]);
      button.value=String(i);
      let moved=false;
      button.addEventListener('pointerdown',e=>{
        if(!e.isPrimary || e.button!==0) return;
        moved=false;
        button.setPointerCapture(e.pointerId);
        drag={id:e.pointerId,x:e.clientX,y:e.clientY,icon:art(i,'k-drag'),turns:0};
      });
      button.addEventListener('pointermove',e=>{
        if(drag?.id!==e.pointerId) return;
        if(!moved && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<12) return;
        if(!moved) dialog.append(drag.icon);
        moved=true;
        drag.icon.style.left=e.clientX+'px';
        drag.icon.style.top=e.clientY+'px';
        // Смена направления над столом встряхивает солонку даже до отпускания.
        if(i===0){
          const box=scene.getBoundingClientRect();
          if(e.clientX<box.left || e.clientX>box.right || e.clientY<box.top || e.clientY>box.bottom) return;
          const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
          if(Math.hypot(dx,dy)<16) return;
          if(dx*drag.dx+dy*drag.dy<0 && ++drag.turns%2===0) choose(0);
          Object.assign(drag,{dx,dy,x:e.clientX,y:e.clientY});
          drag.icon.style.rotate=(dx+dy>0?20:-20)+'deg';
        }
      });
      function end(e){
        if(drag?.id!==e.pointerId) return;
        const shaken=drag.turns>=2;
        drag.icon.remove();
        drag=null;
        if(shaken || !moved || e.type!=='pointerup') return;
        const box=scene.getBoundingClientRect();
        if(e.clientX>=box.left && e.clientX<=box.right && e.clientY>=box.top && e.clientY<=box.bottom){
          choose(i);
        }
      }
      button.addEventListener('pointerup',end);
      button.addEventListener('pointercancel',end);
      button.addEventListener('click',e=>{ if(!moved || !e.detail) choose(i); });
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
      // Не переносим вращение кипящей воды на украшения.
      if(n===3) for(const animation of dish.getAnimations()) animation.cancel();
      step=n;
      tools.hidden=n===1 || n===3;
      shelf.hidden=undo.hidden=n>3 || (n===2 && method==='Bake');
      if(!shelf.hidden) showPage(n===3?3:n===2?1:0);
      steps.textContent=n<=3?'Шаг '+n+' из 3':'Кухня Димы';
      if(n<=3) for(let j=1;j<=3;j++){
        const marker=document.createElement('i');
        if(j<=n) marker.className='done';
        steps.append(marker);
      }
      say(hint);
      next.className=n===1 && method==='Fry'?'cook':'';
      next.textContent=action;
      next.disabled=false;
      vessel.className=n===1?(method==='Bake'?'tray':'board'):
        n===2?({Fry:'pan',Soup:'pot',Bake:'oven'})[method]:method==='Soup'?'bowl':'plate';
      sprite.hidden=n>=2 && method==='Soup';
      if(n===3) sprite.className='fish-art roasted';
      if(n===1 || n===3){
        dish.replaceChildren();
        tools.replaceChildren();
        if(n===3) redraw();
      }
    }

    function bubbles(){
      const count=picks.includes(2)?68:40;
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
      startHeat();
      // После сигнала убавляем огонь, но не торопим ребёнка.
      timer=setTimeout(()=>{
        clearInterval(frying);
        if(heatSound) heatSound.volume=.28;
        simmer=setTimeout(stopHeat,12000);
        if(!dialog.open) return;
        next.disabled=false;
        next.textContent=second?'На тарелку':'Перевернуть';
        say(second?'Рыбка готова!':'Переверни рыбку');
        label.firstChild.textContent=second?'Обе стороны готовы':'Первая сторона готова';
        play('garnish');
        haptic([22,48,22]);
      },3000);
    }
    function soup(){
      stage(2,'Помешай уху три раза','В тарелку');
      dish.replaceChildren();
      bubbles();
      redraw();
      startHeat();
      next.disabled=true;
      let turns=0;
      const stir=button('kStir','Помешать · 0 / 3',()=>{
        if(turns>=3) return;
        stir.textContent='Помешать · '+(++turns)+' / 3';
        for(const animation of dish.getAnimations()) animation.cancel();
        dish.animate([{transform:'rotate(0deg)'},{transform:'rotate(360deg)'}],550);
        play('stir');
        haptic(20);
        if(turns===3){
          stopHeat();
          stir.disabled=true;
          next.disabled=false;
          say('Уха готова!');
        }
      });
      tools.replaceChildren(stir);
    }
    function bake(){
      stage(2,'Выставь 180 градусов','Включить духовку');
      dish.replaceChildren();
      next.disabled=true;
      const temp=document.createElement('input'), label=document.createElement('label');
      temp.type='range';
      temp.id='kTemp';
      temp.min=120;
      temp.max=220;
      temp.step=20;
      temp.value=120;
      const value=document.createElement('span');
      function adjust(){
        value.textContent=temp.value+' °C';
        next.disabled=temp.valueAsNumber!==180;
      }
      temp.addEventListener('input',adjust);
      adjust();
      label.append(value,temp);
      tools.replaceChildren(label);
    }
    function oven(){
      next.disabled=true;
      next.textContent='Запекаем…';
      say('Рыбка в духовке');
      startHeat();
      vessel.classList.add('hot');
      const track=document.createElement('div');
      track.append(document.createElement('i'));
      status('180 °C').append(track);
      timer=setTimeout(()=>{
        stopHeat();
        if(!dialog.open) return;
        vessel.className='tray';
        sprite.hidden=false;
        sprite.classList.add('roasted');
        redraw();
        for(let i=0;i<3;i++) dish.append(particle('steam',36+14*i,19,-i*.6));
        status('Рыбка запеклась');
        next.disabled=false;
        next.textContent='На тарелку';
        say('Пора украшать!');
        play('garnish');
        haptic(25);
      },3000);
    }
    next.addEventListener('click',()=>{
      if(next.disabled) return;
      if(step==='menuBook') return menu();
      if(step==='book') return dialog.close();
      if(step===1 && method==='Soup') return soup();
      if(step===1 && method==='Bake') return bake();
      if(step===2 && method==='Bake' && !sprite.classList.contains('roasted')) return oven();
      if(step===1){
        stage(2,'Жарим первую сторону','Жарим…');
        bubbles();
        heat(false);
      }else if(step===2 && method==='Fry' && !sprite.classList.contains('roasted')){
        stopHeat();
        sprite.classList.add('turn');
        play('flip');
        haptic(35);
        next.disabled=true;
        timer=setTimeout(()=>{
          sprite.classList.add('roasted');
          dish.replaceChildren();
          bubbles();
          redraw();
          heat(true);
        },320);
      }else if(step===2){
        stopHeat();
        stage(3,'Укрась блюдо','Подать на стол');
        play('garnish');
      }else if(step===3){
        stage(4,'Дима, ты повар!','Угостить мишку');
        status(title+' · от шефа Димы');
        play('catch');
        haptic([25,40,45]);
      }else if(step===4){
        stage(5,'Спасибо, Дима!','Готово');
        const reward=record();
        status(reward+(saved?'':' · Только до закрытия страницы'));
        if(method==='Soup') vessel.className='plate';
        sprite.classList.add('eaten');
        dish.classList.add('eaten');
        award.hidden=false;
        play('catch');
      }else dialog.close();
    });

    return function cook(entry){
      if(!entry || entry.id==='gold') return;
      const index=fish.findIndex(f=>f.id===entry.id);
      if(index<0 || dialog.open) return;
      stop();
      catchId=entry.id;
      picks.length=0;
      award.hidden=true;
      sprite.hidden=false;
      dish.replaceChildren();
      byId('kBook')?.remove();
      if(!roast.src) roast.src='kitchen/roast.webp';
      title=entry.gift?'Карась от мишки':fish[index].name+' · '+logbook.weight(entry.g);
      sprite.setAttribute('aria-label',title);
      sprite.className='fish-art';
      const extra=index>=16;
      const cell=extra?index-16:index;
      const cols=extra?3:4;
      sprite.dataset.gift=String(extra);
      sprite.style.backgroundPosition=cell%cols*100/(cols-1)+'% '+Math.floor(cell/cols)*100/(extra?1:3)+'%';
      dish.className='';
      soundLabel();
      menu();
      dialog.showModal();
      play('bait');
    };
  }
  window.FishingKitchen={create};
})();
