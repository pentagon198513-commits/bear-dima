(function(){
  'use strict';
  const byId=id=>document.getElementById(id);
  const {baits,targets}=FishingBait;
  const fish=FishingSpecies.fish.filter(f=>!f.junk);
  const bySpecies=new Map(fish.map(f=>[f.id,f]));
  const byBait=new Map([...baits,...(window.BoatTackle?.lures || [])].map(b=>[b.id,b]));
  byBait.set('net',{id:'net',name:'Рыболовная сеть'});
  const storageKey='fishingLog1';
  const weight=grams=>grams<1000 ? grams+' г' : (grams/1000).toLocaleString('ru-RU',{maximumFractionDigits:3})+' кг';
  const date=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
  function read(key){
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function write(key,value){
    try { localStorage.setItem(key,value); return true; } catch { return false; }
  }
  function load(){
    try {
      const data=JSON.parse(read(storageKey));
      return Array.isArray(data)?data.filter(e=>e && bySpecies.has(e.id) && byBait.has(e.bait)
        && Number.isSafeInteger(e.g) && e.g>0 && Number.isFinite(e.time) && Math.abs(e.time)<8.64e15):[];
    } catch { return []; }
  }
  function node(tag,text,cls){
    const el=document.createElement(tag);
    if(cls) el.className=cls;
    if(text) el.textContent=text;
    return el;
  }
  function picture(item,isBait=false){
    const position=(isBait?baits:fish).indexOf(item);
    const extra=position>=(isBait?6:16);
    const index=extra?position-(isBait?6:16):position;
    const cols=isBait || extra?3:4;
    const icon=node('span','',isBait?'bait-art':'fish-art');
    if(isBait) icon.dataset.symbol=item.icon;
    if(extra) icon.classList.add('gift-art');
    icon.style.backgroundPosition=(index%cols)*100/(cols-1)+'% '+Math.floor(index/cols)*100/(cols===3?1:3)+'%';
    return icon;
  }
  function create(){
    let entries=load(), saved=true;
    let latest=null;
    let streak=Math.min(FishingBait.limit,Math.max(0,parseInt(read('goldStreak'),10)||0));
    function countBite(id){
      streak=id==='gold'?0:Math.min(FishingBait.limit,streak+1);
      write('goldStreak',String(streak));
    }
    // В старом журнале у золотых рыбок ещё нет решения. Его можно принять сейчас.
    function goldEntries(){
      if(saved) entries=load();
      return entries.filter(e=>e.id==='gold');
    }
    function available(){
      const unlocked=new Set(entries.filter(e=>e.id==='gold').map(e=>e.choice));
      return baits.filter(b=>!b.unlock || unlocked.has(b.id));
    }
    function equip(choice){
      bait=pending=choice;
      write('fishingBait',choice.id);
      refresh();
    }
    function decide(time,choice){
      const entry=goldEntries().find(e=>e.time===time);
      if(!entry || entry.choice) return false;
      const prize=byBait.get(choice);
      if(prize && (!prize.unlock || available().includes(prize))) return false;
      entry.choice=choice;
      saved=write(storageKey,JSON.stringify(entries));
      if(prize){
        equip(prize);
        document.dispatchEvent?.(new Event('boat-bait-reward'));
        if(dialog.open) updateTotals();
      }
      return true;
    }
    const lastBait=read('fishingBait');
    let bait=available().find(b=>b.id===lastBait) || baits[0], pending=bait;
    const dialog=byId('tackle');
    function refresh(){
      const open=available().filter(b=>b.unlock).length;
      byId('collection').textContent=new Set(entries.map(e=>e.id)).size+' / '+(16+open);
      byId('baitName').textContent=bait.name;
      byId('onHook').replaceChildren(picture(bait,true));
    }
    function add(f,lureId,place){
      if(f.junk) return 'Вот это сюрприз!';
      // Подхватываем записи из другой вкладки, пока хранилище доступно.
      if(saved) entries=load();
      const g=Math.round(f.weight*1000);
      const best=entries.reduce((max,e)=>e.id===f.id?Math.max(max,e.g):max,0);
      latest={id:f.id,g,bait:lureId || bait.id,time:Date.now()};
      if(place) latest.place=place;
      entries.push(latest);
      saved=write(storageKey,JSON.stringify(entries));
      refresh();
      return !saved?'Улов сохранён только до закрытия страницы':
        !best?'Новый вид!':g>best?'Рекорд по весу!':'Удачный улов!';
    }
    function preview(choice){
      pending=choice;
      for(const button of byId('baitList').children) button.setAttribute('aria-pressed',String(button.value===choice.id));
      drawSample(choice);
      const list=targets(choice.id).filter(f=>f.id!=='gold');
      byId('goldOdds').textContent=streak>=FishingBait.limit?'Следующая — золотая!':'Золотая рыбка · '+FishingBait.goldChance(choice.id)+'%';
      byId('goldAdvice').textContent=streak>=FishingBait.limit?'Подойдёт любая наживка.':
        choice.id==='fly'?'Дима, это лучший шанс!':'Дима, попробуй муху: шанс 10%.';
      byId('targets').textContent=list.slice(0,3).map(f=>f.name).join(', ');
      byId('also').textContent='Реже · '+list.slice(3).map(f=>f.name).join(', ');
    }
    function showPanel(isBait){
      byId('panelTitle').textContent=isBait?'Выбери наживку':'Мой улов';
      byId('baitPanel').hidden=!isBait;
      byId('journalPanel').hidden=isBait;
      if(isBait){
        if(saved) entries=load();
        fillBaits();
        preview(bait);
      }
      else {
        if(saved) entries=load();
        refresh();
        showEntries(false);
      }
      dialog.showModal();
      dialog.scrollTop=0;
      if(isBait){
        const list=byId('baitList');
        if(list.scrollHeight>list.clientHeight){
          const selected=list.querySelector('[aria-pressed=true]');
          list.scrollTop=selected.offsetTop-(list.clientHeight-selected.offsetHeight)/2;
        }
      }
    }
    function row(f,title,detail,info,entry){
      const item=node('details','','row');
      const summary=node('summary');
      const body=node('div');
      body.append(node('b',title),node('p',detail),node('small',info));
      if(entry){
        const gold=f.id==='gold';
        const button=gold?node('button','Золотая рыбка','gold-button'):node('button','Приготовить','cook');
        button.setAttribute('aria-label',gold?'Открыть: '+title:'Приготовить: '+title);
        button.addEventListener('click',event=>{
          event.preventDefault(); // Не раскрываем карточку под кухней.
          if(gold) visit(entry);
          else cook(entry);
        });
        body.append(button);
      }
      summary.append(picture(f),body);
      const zoom=picture(f);
      zoom.classList.add('zoom');
      item.append(summary,zoom,node('strong',f.name),node('p',FishingSpecies.profiles[f.id].note,'description'));
      return item;
    }
    let cook,visit;
    function openKitchen(){
      if(saved) entries=load();
      // Подарок мишки не меняет ни журнал, ни рекорды игрока.
      for(let i=entries.length-1;i>=0;i--){
        if(entries[i].id!=='gold') return cook(entries[i]);
      }
      cook({id:'crucian',gift:true});
    }
    function updateTotals(){
      const total=entries.reduce((sum,e)=>sum+e.g,0);
      byId('totals').textContent='Поймано '+entries.length+' · '+weight(total)+' · Виды '+byId('collection').textContent;
    }
    function showEntries(allSpecies){
      const list=byId('entries');
      updateTotals();
      byId('history').setAttribute('aria-pressed',String(!allSpecies));
      byId('species').setAttribute('aria-pressed',String(allSpecies));
      list.replaceChildren();
      if(allSpecies){
        const unlocked=available();
        for(const f of fish){
          const gift=baits.find(b=>b.unlock===f.id);
          if(gift && !unlocked.includes(gift)) continue;
          const group=entries.filter(e=>e.id===f.id);
          const best=group.reduce((max,e)=>Math.max(max,e.g),0);
          const options=unlocked.filter(b=>targets(b.id).includes(f)).map(b=>b.name.toLowerCase());
          const hint=f.id==='gold'?'Любая наживка · лучше всего муха и хлеб':'Наживка · '+options.join(', ');
          const line=row(f,f.name,best?'Поймано '+group.length+' · Рекорд '+weight(best):'Пока нет в улове',hint);
          if(!best) line.classList.add('missing');
          list.append(line);
        }
      } else {
        if(!entries.length) list.append(node('p','Здесь появится твоя первая рыба. Во вкладке «Все виды» можно узнать, на что её ловить.','empty'));
        let cursor=entries.length;
        const more=node('button','Показать ещё','more');
        function page(){
          const end=Math.max(0,cursor-25);
          while(cursor>end){
            const entry=entries[--cursor], f=bySpecies.get(entry.id);
            const spot=entry.place?' · Катер: '+entry.place:'';
            const method=entry.bait==='net'?'Рыболовная сеть':'Наживка · '+byBait.get(entry.bait).name;
            list.append(row(f,f.name+' · '+weight(entry.g),method,date.format(entry.time)+spot,entry));
          }
          if(cursor) list.append(more);
          else more.remove();
        }
        more.addEventListener('click',page);
        page();
      }
    }
    function fillBaits(){
      const choices=available();
      byId('baitList').replaceChildren();
      byId('baitList').className=choices.length>6?'expanded':'';
      for(const choice of choices){
        const button=node('button');
        button.value=choice.id;
        if(choice.unlock) button.className='prize-bait';
        button.append(picture(choice,true),node('span',choice.name));
        button.addEventListener('click',()=>preview(choice));
        byId('baitList').append(button);
      }
    }
    let drawSample;
    function bind(onAttach,onCook,onVisit,onPreview){
      drawSample=onPreview;
      cook=onCook;
      visit=onVisit;
      byId('kitchenBtn').addEventListener('click',openKitchen);
      fillBaits();
      byId('baitBtn').addEventListener('click',()=>showPanel(true));
      byId('attach').addEventListener('click',()=>{
        equip(pending);
        dialog.close();
        onAttach();
      });
      for(const id of ['journalBtn','showCatches']) byId(id).addEventListener('click',()=>showPanel(false));
      byId('closePanel').addEventListener('click',()=>dialog.close());
      byId('species').addEventListener('click',()=>showEntries(true));
      byId('history').addEventListener('click',()=>showEntries(false));
      refresh();
    }
    return {read,write,bind,weight,add,countBite,goldEntries,decide,openKitchen,available,picture,
      get saved(){return saved;},get latest(){return latest;},get streak(){return streak;},get bait(){return bait;}};
  }
  window.FishingJournal={create};
})();
