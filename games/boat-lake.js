(function(){
  'use strict';
  const byId=id=>document.getElementById(id);
  const limit=145;
  const openLake={name:'Горное озеро'};
  const islands=[
    {x:-16,z:-46,w:31,art:'light',name:'У маяка',fish:['pike','zander','perch'],hint:'Щука, судак'},
    {x:62,z:-84,w:40,art:'cabin',name:'У причала',fish:['carp','bream','crucian'],hint:'Карп, лещ'},
    {x:75,z:56,w:38,art:'pine',name:'Сосновый мыс',fish:['catfish','tench','burbot'],hint:'Сом, линь'},
    {x:-81,z:25,w:42,art:'pine',name:'Тихая заводь',fish:['trout','grayling','roach'],hint:'Форель, хариус'},
    {x:-26,z:110,w:28,art:'cabin',name:'Рыбацкий домик',fish:['wildcarp','rudd','ruffe'],hint:'Сазан, ёрш'}
  ];
  const distance=(p,x,z)=>Math.hypot(p.x-x,p.z-z);
  const blocked=(x,z)=>islands.some(p=>distance(p,x,z)<p.w*.61+5);
  const tau=Math.PI*2;
  const art={};
  function loadArt(){
    for(const key of ['lake','light','cabin','pine']){
      const image=art[key]=new Image();
      image.src='boat-'+key+'.webp';
    }
  }

  // Луч из камеры пересекает поверхность озера. Рябь остаётся на месте при поворотах.
  function waterSurface(canvas){
    if(!window.THREE || !canvas.getContext('webgl2')) return null;
    const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:false});
    const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
    const bytes=new Uint8Array(256*256);
    for(let i=0;i<bytes.length;i++) bytes[i]=Math.random()*256;
    const noise=new THREE.DataTexture(bytes,256,256,THREE.RedFormat);
    noise.wrapS=noise.wrapT=THREE.RepeatWrapping;
    noise.magFilter=THREE.LinearFilter;
    noise.minFilter=THREE.LinearMipmapLinearFilter;
    noise.generateMipmaps=true;
    noise.needsUpdate=true;
    const uniforms={field:{value:noise},eye:{value:new THREE.Vector4()},view:{value:new THREE.Vector4()},height:{value:2.65},night:{value:0}};
    const material=new THREE.ShaderMaterial({uniforms,
      vertexShader:`varying vec2 screen;
        void main(){screen=uv; gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:`varying vec2 screen;
        uniform vec4 eye,view;
        uniform float height,night;
        uniform sampler2D field;
        float wave(vec2 p){return texture2D(field,p/256.).r;}
        void main(){
          float h=screen.y-view.x;
          if(h>=0.)discard;
          float d=height*view.y/max(.001,-h);
          float side=(screen.x-.5)*view.z;
          vec2 pos=vec2(side/view.y,-1.)*d;
          float c=cos(eye.z),s=sin(eye.z);
          vec2 p=eye.xy+mat2(c,s,-s,c)*pos;
          float t=eye.w;
          vec2 a=p*vec2(1.7,3.8);
          float b=wave(p*.48+vec2(.1,t*.3));
          float n=wave(a+vec2(t*.48,t*.67)+b*2.);
          float f=wave(p*vec2(6.,10.)+vec2(-.3,.8)*t+n*1.6);
          float crest=n*.59+f*.41;
          vec3 deep=mix(vec3(.015,.39,.53),vec3(.02,.74,.71),b*.6+(-h)*.72);
          vec3 sky=vec3(.55,.88,.99);
          vec3 water=mix(deep,sky,clamp((crest-.39)*1.28,0.,.78));
          float reflection=smoothstep(.72,.93,crest)*(.4+.6*b);
          water+=vec3(.84,.9,.82)*reflection;
          water=mix(water,vec3(.14,.58,.67),smoothstep(25.,150.,d));
          float wake=smoothstep(.4,.8,abs(side)/view.z+(-h)*.65)*view.w;
          water=mix(water,vec3(.9,1.,1.),wake*smoothstep(.3,.75,f));
          vec3 moonlight=water*vec3(.16,.39,.59)+vec3(.01,.025,.072)+reflection*vec3(.14,.41,.62);
          gl_FragColor=vec4(mix(water,moonlight,night),1.);
        }`});
    scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),material));
    return (state,w,h,horizon,focal,time)=>{
      const scale=Math.min(1,1024/w,960/h);
      const width=Math.round(w*scale),height=Math.round(h*scale);
      if(canvas.width!==width || canvas.height!==height) renderer.setSize(width,height,false);
      uniforms.eye.value.set(state.x,state.z,state.heading,time);
      uniforms.height.value=state.eyeHeight||2.65;
      uniforms.night.value=state.night?1:0;
      uniforms.view.value.set(1-horizon/h,focal/h,w/h,Math.abs(state.speed)/14);
      renderer.render(scene,camera);
    };
  }

  function create(options){
    const {sound,notify,onStop}=options;
    const game=byId('game'),root=byId('helm'),view=byId('lakeView');
    const controls=BoatControls.create({root,limit,blocked,notify,maxSpeed:()=>trip.maxSpeed,course:()=>trip.mode!=='lake'});
    const state=controls.state,engine=BoatAudio.create();
    const canvas=byId('landmarks'),ctx=canvas.getContext('2d');
    const spray=byId('spray'),jetContext=spray.getContext('2d');
    const map=byId('radar').getContext('2d'),bow=byId('bow'),wheel=byId('steering');
    let active=false,anchored=false,time=0,place=openLake,water,lastRadar=-1,lastWidth,lastHeight;
    const trip=LakeAdventures.create({...options,state,controls,engine,stop,place:()=>place});
    const scene=LakeScene.create(ctx,trip,state);
    loadArt();
    try {water=waterSurface(byId('water'));} catch {water=null;}
    function drive(){
      active=true;anchored=false;
      game.classList.remove('anchored');
      game.classList.add('driving');
      root.hidden=view.hidden=false;
      controls.enable(true);
      trip.refresh();
      engine.update(sound(),0,0);
      frame(0);
    }
    function stop(stay){
      controls.enable(false);
      engine.stop();
      anchored=active=stay;
      game.classList.remove('driving');
      game.classList.toggle('anchored',stay);
      root.hidden=true;view.hidden=!stay;
      bow.hidden=false;
      if(stay) frame(0);
      onStop(stay);
    }
    window.addEventListener('pagehide',engine.stop);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)engine.stop();});
    function radar(){
      map.clearRect(0,0,240,240);
      map.save();map.translate(120,120);
      function disc(x,y,r,fill){
        map.fillStyle=fill;map.beginPath();map.arc(x,y,r,0,tau);map.fill();
      }
      disc(0,0,118,'#edfdfa');disc(0,0,113,'#085470');
      disc(0,0,104,'#0e8fa6');disc(0,0,84,'#087793');
      if(trip.mode!=='lake'){
        map.beginPath();map.arc(0,0,109,0,tau);map.clip();
        scene.radar(map,disc);
        map.restore();return;
      }
      const scale=103/limit;
      map.scale(scale,scale);
      const zone=trip.zone;
      disc(zone.x,zone.z,zone.r,'#ff4538');disc(zone.x,zone.z,zone.r-4,'#a33135');
      for(const p of islands){
        disc(p.x,p.z,p.w*.56,'#ffec9f');
        disc(p.x,p.z,p.w*.46,p===place?'#ff8b23':'#51bd75');
        if(p.art!=='pine') disc(p.x,p.z,7,'#e64229');
      }
      for(const [i,[x,z]] of trip.tokens.entries())if(!trip.collected(i)){
        disc(x,z,8,'#773d04');disc(x,z,6,'#ffde20');
      }
      map.translate(state.x,state.z);map.rotate(state.heading);
      map.beginPath();map.moveTo(0,-22);map.lineTo(15,16);map.lineTo(0,10);map.lineTo(-15,16);
      map.closePath();map.strokeStyle='#013443';map.lineWidth=5;map.stroke();
      map.fillStyle='#fff';map.fill();map.restore();
    }

    function frame(dt){
      const paused=!anchored&&document.querySelector('dialog[open]');
      if(paused){
        engine.stop();
        if(canvas.clientWidth===lastWidth&&canvas.clientHeight===lastHeight)return;
        dt=0;
      }
      dt=Math.min(.08,dt);
      time+=Math.min(.1,dt);
      if(!anchored&&!paused){
        // После пропуска кадров не выполняем накопившийся поворот одним скачком.
        controls.update(dt);
        trip.tick(dt);
        if(document.querySelector('dialog[open]'))return;
        wheel.style.transform='translate(-50%,-50%) rotate('+state.steer*63+'deg)';
        engine.update(sound(),state.speed,state.steer);
        const speed=Math.round(state.speed*3.6)+' км/ч';
        if(byId('boatSpeed').textContent!==speed) byId('boatSpeed').textContent=speed;
        if(trip.mode==='lake')place=islands.find(p=>distance(p,state.x,state.z)<p.w*.61+33) || openLake;
        const edge=Math.hypot(state.x,state.z)>limit-3;
        const name=trip.restricted?'Зона патруля':edge?'Край озера · Поверни':place.fish?place.name+' · '+place.hint:place.name;
        if(byId('location').textContent!==name) byId('location').textContent=name;
        if(dt===0 || time-lastRadar>=.06){radar();lastRadar=time;}
      }
      const w=innerWidth,h=innerHeight;
      lastWidth=w;lastHeight=h;
      const pixel=Math.min(devicePixelRatio||1,1.3,1536/Math.max(w,h));
      if(canvas.width!==Math.round(w*pixel)||canvas.height!==Math.round(h*pixel)){
        canvas.width=Math.round(w*pixel);canvas.height=Math.round(h*pixel);
      }
      ctx.setTransform(pixel,0,0,pixel,0,0);
      ctx.clearRect(0,0,w,h);
      const pace=Math.min(1,Math.abs(state.speed)/14);
      if(trip.mode==='day'||trip.mode==='night'){
        scene.track.render(w,h,dt,water,art.lake);
        bow.style.transform='translate(-50%,'+(w<=620?2:7)+'%) rotate('+state.steer*2.2*pace+'deg)';
        return;
      }
      const bob=Math.sin(time*1.8)*1.4+pace*Math.sin(time*6)*2.1;
      const special=trip.mode!=='lake',reverse=!anchored&&trip.camera===2;
      const viewState=reverse?{...state,heading:state.heading+Math.PI}:state;
      const horizon=h*(anchored?.316:reverse?.27:.317)+bob;
      const focal=Math.max(w*.65,h*.57);
      if(water)water(viewState,w,h,horizon,focal,time);
      const sky=art.lake;
      if(sky.naturalWidth){
        // Попеременное отражение панорамы даёт непрерывный обзор на 360 градусов.
        const tw=Math.max(horizon*4.68,w*1.17);
        const u=.5+viewState.heading*2/tau+state.x*.00054;
        const center=Math.floor(u);
        for(let i=center-1;i<=center+1;i++){
          ctx.save();ctx.translate(w/2+(i-u)*tw,0);
          if(i%2){ctx.translate(tw,0);ctx.scale(-1,1);}
          ctx.drawImage(sky,0,0,sky.naturalWidth,471,0,0,tw+1,horizon+1);ctx.restore();
        }
      }
      if(!water){
        if(sky.naturalWidth) ctx.drawImage(sky,0,471,sky.naturalWidth,sky.naturalHeight-471,0,horizon,w,h-horizon);
        else {ctx.fillStyle='#0a99ac';ctx.fillRect(0,horizon,w,h);}
      }
      if(special)scene.backdrop(w,h,horizon,time);
      const c=Math.cos(viewState.heading),s=Math.sin(viewState.heading);
      const markers=special?[]:islands.map(p=>{
        const x=p.x-state.x,z=p.z-state.z;
        return {p,depth:x*s-z*c,side:x*c+z*s};
      }).sort((a,b)=>b.depth-a.depth);
      for(const {p,depth,side} of markers){
        if(depth<3 || Math.abs(side)>depth*w/(2*focal)+p.w*.5)continue;
        const image=art[p.art];
        if(!image.naturalWidth)continue;
        const width=p.w*focal/depth, height=width*image.naturalHeight/image.naturalWidth;
        const x=w/2+side*focal/depth-width/2,y=horizon+Math.min(h*.11,2.65*focal/depth);
        ctx.drawImage(image,x,y-height,width,height+1);
        // Отражение слегка колышется и исчезает в глубине.
        const bands=Math.min(24,Math.ceil(height/6));
        for(let i=0;i<bands;i++){
          const v=i/bands;
          ctx.globalAlpha=.42*(1-v);
          ctx.drawImage(image,0,image.naturalHeight*(1-(i+1)/bands),image.naturalWidth,image.naturalHeight/bands,
            x+Math.sin(i*3+time*2)*5,y+v*height*.6,width,height*.6/bands+1);
        }
        ctx.globalAlpha=1;
      }
      // Буйки заранее показывают границу, за которую катер не выйдет.
      if(!special&&Math.hypot(state.x,state.z)>limit-60){
        for(let i=0;i<48;i++){
          const dx=Math.cos(i*tau/48)*(limit+8)-state.x,dz=Math.sin(i*tau/48)*(limit+8)-state.z;
          const z=dx*s-dz*c;
          if(z<4||z>70)continue;
          const x=w/2+(dx*c+dz*s)*focal/z,y=horizon+2.65*focal/z+Math.sin(time*3+i)*2;
          const r=Math.min(34,.46*focal/z);
          if(x<-r||x>w+r||y>h+r)continue;
          ctx.globalAlpha=Math.min(1,(70-z)/18);
          ctx.fillStyle='#fb581d';ctx.beginPath();ctx.ellipse(x,y-r*.8,r,r*1.35,0,0,tau);ctx.fill();
          ctx.fillStyle='#fff';ctx.fillRect(x-r,y-r*1.2,r*2,r*.46);
          ctx.fillStyle='#ae3211';ctx.beginPath();ctx.ellipse(x,y+r*.24,r*1.18,r*.42,0,0,tau);ctx.fill();
        }
        ctx.globalAlpha=1;
      }
      // Отдельные блики и струи воды видны и без аппаратного ускорения.
      ctx.lineCap='round';
      for(let i=0;i<270;i++){
        const dx=(i*23.317-state.x+220)%44-22,dz=(i*11.837-state.z+220)%44-22;
        const z=dx*s-dz*c,x=dx*c+dz*s;
        if(z<3)continue;
        const y=horizon+2.65*focal/z;
        const px=w/2+x*focal/z;
        if(px<0||px>w||y>h) continue;
        ctx.strokeStyle='rgba(248,255,255,'+(.34+.33*Math.sin(time*3+i))+')';
        ctx.lineWidth=Math.max(.65,13/z);
        ctx.beginPath();ctx.moveTo(px,y);ctx.lineTo(px+89/z,y);ctx.stroke();
      }
      if(trip.mode==='jet'){
        if(spray.width!==canvas.width||spray.height!==canvas.height){
          spray.width=canvas.width;spray.height=canvas.height;
        }
        jetContext.setTransform(pixel,0,0,pixel,0,0);
        jetContext.clearRect(0,0,w,h);
        trip.jet.draw(jetContext,w,h,horizon,dt);
      }else if(!anchored)scene.draw(w,h,horizon,focal,time,bob);
      if(pace>.03&&trip.camera===1){
        ctx.fillStyle='#ebffff';
        for(let i=0;i<180;i++){
          const f=(time*1.7+i*.618)%1,sign=i%2?1:-1;
          ctx.globalAlpha=pace*(1-f);
          const x=w*.5+sign*w*(.26+.26*f+.08*Math.sin(i*12));
          const y=h*(.84-.23*Math.sin(f*3.14)*pace+.08*Math.cos(i));
          ctx.beginPath();ctx.arc(x,y,1+i%4,0,tau);ctx.fill();
        }
        ctx.globalAlpha=1;
      }
      bow.style.transform='translate(-50%,'+bob+'px) rotate('+(-state.steer*2.6*pace)+'deg)';
    }
    return {drive,frame,earn:trip.earn,get active(){return active;},get anchored(){return anchored;},get place(){return place;}};
  }
  window.BoatLake={create};
})();
