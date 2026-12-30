(() => {
  'use strict';
  const clamp=(n,lo=0,hi=1)=>Math.min(hi,Math.max(lo,n));
  // Координаты в метрах: расстояние от старта, смещение от фарватера и ширина.
  const shores=[
    [-85,-41,37,'cliff'],[-68,42,45,'chalet'],[-27,-35,31,'grove'],[-16,40,44,'cliff'],
    [21,39,34,'grove'],[32,-34,32,'beacon'],[48,37,35,'chalet'],
    [72,-46,42,'grove'],[84,34,32,'cliff'],[98,-35,34,'cliff'],
    [109,37,36,'grove'],[130,-45,49,'grove'],[131,45,47,'cliff'],
    [132,0,76,'bridge'],[154,-35,32,'chalet'],[171,38,38,'grove'],
    [187,-36,34,'cliff'],[214,43,44,'chalet'],[227,-40,37,'grove'],
    [252,35,33,'beacon'],[271,-39,43,'chalet'],[298,50,53,'cliff'],[313,-48,51,'grove']
  ];
  function create({c,trip,state,art,ship,foam,buoy,oval,glow}){
    const {race}=trip;
    const nightArt=new Map();
    const sprites=[];
    let yaw=0,bank=0,bend=0,zoom=0,lastTime=-1;
    let eye,front,cockpit,night,w,h,hz,focal,cs,sn,time,pace;
    function project(x,metres){
      const dx=x-eye.x,dz=-metres-eye.z;
      const d=dx*sn-dz*cs;
      if(d<1.5)return null;
      const k=focal/d;
      return {x:w/2+(dx*cs+dz*sn)*k,y:hz+eye.eyeHeight*k,k,d};
    }
    function sky(day){
      const moon=night&&art('moon'),img=moon||day;
      if(!img.naturalWidth){
        c.fillStyle=night?'#063365':'#60bdfa';c.fillRect(0,0,w,hz+1);return;
      }
      const cut=moon?580:471;
      const width=Math.max(w*1.22,hz*img.width/cut)*(1+.06*Math.sin(-state.z*.008));
      const skyHeight=moon?width*cut/img.width:hz;
      const shift=clamp(-yaw*focal*.53-eye.x*.001*width,-(width-w)/2,(width-w)/2);
      c.save();
      c.translate(w*.5+shift,0);
      if(front)c.scale(-1,1);
      c.drawImage(img,0,0,img.width,cut,-width*.5,hz-skyHeight,width,skyHeight+1);
      if(night&&!moon){c.fillStyle='#00225cbd';c.fillRect(-w,0,w*2,hz+1);}
      c.restore();
      if(moon){
        const x=w*.5+shift+width*(front?.189:-.189);
        for(let i=0;i<36;i++){
          const a=i/36,dx=Math.sin(time*1.9+i*28)*(.008+a*.02)*w;
          oval(x+dx,hz+a*a*h*.49,w*(.012+a*.028),.6+a*1.2,'rgba(161,225,255,'+(.54*(1-a))+')');
        }
      }
    }
    // Затемняем острова один раз, не накладывая фильтр на весь экран каждый кадр.
    function scenery(key){
      const img=art(key);
      if(!img||!night||key==='bridge')return img;
      if(!nightArt.has(key)){
        const layer=document.createElement('canvas'),p=layer.getContext('2d');
        layer.width=img.width;layer.height=img.height;
        p.drawImage(img,0,0);
        p.globalCompositeOperation='source-atop';
        p.fillStyle='#00255694';p.fillRect(0,0,img.width,img.height);
        nightArt.set(key,layer);
      }
      return nightArt.get(key);
    }
    function island({x,y,k,d,key,width}){
      const img=scenery(key);
      if(!img)return;
      const span=width*k,bridge=key==='bridge';
      if(x+span*.5<0||x-span*.5>w||y>h*2.7)return;
      const height=span*img.height/img.width;
      const alpha=clamp((200-d)/95)*clamp((d-2)/6);
      if(!alpha)return;
      c.globalAlpha=alpha;
      c.drawImage(img,x-span/2,y-height,span,height+.5);
      // Рябь дробит отражение у берега. Арка остаётся сквозной.
      const strips=Math.min(28,Math.ceil(height/5));
      for(let i=0;i<strips;i++){
        const a=i/strips,dy=y+a*height*.55;
        if(dy>h)break;
        c.globalAlpha=alpha*.34*(1-a)*clamp(1-(dy-y)/(.17*h));
        if(!c.globalAlpha)break;
        c.drawImage(img,0,img.height*(1-(i+1)/strips),img.width,img.height/strips,
          x-span/2+Math.sin(i*4+time*3)*k*.18,dy,span,height*.55/strips+1);
      }
      c.globalAlpha=alpha;
      if(night){
        if(key==='beacon')glow(x,y-height*.75,span*.061,'#ffb126');
        if(key==='chalet')for(const s of [-1,1])glow(x+s*span*.104,y-height*.237,span*.046,'#ffac29');
        if(bridge)for(const s of [-1,1]){
          const base=x+s*span*.331;
          glow(base,y-height*.08,span*.05,'#ffc347');
          for(let j=0;j<14;j++){
            c.globalAlpha=alpha*(1-j/14)*.8;
            oval(base+Math.cos(j*2.7+time*4)*k*.52,y+k*j*.51,k*(1+Math.sin(j)*.4),1,'#ffcf68');
          }
          c.globalAlpha=alpha;
        }
      }
      c.globalAlpha=1;
    }
    function policeman({x,y,k,index}){
      const boat=art('patrol');
      if(!boat)return;
      const size=Math.min(w*.33,h*.34,k*9.5);
      const py=y+Math.sin(time*4+index)*size*.012;
      foam(x,py,size,time,.88,true);
      c.drawImage(boat,x-size*.5,py-size*.89,size,size);
      const blue=Math.sin(time*9+index)>0;
      const flash=blue?'#138bff':'#fe1248';
      glow(x+size*(blue?-.095:.085),py-size*.67,size*.145,flash);
      for(let j=0;j<10;j++)oval(x+Math.sin(time*7+j)*size*.064,py+j*size*.014,size*.072,1,flash+'88');
    }
    function helicopter(){
      const heli=art('heli');
      if(!heli)return;
      const size=Math.min(h*.29,w*.27);
      const small=w<690&&h<490;
      const x=w*(small?.133+.016*Math.sin(time*.9):.19+.04*Math.sin(time*.9));
      const y=hz-h*(small?.022:.058)+Math.sin(time*2)*size*.046;
      const sx=x+.36*size,sy=y+.09*size;
      const spot=project(race.beamX(),-state.z+(front?-1:1)*9);
      if(spot&&spot.y>sy+1){
        const radius=spot.k*2.8;
        c.save();c.translate(sx,sy);
        const dx=spot.x-sx,dy=spot.y-sy;
        c.transform(1,0,dx/dy,1,0,0);
        const beam=c.createLinearGradient(-radius,0,radius,0);
        for(const [a,opacity] of [[0,0],[.26,.15],[.5,.32],[.74,.15],[1,0]])
          beam.addColorStop(a,'rgba(218,245,255,'+opacity+')');
        c.fillStyle=beam;
        c.beginPath();c.moveTo(-2,0);c.lineTo(-radius,dy);c.lineTo(radius,dy);c.lineTo(2,0);c.fill();
        c.restore();
        c.save();c.translate(spot.x,spot.y);c.scale(1,.23);
        const light=c.createRadialGradient(0,0,0,0,0,radius);
        light.addColorStop(0,'#e1fffac9');light.addColorStop(1,'#69ffe600');
        oval(0,0,radius,radius,light);
        c.restore();
        for(let i=0;i<16;i++)oval(spot.x+Math.sin(i*4+time*4)*radius*.56,
          spot.y+Math.cos(i*12)*radius*.1,radius*.14,1,'#ccfffd7a');
      }
      c.drawImage(heli,x-size/2,y-size/2,size,size);
      oval(x,y-size*.19,size*.43,size*.036,'#d7f0ff52');
      glow(sx,sy,size*.07,'#d0edff');
    }
    function gates(){
      const active=race.next;
      for(let i=Math.max(0,active-3);i<Math.min(active+3,race.course.total);i++){
        const z=race.gateZ(i),x=race.gateX(i);
        if(race.course.kind==='rescue'){
          const p=project(x,z);
          if(p&&p.d<125&&i>=active)sprites.push({...p,type:'ring'});
          continue;
        }
        for(const s of [-1,1]){
          const p=project(x+s*6,z);
          if(p&&p.d<125)sprites.push({...p,type:'buoy',red:i!==active});
        }
      }
    }
    function guide(){
      if(front||race.next>=race.course.total)return;
      const dx=race.gateX(race.next)-state.x;
      const p=project(race.gateX(race.next),race.gateZ(race.next));
      if(!p)return;
      const x=clamp(p.x,24,w-24),y=clamp(p.y-3.1*p.k,hz+.035*h,h*.4);
      c.save();c.translate(x,y);
      c.rotate(clamp(dx/7,-1,1)*1.24);
      c.beginPath();c.moveTo(-10,4);c.lineTo(0,-6);c.lineTo(10,4);
      c.lineJoin=c.lineCap='round';c.lineWidth=9;c.strokeStyle='#003f3d';c.stroke();
      c.lineWidth=5;c.strokeStyle='#8effac';c.stroke();c.restore();
    }
    function finishLine({x,y,k}){
      c.save();c.translate(x,y);c.scale(k,k);
      c.fillStyle='#ffbc0a';
      for(const side of [-19,18])c.fillRect(side,-12,1,12);
      for(let j=0;j<3;j++)for(let i=0;i<36;i++){
        c.fillStyle=(i+j)%2?'#07182c':'#fff';c.fillRect(i-18,j-12,1.04,1.04);
      }
      c.restore();
    }
    function object({x,y,k,d,type,index}){
      const racer=type==='racer';
      const img=art(racer?(front?(index?'sport-front':'front'):(index?'scarlet':'yellow')):type);
      const size=Math.min(h*.32,w*.36,k*(racer?4.7:type==='ring'?3.5:6.4));
      if(!img||y>h||x<-size||x>w+size)return;
      c.save();c.globalAlpha=clamp((h-y)/(.19*h))*clamp((135-d)/30);
      const py=y+Math.sin(time*3+x*.01)*1.6;
      if(racer){
        foam(x,py,size,time,pace,front);
        c.drawImage(img,x-size*.5,py-size*.76,size,size*.8);
      }else{
        oval(x,py,size*.54,size*.1,'#05263666');
        if(type==='ring')glow(x,py-size*.2,size*.8,'#ffb61a');
        c.drawImage(img,x-size*.5,py-size*(type==='ring'?.7:.51),size,size*(type==='ring'?.77:.84));
      }
      c.restore();
    }
    function feedback(){
      const f=race.flash;
      if(!f||time-f.at>1.1)return;
      const age=time-f.at;
      c.save();c.globalAlpha=clamp((1.1-age)*3);
      c.font='900 '+clamp(h*.047,18,32)+'px "Segoe UI",sans-serif';
      c.lineWidth=5;c.lineJoin='round';c.textAlign='center';
      c.strokeStyle='#052436';c.fillStyle=f.bad?'#ffb292':'#ffeb4b';
      const y=h*(.52-age*.075);
      c.strokeText(f.text,w*.5,y);c.fillText(f.text,w*.5,y);c.restore();
    }
    function player(){
      if(cockpit)return;
      const img=ship();
      if(!img)return;
      const size=Math.min(w*.59,h*(front?.54:.423))*(1-zoom*.073);
      const center=project(state.x,-state.z);
      const x=center.x,y=center.y+Math.sin(time*5.7)*size*.009*pace;
      const sign=front?-1:1;
      const turn=sign*clamp((state.heading-yaw)*2.1,-.58,.58);
      foam(x,y,size,time,pace,front,sign*bend,trip.champion);
      c.save();c.translate(x,y-size*.15);
      c.transform(1,0,-turn*.28,1,0,0);
      c.rotate(sign*bank*.074);
      c.drawImage(img,-size*.5,-size*.8,size,size);
      c.restore();
    }
    function render(width,height,dt,water,day){
      w=width;h=height;time=race.time;
      night=trip.mode==='night';front=trip.camera===2;cockpit=trip.camera===1;
      if(time<=dt||time<lastTime)yaw=bank=bend=zoom=0;
      lastTime=time;
      pace=clamp(Math.abs(state.speed)/13);
      // Камера отстаёт от поворота руля. Пена выпрямляется позже корпуса.
      yaw+=(state.heading*.41-yaw)*(1-Math.exp(-4.4*dt));
      bank+=(state.steer*pace-bank)*(1-Math.exp(-6*dt));
      bend+=(bank-bend)*(1-Math.exp(-3.1*dt));
      zoom+=(clamp(Math.abs(state.speed)/25)-zoom)*(1-Math.exp(-3*dt));
      const tall=clamp((1.32-w/h)/.87);
      const direction=front?-1:1;
      hz=h*((cockpit?.31:.323)+tall*.016)+Math.sin(time*1.9)*h*.002;
      focal=Math.min(w*.86,h*1.32)*(1-.105*zoom);
      const lift=cockpit?2.45:4.65+tall*3.1;
      const distance=cockpit?0:focal*lift/(h*(.827-tall*.12)-hz);
      const lag=cockpit?0:bank*Math.min(1.05,w*.036*distance/focal);
      cs=direction*Math.cos(yaw);sn=direction*Math.sin(yaw);
      eye={x:state.x-distance*sn-lag*cs,z:state.z+distance*cs-lag*sn,
        speed:state.speed,heading:yaw+(front?Math.PI:0),eyeHeight:lift,night};
      if(water)water(eye,w,h,hz,focal,time);
      else{
        const sea=c.createLinearGradient(0,hz,0,h);
        sea.addColorStop(0,night?'#153b67':'#21819c');sea.addColorStop(1,night?'#005460':'#00b8ae');
        c.fillStyle=sea;c.fillRect(0,hz,w,h);
      }
      sky(day);
      // Блики закреплены на воде и проходят мимо камеры вместе с берегом.
      for(let i=0;i<350;i++){
        const x=(i*43.765-eye.x+580)%58-29,z=(i*17.82-eye.z+500)%50-25;
        const d=x*sn-z*cs;
        if(d<3)continue;
        const k=focal/d,px=w*.5+(x*cs+z*sn)*k,py=hz+lift*k;
        if(px<0||px>w||py>h)continue;
        c.globalAlpha=.25+.18*Math.sin(i+time*3);
        oval(px,py,k*.114,Math.max(.5,k*.008),night?'#8adbff':'white');
      }
      c.globalAlpha=1;
      sprites.length=0;
      const section=Math.floor(-state.z/308);
      for(let part=section-1;part<=section+1;part++){
        const mirror=part%2?-1:1;
        for(const [z,x,width,key] of shores){
          if(z<0||z>=308||key==='bridge'&&part%2)continue;
          const p=project(x*mirror,z+part*308);
          if(p&&p.d<200)sprites.push({...p,width,key,type:'bank'});
        }
      }
      gates();
      for(const log of race.logs){
        if(Math.abs(log.z+state.z)>110||log.hit)continue;
        const p=project(log.x,log.z);
        if(p)sprites.push({...p,type:'timber'});
      }
      race.rivals.forEach((r,i)=>{
        const p=project(r.x,r.z);
        if(p&&p.d<140)sprites.push({...p,type:'racer',index:i});
      });
      const end=project(0,race.gateZ(race.course.total-1));
      if(end&&end.d<165)sprites.push({...end,type:'finish'});
      if(front&&race.course.kind==='chase')for(let i=0;i<2;i++){
        const p=project(clamp(state.x*.46+(i?10:-10),-16,16),-state.z-race.gap-12*i);
        if(p)sprites.push({...p,type:'patrol',index:i});
      }
      sprites.sort((a,b)=>b.d-a.d);
      for(const p of sprites){
        if(p.type==='bank')island(p);
        else if(p.type==='patrol')policeman(p);
        else if(p.type==='finish')finishLine(p);
        else if(p.type!=='buoy')object(p);
        else{
          if(p.x<-50||p.x>w+50||p.y>h*.94)continue;
          c.globalAlpha=clamp((h*.94-p.y)/(.18*h))*clamp((125-p.d)/35);
          if(c.globalAlpha)buoy(p.x,p.y,Math.min(h*.062,p.k*.8),time,p.red);
          c.globalAlpha=1;
        }
      }
      if(night&&race.course.kind==='chase'){
        // За мостом вертолёт скрывается, затем снова догоняет катер.
        const visibility=clamp((race.bridgeDistance()-14)/14);
        if(visibility){
          c.save();c.globalAlpha=visibility;helicopter();c.restore();
        }
      }
      player();guide();feedback();
    }
    return {render};
  }
  window.LakeTrack={create};
})();
