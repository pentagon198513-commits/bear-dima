(function(){
  'use strict';

  const key='fishingLakeGarage1';
  const boats=[
    {name:'Тихоня',speed:30,price:0,color:3},
    {name:'Волна',speed:50,price:0,color:0},
    {name:'Стрела',speed:70,price:1200,color:1}
  ];
  const prices=[250,500,750];
  const colors=['Синий','Красный','Жёлтый','Мятный','Чёрный'];
  const paints=['#087aff','#fa1819','#ffcb00','#37e3ab','#272832'];
  const money=n=>String(n).replace(/\B(?=(\d{3})+$)/g,'\u00a0');

  // Значки Lucide, лицензия в lucide-LICENSE.txt.
  const paths={
    back:'m15 18-6-6 6-6',next:'m9 18 6-6-6-6',check:'M20 6 9 17l-5-5',
    anchor:'M12 6v16m7-9 2-1a9 9 0 0 1-18 0l2 1m4-2h6M14 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    speed:'m12 14 4-4M3.34 19a10 10 0 1 1 17.32 0',
    up:'m17 11-5-5-5 5m10 7-5-5-5 5',
    lock:'M7 10V7a5 5 0 0 1 10 0v3M5 10h14q2 0 2 2v8q0 2-2 2H5q-2 0-2-2v-8q0-2 2-2Zm7 5v2',
    shirt:'M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z'
  };
  const icon=id=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[id]}"/></svg>`;
  const coin='<span class="lg-coin" aria-hidden="true"><i></i></span>';

  // Только миниатюры в меню. Основной катер нарисован на фоне гаража.
  function miniature(i){
    const hull=[
      `<path fill="#132d23" d="M17 56Q9 35 65 34L149 33Q175 33 170 58L54 68Z"/>
       <path stroke="#b19d72" stroke-width="7" d="M66 33 86 55m24-22 19 18"/>
       <path fill="url(#lg-rubber)" d="M19 48Q24 35 55 35L72 48 164 41Q187 43 171 62L69 73Q25 74 19 48Z"/>
       <path fill="none" stroke="#132224" stroke-width="4" d="M20 52Q29 68 67 66L175 54"/>
       <path fill="none" stroke="#d7efa7" stroke-width="2" d="M26 44Q36 38 51 38M73 51 162 44"/>`,
      `<path fill="url(#lg-glass)" stroke="#fff" stroke-width="3" d="M53 39 85 12Q112 11 124 43Z"/>
       <path stroke="#fefdf1" stroke-width="3" d="M96 14 84 39M18 44 14 31 65 29"/>
       <path fill="#f3d9b8" d="M118 43Q123 24 134 27V44M143 45Q147 24 158 30V46"/>
       <path fill="url(#lg-white)" d="M6 39Q39 29 166 43L160 65Q96 74 39 63Z"/>
       <path fill="var(--paint)" d="M14 46Q81 55 165 51L163 59Q96 63 26 54Z"/>
       <path stroke="#ef9a14" stroke-width="2" fill="none" d="M14 44Q81 53 165 49"/>`,
      `<path fill="url(#lg-glass)" stroke="#fffcf4" stroke-width="2" d="M56 41 92 16Q122 13 154 42Z"/>
       <path stroke="#fffcf4" stroke-width="2" d="M111 17 96 37"/>
       <path fill="var(--paint)" d="M3 53Q77 24 175 39L166 61 39 70Z"/>
       <path fill="#fff" d="M6 53Q71 34 162 40L14 56ZM35 67Q66 66 138 47L173 45 169 51Q106 53 87 67Z"/>
       <path fill="#0005" d="M14 57 170 52 166 61 39 70Z"/>`
    ][i];
    return `<svg aria-hidden="true" viewBox="0 0 190 82">
      <ellipse cx="97" cy="68" rx="74" ry="6" fill="#033844" opacity=".6"/>
      <path fill="#122434" stroke="#bfced4" stroke-width="2" d="M159 58 154 31Q155 17 177 22Q186 25 178 45L174 60Z"/>
      <path stroke="#ffb823" stroke-width="3" d="M160 33 180 31"/>${hull}</svg>`;
  }

  function read(){
    let data;
    try{data=JSON.parse(localStorage.getItem(key));}catch{}
    const index=(n,max,base=0)=>Number.isInteger(n)&&n>=0&&n<=max?n:base;
    const bought=data?.bought===true;
    return {
      bought, model:index(data?.model,bought?2:1,1),
      coins:index(data?.coins,Number.MAX_SAFE_INTEGER,1250),
      outfit:index(data?.outfit,4),
      colors:boats.map((boat,i)=>index(data?.colors?.[i],4,boat.color)),
      levels:boats.map((_,i)=>index(data?.levels?.[i],prices.length))
    };
  }

  // Маска по синей краске внутри корпуса: блики остаются светлыми, вода не меняется.
  // При запрете чтения пикселей остаётся контур полосы из таблицы стилей.
  function stripe(photo,model){
    const image=new Image();
    image.onload=()=>{
      if(+photo.dataset.model!==model)return;
      const canvas=document.createElement('canvas');
      const w=canvas.width=1600,h=canvas.height=900;
      const ctx=canvas.getContext('2d');
      if(!ctx) return;
      ctx.drawImage(image,0,0,w,h);
      let pixels;
      try{pixels=ctx.getImageData(0,0,w,h);}catch{return;}
      const p=pixels.data;
      let area=0;
      for(let y=0;y<h;y++) for(let x=0;x<w;x++){
        const k=(y*w+x)*4;
        const t=(x/w-.195)/.53;
        const center=.478+.18*t-.082*t*t;
        const inside=t>=0&&t<=1&&Math.abs(y/h-center)<.043&&y/h<.472+t*.65;
        const blue=p[k+2]-Math.max(p[k],p[k+1]);
        const rubber=x/w>.187&&x/w<.78&&y/h>.405&&y/h<.669;
        const racer=x/w>.145&&x/w<.79&&y/h>.35&&y/h<.625;
        const tone=model===1?(inside?blue:0):model===2?(racer?p[k]-Math.max(p[k+1],p[k+2]):0):
          rubber&&p[k+1]>p[k]*.88?p[k+1]-p[k+2]:0;
        p[k+3]=Math.max(0,Math.min(255,(tone-9)*10));
        if(p[k+3]) area++;
      }
      if(area<5000) return;
      ctx.putImageData(pixels,0,0);
      photo.style.setProperty('--stripe','url('+canvas.toDataURL()+')');
      photo.classList.add('lg-masked');
    };
    image.src=getComputedStyle(photo).backgroundImage.slice(5,-2);
  }

  function create(){
    const state=read();
    let preview=state.model, dressing=false, pending=null;
    const speed=i=>boats[i].speed+5*state.levels[i];
    const owned=i=>!boats[i].price||state.bought;
    const dialog=document.createElement('dialog');
    dialog.className='lake-garage';
    dialog.setAttribute('aria-label','Мой гараж');
    dialog.innerHTML=`
      <div class="lg-photo"></div>
      <div class="lg-top">
        <button class="lg-round lg-close" aria-label="Назад" autofocus>${icon('back')}</button>
        <strong>Мой гараж</strong>
        <button class="lg-round lg-dress" title="Одежда Димы" aria-label="Одежда Димы">${icon('shirt')}</button>
        <span class="lg-wallet">${coin}<span aria-live="polite"></span></span>
      </div>
      <button class="lg-round lg-prev" aria-label="Предыдущая лодка">${icon('back')}</button>
      <button class="lg-round lg-next" aria-label="Следующая лодка">${icon('next')}</button>
      <div class="lg-bottom">
        <div class="lg-palette" role="group">
          ${colors.map((name,i)=>`<button title="${name}" style="--paint:${paints[i]}">${icon('check')}</button>`).join('')}
        </div>
        <div class="lg-dock">
          <div class="lg-boats">
            <svg width="0" height="0" aria-hidden="true" style="position:absolute"><defs>
              <linearGradient id="lg-rubber" x2="0" y2="1"><stop stop-color="#c5dd80"/><stop offset=".5" stop-color="#527638"/><stop offset="1" stop-color="#142d23"/></linearGradient>
              <linearGradient id="lg-glass" x2="1" y2=".6"><stop stop-color="#c5ecff"/><stop offset=".6" stop-color="#204362"/><stop offset="1" stop-color="#101829"/></linearGradient>
              <linearGradient id="lg-white" x2="0" y2="1"><stop stop-color="white"/><stop offset=".6" stop-color="#fff5df"/><stop offset="1" stop-color="#98a1ac"/></linearGradient>
            </defs></svg>
            ${boats.map((boat,i)=>`<button aria-label="${boat.name}">${miniature(i)}${boat.price?'<span class="lg-lock">'+icon('lock')+'</span>':''}</button>`).join('')}
          </div>
          <div class="lg-info">
            <b></b>
            <span>${icon('speed')}<span></span></span>
            <button class="lg-up" title="Улучшить скорость" aria-label="Улучшить скорость">${icon('up')}</button>
          </div>
          <button class="lg-go"></button>
        </div>
      </div>
      <dialog class="lg-confirm" aria-label="Подтверждение покупки">
        <strong></strong><div></div><p></p>
        <button class="lg-cancel">Отмена</button>
        <button class="lg-yes"></button>
      </dialog>`;
    const el=s=>dialog.querySelector(s);
    const photo=el('.lg-photo'), confirm=el('.lg-confirm');
    const cards=[...dialog.querySelectorAll('.lg-boats button')];
    const swatches=[...dialog.querySelectorAll('.lg-palette button')];

    function balance(){
      el('.lg-wallet span:last-child').textContent=money(state.coins);
      if(!pending) return;
      const missing=pending.cost-state.coins;
      el('.lg-confirm p').textContent=missing>0?'Не хватает: '+money(missing):'Останется: '+money(-missing);
      el('.lg-yes').disabled=missing>0;
    }
    function render(){
      const boat=boats[preview],color=state.colors[preview],available=owned(preview);
      if(+photo.dataset.model!==preview){
        photo.dataset.model=preview;
        photo.classList.remove('lg-masked');
        dialog.style.setProperty('--photo','url("adventure/'+['rubber','garage','racer'][preview]+'.webp")');
        stripe(photo,preview);
      }
      photo.dataset.paint=color;
      photo.style.setProperty('--tint',[211,0,48,158,0][color]-[78,211,0][preview]+'deg');
      el('.lg-dress').style.setProperty('--paint',paints[state.outfit]);
      el('.lg-dress').setAttribute('aria-pressed',dressing);
      const group=dressing?'Одежда Димы':'Цвет лодки';
      el('.lg-palette').setAttribute('aria-label',group);
      dialog.classList.toggle('lg-dressing',dressing);
      swatches.forEach((button,i)=>{
        button.setAttribute('aria-label',group+': '+colors[i]);
        button.setAttribute('aria-pressed',i===(dressing?state.outfit:color));
      });
      cards.forEach((card,i)=>{
        card.style.setProperty('--paint',paints[state.colors[i]]);
        card.setAttribute('aria-pressed',i===preview);
      });
      el('.lg-lock').hidden=state.bought;
      el('.lg-info b').textContent=boat.name;
      el('.lg-info span span').textContent=speed(preview)+' км/ч';
      el('.lg-up').hidden=!available||state.levels[preview]===prices.length;
      el('.lg-go').innerHTML=available?icon('anchor')+'На воду':coin+money(boat.price);
      el('.lg-go').setAttribute('aria-label',available?'На воду':'Купить за '+boat.price+' монет');
      balance();
    }
    function save(){
      try{localStorage.setItem(key,JSON.stringify(state));}catch{}
    }
    function choose(i){
      preview=i;
      dressing=false;
      if(owned(i)){
        state.model=i;
        save();
      }
      render();
    }

    // До подтверждения закрытая лодка доступна только для просмотра.
    function ask(buy){
      const cost=buy?boats[preview].price:prices[state.levels[preview]];
      if(cost==null||pending) return;
      pending={buy,cost};
      el('.lg-confirm strong').textContent=buy?'Купить «'+boats[preview].name+'»?':'Улучшить мотор?';
      const km=speed(preview);
      el('.lg-confirm div').textContent=(buy?'':km+' → ')+(buy?km:km+5)+' км/ч';
      el('.lg-yes').innerHTML=(buy?'Купить':'Улучшить')+coin+money(cost);
      balance();
      confirm.showModal();
    }
    el('.lg-cancel').onclick=()=>{pending=null;confirm.close();};
    confirm.oncancel=()=>{pending=null;};
    el('.lg-yes').onclick=()=>{
      if(!pending||pending.cost>state.coins) return;
      state.coins-=pending.cost;
      if(pending.buy) state.bought=true;
      else state.levels[preview]++;
      pending=null;
      confirm.close();
      choose(preview);
    };
    el('.lg-close').onclick=()=>dialog.close();
    el('.lg-prev').onclick=()=>choose((preview+boats.length-1)%boats.length);
    el('.lg-next').onclick=()=>choose((preview+1)%boats.length);
    el('.lg-go').onclick=()=>owned(preview)?dialog.close():ask(true);
    el('.lg-up').onclick=()=>ask(false);
    el('.lg-dress').onclick=()=>{dressing=!dressing;render();};
    cards.forEach((card,i)=>card.onclick=()=>choose(i));
    swatches.forEach((button,i)=>button.onclick=()=>{
      if(dressing) state.outfit=i;
      else state.colors[preview]=i;
      save();
      render();
    });
    dialog.addEventListener('keydown',event=>{
      event.stopPropagation();
      if(confirm.open) return;
      if(event.key==='ArrowLeft') el('.lg-prev').click();
      if(event.key==='ArrowRight') el('.lg-next').click();
    });
    return {
      open(){
        if(dialog.open) return;
        if(!dialog.isConnected){
          document.body.append(dialog);
        }
        preview=state.model;
        dressing=false;
        render();
        dialog.showModal();
      },
      get config(){
        const model=state.model;
        return {model,color:state.colors[model],speed:speed(model),outfit:state.outfit};
      },
      get coins(){return state.coins;},
      earn(amount){
        if(!Number.isSafeInteger(amount)||amount<=0) return;
        state.coins=Math.min(Number.MAX_SAFE_INTEGER,state.coins+amount);
        save();
        balance();
      }
    };
  }

  window.LakeGarage={create};
})();
