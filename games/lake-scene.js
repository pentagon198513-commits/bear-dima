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
      return images[key].naturalWidth?images[key]:null;
    }
    ['rear','front','patrol','heli','night','falls'].forEach(art);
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
      const night=trip.mode==='night';
      const img=night?art('night'):trip.mode==='jet'?art('falls'):null;
      if(night){c.fillStyle='#001638ae';c.fillRect(0,hz,w,h);}
      if(!img)return;
      const width=Math.max(w*1.19,hz*(night?4.1:3.55));
      const cut=night?406:478;
      const x=w*.5-width*(night?.56:.5)-state.heading*width*.053;
      c.drawImage(img,0,0,img.width,cut,x,0,width,hz+1);
      // Продлеваем отражения моста на подвижную воду.
      for(let i=0;i<36;i++){
        c.globalAlpha=(1-i/36)*(night?.88:.5);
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
    let shortWake;
    function foam(x,y,size,t,amount,front){
      const shade=c.createRadialGradient(x,0,0,x,0,size*.47);
      shade.addColorStop(0,'#00334399');shade.addColorStop(1,'#00334300');
      oval(x,y-size*.11,size*.47,size*.094,shade);
      if(amount<.015)return;
      c.save();c.translate(x,y);c.scale(size,size);
      const wake=art('wake');
      if(wake){
        c.save();c.globalAlpha=.94*amount;
        if(front){
          c.scale(1,-.55);
          if(!shortWake){
            // Сводим дальний след к прозрачности, без прямоугольных краёв.
            shortWake=document.createElement('canvas');
            shortWake.width=shortWake.height=512;
            const p=shortWake.getContext('2d');
            p.drawImage(wake,0,0,512,512);
            p.globalCompositeOperation='destination-in';
            const fade=p.createRadialGradient(256,165,60,256,165,248);
            fade.addColorStop(0,'white');fade.addColorStop(1,'transparent');
            p.fillStyle=fade;p.fillRect(0,0,512,512);
          }
        }
        const trail=front?-.14:-.55;
        const span=2.34+Math.sin(t*7)*.06;
        c.drawImage(front?shortWake:wake,-span/2,trail,span,1.15);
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
        }
      }
      c.restore();
    }
    function patrol(w,h,hz,t,front){
      const boat=art('patrol'),heli=art('heli');
      const near=1-Math.max(0,race.gap)/46;
      if(boat)for(let i=front?1:0;i>=0;i--){
        const size=Math.min(w*.33,h*.42)*(.55+near*.66)*(i?.72:1);
        const x=w*(i?.19:.8)+Math.sin(t*.86+i)*w*.063;
        const y=hz+h*(.12+near*.19-i*.06)+Math.sin(t*4)*2;
        foam(x,y,size,t,1,true);
        c.drawImage(boat,x-size*.5,y-size*.89,size,size);
        const flash=Math.sin(t*10)>0;
        glow(x+size*(flash?-.095:.085),y-size*.67,size*.11,flash?'#168bff':'#fe1248');
        for(let j=0;j<13;j++)oval(x+Math.sin(t*7+j)*size*.064,y+j*size*.012,size*.068,1,flash?'#70daff88':'#ff516d88');
      }
      if(heli&&trip.mode==='night'){
        const size=Math.min(h*.37,w*.31);
        const x=w*.18+Math.cos(t*.8)*w*.074,y=h*.215+Math.sin(t*2)*h*.02;
        const sx=x+.36*size,sy=y+.09*size;
        const tx=w*(.5+(10*Math.sin(race.time*.9)-state.x)*.028),ty=h*.57;
        const beam=c.createLinearGradient(sx,sy,tx,ty);
        beam.addColorStop(0,'#ffffffea');beam.addColorStop(1,'#c7f5ff36');
        c.fillStyle=beam;c.beginPath();c.moveTo(sx,sy);c.lineTo(tx-size*.43,ty);c.lineTo(tx+size*.43,ty);c.fill();
        oval(tx,ty,size*.43,size*.081,'#affeebad');
        c.drawImage(heli,x-size/2,y-size/2,size,size);
        oval(x,y-size*.19,size*.425,size*.048,'#bee9ff33');
        glow(sx,sy,size*.09,'#cbeeff');
      }
    }
    function draw(w,h,hz,focal,t,bob){
      const front=trip.camera===2;
      if(trip.mode==='lake'){
        const a=state.heading+(front?Math.PI:0),cs=Math.cos(a),sn=Math.sin(a);
        const zone=trip.zone;
        for(let i=0;i<12;i++){
          const x=zone.x+Math.cos(i*tau/12)*zone.r-state.x,z=zone.z+Math.sin(i*tau/12)*zone.r-state.z;
          const d=x*sn-z*cs;if(d<3)continue;
          const px=w/2+(x*cs+z*sn)*focal/d;
          if(px>-70&&px<w+70)buoy(px,hz+2.65*focal/d,Math.min(48,.78*focal/d),t,true,true);
        }
      }else{
        patrol(w,h,hz,t,front);
        if(!front)for(let i=4;i>=race.next;i--){
          const d=race.gateZ(i)+state.z+6;
          if(d>108||d<4)continue;
          const scale=Math.min(w*.79,h*.98)/d;
          const x=w/2+(race.gateX(i)-state.x)*scale,y=hz+4*scale;
          for(const side of [-1,1])buoy(x+side*6*scale,y,scale*.86,t,i!==race.next);
          if(i===race.next){
            const px=Math.max(26,Math.min(w-26,x));
            c.save();c.translate(px,Math.min(h*.52,y-2.8*scale));
            if(px!==x)c.rotate(Math.sign(x-px)*Math.PI/2);
            c.beginPath();c.moveTo(-12,5);c.lineTo(0,-6);c.lineTo(12,5);
            c.lineWidth=10;c.strokeStyle='#004842';c.stroke();c.lineWidth=6;c.strokeStyle='#5dff9d';c.stroke();c.restore();
          }
        }
      }
      if(trip.camera===1)return;
      const img=ship();
      if(!img)return;
      const pace=Math.min(1,Math.abs(state.speed)/14);
      const size=Math.min(w*.7,h*(front?.68:trip.mode==='lake'?.57:.48));
      const x=w*.5-state.steer*pace*w*.032,y=h*(w<h?.74:.87)+bob;
      foam(x,y,size,t,pace,front);
      c.save();c.translate(x,y-size*.45);c.rotate(-state.steer*.095*pace);
      c.drawImage(img,-size*.5,-size*.5,size,size);
      c.restore();
    }
    function radar(m,disc){
      m.translate(-120,-120);
      for(const x of [-10,250])for(let i=0;i<4;i++){
        const r=46+Math.sin(i*4+x)*9;
        disc(x,i*54+50,r,'#fadb8a');disc(x,i*54+50,r-5,'#40824c');
      }
      if(trip.mode==='jet'){
        for(let i=0;i<3;i++)if(trip.jet.standing(i))disc(75+42*i,105-22*i,11,'#ff4328');
      }else{
        for(let i=race.next;i<5;i++){
          const y=148-(race.gateZ(i)+state.z)*1.44;
          if(y<16)continue;
          for(const s of [-1,1])disc(120+(race.gateX(i)+s*6)*4,y,8,'#26ff9f');
        }
        disc(120+state.x*4,153+race.gap*1.3,11,'#ff2721');
      }
      m.translate(120+state.x*4,148);m.rotate(state.heading);
      m.fillStyle='white';m.beginPath();m.moveTo(0,-22);m.lineTo(15,15);m.lineTo(0,8);m.lineTo(-15,15);m.fill();
    }
    return {draw,backdrop,radar};
  }
  window.LakeScene={create};
})();
