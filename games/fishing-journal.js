(function(){
  'use strict';
  const byId=id=>document.getElementById(id);
  const {baits,targets}=FishingBait;
  const fish=FishingSpecies.fish.filter(f=>!f.junk);
  const bySpecies=new Map(fish.map(f=>[f.id,f]));
  const byBait=new Map(baits.map(b=>[b.id,b]));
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
    const index=(isBait?baits:fish).indexOf(item);
    const cols=isBait?3:4;
    const icon=node('span','',isBait?'bait-art':'fish-art');
    icon.style.backgroundPosition=(index%cols)*100/(cols-1)+'% '+Math.floor(index/cols)*100/(isBait?1:3)+'%';
    return icon;
  }
  function create(){
    let entries=load(), saved=true;
    let bait=byBait.get(read('fishingBait')) || baits[0], pending=bait;
    const dialog=byId('tackle');
    function refresh(){
      byId('collection').textContent=new Set(entries.map(e=>e.id)).size+' / '+fish.length;
      byId('baitName').textContent=bait.name;
      byId('onHook').replaceChildren(picture(bait,true));
    }
    function add(f){
      if(f.junk) return 'Вот это сюрприз!';
      // Подхватываем записи из другой вкладки, пока хранилище доступно.
      if(saved) entries=load();
      const g=Math.round(f.weight*1000);
      const best=entries.reduce((max,e)=>e.id===f.id?Math.max(max,e.g):max,0);
      entries.push({id:f.id,g,bait:bait.id,time:Date.now()});
      saved=write(storageKey,JSON.stringify(entries));
      refresh();
      return !saved?'Улов сохранён только до закрытия страницы':
        !best?'Новый вид!':g>best?'Рекорд по весу!':'Удачный улов!';
    }
    function preview(choice){
      pending=choice;
      for(const button of byId('baitList').children) button.setAttribute('aria-pressed',String(button.value===choice.id));
      byId('sample').replaceChildren(picture(choice,true));
      const list=targets(choice.id);
      byId('targets').textContent=list.slice(0,3).map(f=>f.name).join(', ');
      byId('also').textContent='Реже · '+list.slice(3).map(f=>f.name).join(', ');
    }
    function showPanel(isBait){
      byId('panelTitle').textContent=isBait?'Выбери наживку':'Мой улов';
      byId('baitPanel').hidden=!isBait;
      byId('journalPanel').hidden=isBait;
      if(isBait) preview(bait);
      else {
        if(saved) entries=load();
        refresh();
        showEntries(false);
      }
      dialog.showModal();
      dialog.scrollTop=0;
    }
    function row(f,title,detail,info,entry){
      const item=node('details','','row');
      const summary=node('summary');
      const body=node('div');
      body.append(node('b',title),node('p',detail),node('small',info));
      if(entry){
        const button=node('button','Приготовить','cook');
        button.setAttribute('aria-label','Приготовить: '+title);
        button.addEventListener('click',event=>{
          event.preventDefault(); // Не раскрываем карточку под кухней.
          cook(entry);
        });
        body.append(button);
      }
      summary.append(picture(f),body);
      const zoom=picture(f);
      zoom.classList.add('zoom');
      item.append(summary,zoom,node('strong',f.name),node('p',FishingSpecies.profiles[f.id].note,'description'));
      return item;
    }
    let cook;
    function showEntries(allSpecies){
      const list=byId('entries');
      const total=entries.reduce((sum,e)=>sum+e.g,0);
      byId('totals').textContent='Поймано '+entries.length+' · '+weight(total)+' · Виды '+byId('collection').textContent;
      byId('history').setAttribute('aria-pressed',String(!allSpecies));
      byId('species').setAttribute('aria-pressed',String(allSpecies));
      list.replaceChildren();
      if(allSpecies){
        for(const f of fish){
          const group=entries.filter(e=>e.id===f.id);
          const best=group.reduce((max,e)=>Math.max(max,e.g),0);
          const options=baits.filter(b=>targets(b.id).includes(f)).map(b=>b.name.toLowerCase());
          const line=row(f,f.name,best?'Поймано '+group.length+' · Рекорд '+weight(best):'Пока нет в улове','Наживка · '+options.join(', '));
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
            list.append(row(f,f.name+' · '+weight(entry.g),'Наживка · '+byBait.get(entry.bait).name,date.format(entry.time),entry));
          }
          if(cursor) list.append(more);
          else more.remove();
        }
        more.addEventListener('click',page);
        page();
      }
    }
    function bind(onAttach,onCook){
      cook=onCook;
      for(const choice of baits){
        const button=node('button');
        button.value=choice.id;
        button.append(picture(choice,true),node('span',choice.name));
        button.addEventListener('click',()=>preview(choice));
        byId('baitList').append(button);
      }
      byId('baitBtn').addEventListener('click',()=>showPanel(true));
      byId('attach').addEventListener('click',()=>{
        bait=pending;
        write('fishingBait',bait.id);
        refresh();
        dialog.close();
        onAttach();
      });
      for(const id of ['journalBtn','showCatches']) byId(id).addEventListener('click',()=>showPanel(false));
      byId('closePanel').addEventListener('click',()=>dialog.close());
      byId('species').addEventListener('click',()=>showEntries(true));
      byId('history').addEventListener('click',()=>showEntries(false));
      refresh();
    }
    return {read,write,bind,weight,add,get bait(){return bait;}};
  }
  window.FishingJournal={create};
})();
