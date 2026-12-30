(() => {
  'use strict';
  const tau=Math.PI*2;
  const models=[['dinghy','dinghy-front'],['rear','front'],['sport','sport-front']];
  const colors=[[15,106,237],[237,28,21],[255,188,10],[45,205,149],[37,40,47]];
  // Тонируем только материал корпуса и одежду, сохраняя свет и тени рисунка.
  function paint(image,config){
    const {model,color,outfit}=config;
    if(color===[3,0,1][model]&&!outfit)return image;
    const layer=document.createElement('canvas'),p=layer.getContext('2d');
    layer.width=image.width;layer.height=image.height;
    p.drawImage(image,0,0);
    const pixels=p.getImageData(0,0,image.width,image.height),data=pixels.data;
    for(let i=0;i<data.length;i+=4){
      if(!data[i+3])continue;
      const r=data[i],g=data[i+1],b=data[i+2];
      const y=Math.floor(i/4/image.width)/image.height,x=(i/4%image.width)/image.width;
      const blue=b>g*1.22&&b>r*1.6;
      const clothes=blue&&y<.39&&x>.24&&x<.77;
      const hull=y>.39&&(model===1?blue:model===2?r>g*1.9&&r>b*1.7:g>b*1.35&&g>r*.91);
      if(!clothes&&!hull||clothes&&!outfit||hull&&color===[3,0,1][model])continue;
      const shade=Math.min(r,g,b)*.6,level=(Math.max(r,g,b)-shade)/218;
      const rgb=colors[clothes?outfit:color];
      for(let j=0;j<3;j++)data[i+j]=shade+level*rgb[j];
    }
    p.putImageData(pixels,0,0);
    return layer;
  }
  function create(c,trip,state){
    const {race}=trip,images={};
    const painted=new Map();
    function art(key){
      if(!images[key]){
        const img=images[key]=new Image();
        img.src='adventure/'+key+'.webp';
      }
      const img=images[key];
      return img.complete&&img.naturalWidth?img:null;
    }
    ['rear','grove','cliff','chalet','beacon','bridge','moon','wake','front','patrol','heli','falls','scarlet','yellow','ring','timber'].forEach(art);
    function ship(){
      const cfg=trip.config,key=models[cfg.model][Number(trip.camera===2)],img=art(key);
      if(!img)return null;
      const id=key+cfg.color+cfg.outfit;
      if(!painted.has(id)){
        if(painted.size>=4)painted.clear();
        try{painted.set(id,paint(img,cfg));}catch{painted.set(id,img);}
      }
      return painted.get(id);
    }
    function oval(x,y,rx,ry,color){
      c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);c.fill();
    }
    function glow(x,y,r,color){
      const g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,'white');g.addColorStop(.21,color);g.addColorStop(1,color+'00');
      oval(x,y,r,r,g);
    }
    function backdrop(w,h,hz,t){
      const img=art('falls');
      if(!img)return;
      const width=Math.max(w*1.19,hz*3.55);
      const cut=478;
      const x=w*.5-width*.5-state.heading*width*.053;
      c.drawImage(img,0,0,img.width,cut,x,0,width,hz+1);
      // Продлеваем отражение водопада на подвижную воду.
      for(let i=0;i<36;i++){
        c.globalAlpha=(1-i/36)*.5;
        c.drawImage(img,0,cut+i*12,img.width,12,x+Math.sin(i*7+t*3)*3,hz+i*(h-hz)/36,width,(h-hz)/36+1);
      }
      c.globalAlpha=1;
    }
    function buoy(x,y,r,t,red=true,ban=false){
      c.save();c.translate(x,y+Math.sin(t*3+x*.01)*1.8);
      c.scale(r,r);
      const color=red?'#f43621':'#00e798';
      oval(0,.1,1.52,.23,'#d7ffffce');
      oval(0,.12,1.24,.21,'#003944a8');
      const g=c.createLinearGradient(-1,0,1,0);
      g.addColorStop(0,red?'#801110':'#006238');g.addColorStop(.42,color);g.addColorStop(.52,'#fff8de');g.addColorStop(.67,color);g.addColorStop(1,red?'#a71812':'#008557');
      c.fillStyle=g;c.beginPath();c.moveTo(-1,0);c.lineTo(-.39,-1.85);c.lineTo(.39,-1.85);c.lineTo(1,0);c.fill();
      oval(0,0,1,.19,g);oval(0,-1.84,.39,.11,color);
      c.fillStyle='white';c.fillRect(-.68,-1.13,1.36,.3);
      if(ban&&r>10){
        oval(0,-.93,.62,.62,'white');
        oval(0,-.93,.36,.19,'#052b3f');
        c.fillStyle='#052b3f';c.fillRect(.24,-1.12,.17,.38);
        c.strokeStyle=color;c.lineWidth=.13;c.beginPath();c.moveTo(-.4,-1.33);c.lineTo(.4,-.53);c.stroke();
      }
      glow(0,-2,.49,color);
      c.restore();
    }
    let shortWake,longWake;
    // У текстуры пены смягчаем края, видимые в поворотах и в портрете.
    function trailImage(wake,front){
      if(front&&shortWake)return shortWake;
      if(!front&&longWake)return longWake;
      const layer=document.createElement('canvas');
      layer.width=layer.height=front?448:768;
      const p=layer.getContext('2d'),n=layer.width;
      p.drawImage(wake,0,0,n,n);
      p.globalCompositeOperation='destination-in';
      const fade=p.createRadialGradient(n/2,n*.36,n*.13,n/2,n*.36,n*.49);
      fade.addColorStop(0,'white');fade.addColorStop(.52,'#ffffffdb');fade.addColorStop(1,'transparent');
      p.fillStyle=fade;p.fillRect(0,0,n,n);
      if(front)shortWake=layer;else longWake=layer;
      return layer;
    }
    function foam(x,y,size,t,amount,front,bend=0,champion=false){
      const shade=c.createRadialGradient(x,0,0,x,0,size*.47);
      shade.addColorStop(0,'#00334399');shade.addColorStop(1,'#00334300');
      oval(x,y-size*.11,size*.47,size*.094,shade);
      if(amount<.015)return;
      c.save();c.translate(x,y);c.scale(size,size);
      c.transform(1,0,-bend*.33,1,-bend*.045,0);
      const wake=art('wake');
      if(wake){
        c.save();c.globalAlpha=.94*amount;
        if(front)c.scale(1,-.55);
        const trail=front?-.14:-.59;
        const span=2.48+Math.sin(t*7)*.055;
        const image=trailImage(wake,front);
        // Линия кильватера меняется по длине вслед за поворотом.
        c.transform(1,0,-bend*.22,1,-bend*.015,0);
        c.drawImage(image,-span/2,trail,span,1.38);
        c.restore();
      }
      for(const sign of [-1,1]){
        for(let i=0;i<100;i++){
          const f=(t*1.45+i*.618)%1;
          const dx=sign*(.31+f*(.36+.17*Math.sin(i))+.048*Math.cos(i*74));
          const dy=front?-.07-f*.38+.04*Math.sin(i*9):-.34+f*.79+.06*Math.sin(i*7);
          const radius=(.003+.01*f)*(1+.24*Math.cos(i));
          c.globalAlpha=amount*(1-f)*.61;
          oval(dx,dy,radius*1.4,radius,'#defaff');
          c.globalAlpha=amount*(1-f);
          oval(dx,dy-Math.sin(f*3.14)*.09,.0035,.004,'#ffffff');
          if(champion){
            c.globalAlpha=amount*(1-f);
            oval(dx*.82,dy,.014,.009,'#ffd13a');
            oval(dx*.82,dy,.004,.014,'#fff5b4');
          }
        }
      }
      c.restore();
    }
    const track=LakeTrack.create({c,trip,state,art,ship,foam,buoy,oval,glow});
    function draw(w,h,hz,focal,t,bob){
      const front=trip.camera===2;
      const a=state.heading+(front?Math.PI:0),cs=Math.cos(a),sn=Math.sin(a);
      const zone=trip.zone;
      for(const [i,[tx,tz]] of trip.tokens.entries()){
        if(trip.collected(i))continue;
        const x=tx-state.x,z=tz-state.z,d=x*sn-z*cs;
        if(d<3||d>76)continue;
        const px=w*.5+(x*cs+z*sn)*focal/d;
        if(px<-55||px>w+55)continue;
        const r=Math.min(h*.062,1.14*focal/d),y=hz+2.65*focal/d;
        c.save();c.globalAlpha=Math.min(1,(76-d)/14);
        oval(px,y,r*.92,r*.19,'#fff6a2a3');
        c.translate(px,y-r*(1.55+.18*Math.sin(t*3+i)));
        c.scale(r*(.36+.64*Math.abs(Math.cos(t*2+i))),r);
        oval(0,0,1,1,'#b85c00');oval(-.08,-.06,.94,.94,'#ffe160');
        oval(-.08,-.06,.77,.77,'#ffad08');
        c.fillStyle='#fffcaf';c.beginPath();
        for(let j=0;j<10;j++){
          const a=j*tau/10,radius=j%2?.28:.65;
          c.lineTo(-.08+radius*Math.sin(a),-.06-radius*Math.cos(a));
        }
        c.fill();c.restore();
      }
      for(let i=0;i<12;i++){
        const x=zone.x+Math.cos(i*tau/12)*zone.r-state.x,z=zone.z+Math.sin(i*tau/12)*zone.r-state.z;
        const d=x*sn-z*cs;if(d<3)continue;
        const px=w/2+(x*cs+z*sn)*focal/d;
        if(px>-70&&px<w+70)buoy(px,hz+2.65*focal/d,Math.min(48,.78*focal/d),t,true,true);
      }
      if(trip.camera===1)return;
      const img=ship();
      if(!img)return;
      const pace=Math.min(1,Math.abs(state.speed)/14);
      const size=Math.min(w*.7,h*(front?.68:.57));
      const x=w*.5+state.steer*pace*w*.032,y=h*(w<h?.74:.87)+bob;
      foam(x,y,size,t,pace,front,state.steer*pace,trip.champion);
      c.save();c.translate(x,y-size*.45);c.rotate(state.steer*.075*pace);
      c.drawImage(img,-size*.5,-size*.5,size,size);
      c.restore();
    }
    function radar(m,disc){
      if(trip.mode==='jet'){
        m.fillStyle='white';m.textAlign='center';m.font='bold 34px Arial';m.fillText('Волна',0,-12);
        m.font='bold 52px Arial';m.fillStyle='#ffdf48';m.fillText(trip.jet.wave+'/'+trip.jet.waves,0,50);
        return;
      }
      m.translate(-120,-120);
      for(const x of [-10,250])for(let i=0;i<4;i++){
        const r=46+Math.sin(i*4+x)*9;
        disc(x,i*54+50,r,'#fadb8a');disc(x,i*54+50,r-5,'#40824c');
      }
      if(race.course){
        for(let i=race.next;i<race.course.total;i++){
          const y=148-(race.gateZ(i)+state.z)*1.44;
          if(y<16)break;
          if(race.course.kind==='rescue')disc(120+race.gateX(i)*4,y,10,'#ffcb13');
          else for(const s of [-1,1])disc(120+(race.gateX(i)+s*6)*4,y,8,'#26ff9f');
        }
        if(race.course.kind==='chase')disc(120+state.x*4,153+race.gap*1.2,11,'#ff2721');
        race.rivals.forEach((r,i)=>disc(120+r.x*4,148-(r.z+state.z)*1.44,10,i?'#ff3e32':'#ffce17'));
        for(const log of race.logs)if(!log.hit&&Math.abs(log.z+state.z)<90){
          m.fillStyle='#8c4122';m.fillRect(108+log.x*4,144-(log.z+state.z)*1.44,24,8);
        }
      }
      m.translate(120+state.x*4,148);m.rotate(state.heading);
      m.fillStyle='white';m.beginPath();m.moveTo(0,-22);m.lineTo(15,15);m.lineTo(0,8);m.lineTo(-15,15);m.fill();
    }
    return {draw,backdrop,radar,track};
  }
  window.LakeScene={create};
})();
