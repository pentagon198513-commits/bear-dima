'use strict';
const $=id=>document.getElementById(id),A=Astronomy,deg=Math.PI/180,{sin,cos,atan2,asin,hypot}=Math,
 clamp=(v,l,h)=>Math.max(l,Math.min(v,h)),wrap=v=>(v%360+360)%360,delta=v=>wrap(v+180)-180,
 compass=a=>['С','СВ','В','ЮВ','Ю','ЮЗ','З','СЗ'][Math.round(wrap(a)/45)%8],
 degrees=a=>Math.round(a)+'°',bearing=a=>wrap(Math.round(a))+'° '+compass(a),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function unit(az,alt){let a=az*deg,b=alt*deg;return [sin(a)*cos(b),cos(a)*cos(b),sin(b)]}
function equ(x,y){return [cos(x*deg)*cos(y*deg),sin(x*deg)*cos(y*deg),sin(y*deg)]}
function read(k,d){try{return JSON.parse(localStorage.getItem('zenit-'+k))??d}catch{return d}}
function save(k,v){try{localStorage.setItem('zenit-'+k,JSON.stringify(v))}catch{}}
const base={lat:55.44,lon:37.75,label:'Домодедово',source:'demo'};
function savedPlace(){
 const l=read('loc',null);
 if(!l||!Number.isFinite(l.lat)||!Number.isFinite(l.lon)||Math.abs(l.lat)>90||Math.abs(l.lon)>180||typeof l.label!=='string'||/[<>&"']/.test(l.label))return base;
 if(l.source==='device'&&!Number.isFinite(l.at))return base;
 if(l.source==='device'&&Date.now()-l.at>3600000)l.label='Сохранено';
 return l
}
const S={loc:savedPlace(),lines:read('lines',true),labels:read('labels',true),fov:read('fov',68),zoom:1,cameraZoom:1,az:180,alt:20,roll:0,live:false,lock:true,target:null,mag:0,fix:0,tilt:0,mode:'map'};
const sky=$('sky'),ctx=sky.getContext('2d'),mountain=new Image();mountain.src='valley.webp';
const areas=catalog.groups.map(([code,name,x,y])=>({name,code,v:equ(x,y)})),groupName=Object.fromEntries(areas.map(o=>[o.code,o.name]));
const traces=catalog.lines.map(line=>line.map(([x,y])=>({v:equ(x,y)})));
const starColor=b=>b<0?'#a0caff':b<.35?'#c3dfff':b<.7?'#fff5db':b<1.2?'#ffcd90':'#ffaf77';
const stars=catalog.stars.map(([id,x,y,m,b,ru,code,symbol,en])=>({id,x,y,m,ru,name:ru||(symbol&&code?symbol+' '+code:'HIP '+id),code,en,symbol,v:equ(x,y),color:starColor(b),kind:'Звезда'}));
for(const s of stars){
 s.code=A.Constellation(wrap(s.x)/15,s.y).symbol;
 // Distinguish υ³ Eri (Beemim) from υ⁴ Eri in the source catalogue.
 if(s.id===20535)s.symbol='υ³';
 if(s.id===20042){s.symbol='υ⁴';s.ru=s.en='';s.name='υ⁴ Eri'}
}
const dust=catalog.faint.flatMap(([x,y,m],i)=>{
 const row=faintIndex.length===catalog.faint.length?faintIndex[i]:null;if(!row)return [];
 const [id,code,b,...info]=row;
 if(info.length)starInfo[id]=info;
 return [{id,name:'HIP '+id,x,y,m,b,code,v:equ(x,y),color:starColor(b),kind:'Звезда',dim:true}]
});
faintIndex.length=0;catalog.faint.length=0;
const planets=[['Moon','Луна','#fff6cf'],['Mercury','Меркурий','#c8bcaf'],['Venus','Венера','#ffe7b0'],['Mars','Марс','#ff9465'],['Jupiter','Юпитер','#ffd499'],['Saturn','Сатурн','#eec990'],['Uranus','Уран','#a3e6ee'],['Neptune','Нептун','#719aff'],['Sun','Солнце','#ffdd78']].map(([key,name,color])=>({key,name,color,kind:key==='Moon'?'Спутник Земли':key==='Sun'?'Звезда':'Планета'}));
const objects=[...planets,...stars],tau=stars.find(s=>s.id===8102),sun=planets.at(-1),allFixed=[...stars,...areas,...traces.flat(),...dust];
let w,h,dpr,f,cx,cy,F,U,R,hits=[],frame=0;
function refresh(when=new Date()){
 S.epoch=when;let {lat,lon,label}=S.loc,o=new A.Observer(lat,lon,0),r=A.Rotation_EQJ_HOR(when,o).rot;
 for(let obj of allFixed){
  let [x,y,z]=obj.v,n=r[0][0]*x+r[1][0]*y+r[2][0]*z,e=-(r[0][1]*x+r[1][1]*y+r[2][1]*z),u=r[0][2]*x+r[1][2]*y+r[2][2]*z;
  obj.p=[e,n,u];obj.alt=asin(clamp(u,-1,1))/deg;obj.az=wrap(atan2(e,n)/deg);
  obj.alt+=A.Refraction('normal',obj.alt);obj.p=unit(obj.az,obj.alt)
 }
 for(let p of planets){
  const eq=A.Equator(p.key,when,o,true,true),hor=A.Horizon(when,o,eq.ra,eq.dec,'normal'),eqj=A.Equator(p.key,when,o,false,true);
  p.code=A.Constellation(eqj.ra,eqj.dec).symbol;p.az=hor.azimuth;p.alt=hor.altitude;p.p=unit(p.az,p.alt);p.distance=eq.dist;
  p.m=A.Illumination(p.key,when).mag;
 }
 S.phase=A.MoonPhase(when);
 try{S.mag=Magnetic.model(when,{allowOutOfBoundsModel:true}).point([lat,lon]).decl||0}catch{S.mag=0}
 $('city').textContent=S.loc.source==='demo'?'Геопозиция':label;$('clock').textContent=when.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
 if(!S.initialized){S.initialized=true;S.target=stars.find(s=>s.alt>17&&s.alt<35&&s.ru)||stars.find(s=>s.alt>0)}
 if(S.lock&&S.target&&!S.live){S.az=S.target.az;S.alt=S.target.alt}
 invalidate()
}
function perspective(){
 const a=S.az*deg,b=S.alt*deg,t=S.roll*deg,cr=cos(t),sr=sin(t),r=[cos(a),-sin(a),0],u=[-sin(a)*sin(b),-cos(a)*sin(b),cos(b)];
 F=unit(S.az,S.alt);U=u.map((v,i)=>v*cr+r[i]*sr);R=r.map((v,i)=>v*cr-u[i]*sr);
 cx=w*.5;cy=h*(S.live?.5:h<560?.44:.445);
 if(S.live){
  const V=$('video'),vw=V.videoWidth||w,vh=V.videoHeight||h;
  f=Math.max(vw,vh)*Math.max(w/vw,h/vh)/2/Math.tan(S.fov*deg/2)*S.cameraZoom
 }else f=Math.max(h*.64,w*.385)*S.zoom
}
function project(o,pad=30){
 let p=o.p,z=dot(F,p);
 if(z<(S.live?.08:-.48))return false;
 let k=S.live?f/z:2*f/(1+z);
 o.sx=cx+dot(R,p)*k;o.sy=cy-dot(U,p)*k;
 return o.sx>-pad&&o.sx<w+pad&&o.sy>-pad&&o.sy<h+pad
}
const sprites=new Map();
function halo(x,y,size,color,alpha=1){
 if(!sprites.has(color)){
 let cv=document.createElement('canvas');cv.width=cv.height=96;let c=cv.getContext('2d'),g=c.createRadialGradient(48,48,0,48,48,48);
 for(let [t,a] of [[0,'ff'],[.09,'ac'],[.22,'55'],[.47,'20'],[1,'00']])g.addColorStop(t,color+a);
 c.fillStyle=g;c.fillRect(0,0,96,96);sprites.set(color,cv)}
 ctx.globalAlpha=alpha;ctx.drawImage(sprites.get(color),x-size,y-size,size*2,size*2);ctx.globalAlpha=1
}
function circle(x,y,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()}
function stroke(x,y,xx,yy,c,width=1){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(xx,yy);ctx.strokeStyle=c;ctx.lineWidth=width;ctx.stroke()}
function backdrop(){
 if(S.live&&!S.video){ctx.fillStyle='#07142b';ctx.fillRect(0,0,w,h);return}if(S.live){ctx.fillStyle='rgba(0,6,16,.07)';ctx.fillRect(0,0,w,h);return}
 let ry=cy+2*f*Math.tan(S.alt*deg/2),mh=Math.max(w/3,h*.42)*clamp(S.zoom,.99,2),top=ry-.73*mh;
 let g=ctx.createLinearGradient(0,0,0,Math.max(1,top));g.addColorStop(0,'#03091c');g.addColorStop(1,'#081937');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
 if(ry>-mh&&top<h&&mountain.naturalWidth){
 let mw=mh*3,off=(w-mw)/2;ctx.drawImage(mountain,off,top,mw,mh);
 ctx.fillStyle='#010309';ctx.fillRect(0,top+mh-1,w,h);
 let shade=ctx.createLinearGradient(0,top,0,top+mh*.42);shade.addColorStop(0,'#081937');shade.addColorStop(1,'#08193700');ctx.fillStyle=shade;ctx.fillRect(0,top-1,w,mh*.43)
 }
 if(S.alt<-1){ctx.fillStyle='#060e23c9';ctx.fillRect(0,0,w,h)}
}
function drawPoint(o){
 const x=o.sx,y=o.sy,sel=o===S.target,bright=o.m<2.1,col=o.color;
 let r=o.key?4.8:Math.max(.5,2.38-o.m*.314);
 if(o.key==='Moon'||o.key==='Sun')r=12;
 if(sel)r=Math.max(r,4);
 if(!S.live)r*=clamp(Math.pow(S.zoom,.32),.82,1.96);
 else if(o.key==='Moon'||o.key==='Sun')r=Math.max(9,f*Math.tan(.26*deg));
 if(sel||bright||o.key){halo(x,y,r*(sel?10:6),col,sel?.9:.75);if(sel||o.m<1){stroke(x-r*3,y,x+r*3,y,col+'66');stroke(x,y-r*3,x,y+r*3,col+'88')}}
 else if(o.m<3.8)halo(x,y,r*4,col,.43);
 circle(x,y,r,col);if(!o.key&&o.m<3.7)circle(x,y,r*.75,'#ffffff');
 if(o.key==='Moon'){
 let ph=S.phase*deg;ctx.beginPath();
 for(let i=0;i<=40;i++){let a=Math.PI*i/40;ctx.lineTo(x+r*sin(a)*(ph<Math.PI?-1:1),y-r*cos(a))}
 for(let i=40;i>=0;i--){let a=Math.PI*i/40;ctx.lineTo(x+r*sin(a)*cos(ph)*(ph<Math.PI?1:-1),y-r*cos(a))}
 ctx.fillStyle='#1f2c46';ctx.fill()
 }
}
function targetRing(x,y,r,color){
 ctx.strokeStyle=color;ctx.lineWidth=1.5;
 for(let a=0;a<6.2;a+=Math.PI/2){
 ctx.beginPath();ctx.arc(x,y,r,a+.22,a+Math.PI/2-.22);ctx.stroke();
 stroke(x+(r-4)*cos(a),y+(r-4)*sin(a),x+(r+4)*cos(a),y+(r+4)*sin(a),color,1.4)}
}
function labels(){
 let occupied=[],mobile=w<600;
 function label(o,text,style){
  let main=style===1,area=style===2;
  ctx.font=(main?'600 17px':area?'500 12px':o.key?'550 15px':'500 14px')+' -apple-system,Arial,sans-serif';
  let len=ctx.measureText(text).width,x=o.sx,y=o.sy,dist=main?34:o.key?18:10;
  let candidates=area?[[x-len/2,y]]:[[x+dist,y],[x-len-dist,y],[x-len/2,y-dist-8],[x-len/2,y+dist+8]];
  for(let [l,b] of candidates){
   if(l<8||l+len>w-8||b<80||(b<102&&Math.abs(l+len/2-cx)<158)||b>h-68||(!main&&b>h-178&&Math.abs(l+len/2-cx)<218)||(!main&&b<145&&w<1020&&Math.abs(l+len/2-cx)<125)||(l+len>w-68&&Math.abs(b-h*.48)<151))continue;
   if(occupied.some(([x1,y1,x2,y2])=>l<x2&&l+len>x1&&b<y2&&b>y1))continue;
   occupied.push([l-11,b-(area?36:24),l+len+11,b+(area?36:24)]);
   ctx.shadowBlur=5;ctx.shadowColor='#03081a';ctx.fillStyle=main?'#91ffe1':area?'#8fbbda':o.key?'#ffdc9c':'#edf5ff';ctx.fillText(text,l,b+5);ctx.shadowBlur=0;
   hits.push({l,b,len,o});break
  }
 }
 if(S.target&&S.target.visible){let o=S.target;targetRing(o.sx,o.sy,23,'#82f8db');label(o,o.name,1)}
 if(!S.labels)return;
 for(let o of planets)if(o.visible&&o!==S.target)label(o,o.name,0);
 for(let o of stars)if(o.visible&&o!==S.target&&o.ru&&o.m<(S.live?2.9:mobile?2.55:2.9)+Math.log2(S.live?S.cameraZoom:S.zoom)*.6)label(o,o.name,0);
 if(S.lines)for(let o of areas)if((o.alt>0||S.alt<0)&&project(o))label(o,[...o.name.toUpperCase()].join(' '),2);
}
function compassTape(){
 let c=$('tape'),tw=c.clientWidth;
 if(c.width!==Math.round(tw*dpr)||c.height!==Math.round(42*dpr)){c.width=Math.round(tw*dpr);c.height=Math.round(42*dpr)}
 let t=c.getContext('2d');t.setTransform(dpr,0,0,dpr,0,0);t.clearRect(0,0,tw,42);t.textAlign='center';t.font='12px Arial';
 for(let i=Math.floor(S.az/5)*5-55;i<S.az+55;i+=5){
 let x=tw/2+(i-S.az)*3.1;t.fillStyle='#c2d9efaa';t.fillRect(x,9,1,i%15===0?10:5);if(i%15===0){t.fillStyle='#d5e7ffcf';t.fillText(i%45===0?compass(i):wrap(i)+'°',x,35)}}
 t.fillStyle='#83f8d8';t.beginPath();t.moveTo(tw/2-4,5);t.lineTo(tw/2+4,5);t.lineTo(tw/2,12);t.fill();
 let heading=wrap(Math.round(S.az));if(S.lastHeading!==heading){$('heading').innerHTML='<b>'+compass(S.az)+'</b> '+heading+'°';S.lastHeading=heading}
}
function render(){
 frame=0;perspective();ctx.clearRect(0,0,w,h);backdrop();hits=[];
 const hiddenSky=S.live&&(S.mode!=='ready'||!!$('alignBox'));
 $('bearing').hidden=hiddenSky;
 if(hiddenSky){
  S.near=null; S.centered=false;
  for(const o of objects)o.visible=false;if(S.target?.dim)S.target.visible=false;
  if($('alignBox')||S.mode==='relative'||S.mode==='motion'||S.mode==='blocked')targetRing(cx,cy,17,'#86f5d6');
  display();return
 }
 let below=!S.live&&S.alt<0;
 if(!S.live){
 ctx.fillStyle='#cbdfff';ctx.globalAlpha=.39;
 const px=clamp(S.zoom,.9,2.4);
 for(let o of dust){
  o.visible=(below||o.alt>=0)&&project(o);
  if(o.visible)ctx.fillRect(o.sx-px/2,o.sy-px/2,px,px)
 }
 ctx.globalAlpha=1;
 }
 if(S.lines){
 ctx.lineWidth=1;ctx.beginPath();ctx.strokeStyle=S.live?'#88d4ff8a':'#79c1ee73';
 for(let line of traces){let prev=null;for(let v of line){
  const ok=(v.alt>=0||below)&&project(v,Math.max(w,h)*.45);
  if(ok&&prev){ctx.moveTo(prev.sx,prev.sy);ctx.lineTo(v.sx,v.sy)}
  prev=ok?v:null
 }}ctx.stroke()
 }
 const limit=S.live?4.2+Math.log2(S.cameraZoom)*.85:Infinity;
 for(let i=objects.length-1;i>=0;i--){
  const o=objects[i];o.visible=(below||o.alt>=0)&&(!S.live||o.m<limit||o.key||o===S.target)&&project(o);
  if(o.visible)drawPoint(o)
 }
 if(S.target?.dim){const o=S.target;o.visible=(below||o.alt>=0)&&project(o);if(o.visible)drawPoint(o)}
 labels();compassTape();
 if(S.live){
  targetRing(cx,cy,14,'#ffffffbb');
  S.near=null;let best=cos(Math.atan(26/f));
  if(!S.target&&S.mode==='ready')for(const o of objects){if(!o.visible||o===sun)continue;const score=dot(F,o.p);if(score>best){best=score;S.near=o}}
  if(S.target){
   let p=S.target.p,z=dot(p,F),angle=Math.acos(clamp(z,-1,1))/deg,theta=atan2(-dot(p,U),dot(p,R));
   S.centered=angle<=Math.atan(18/f)/deg;
   S.turn=['вправо','вправо и вниз','вниз','влево и вниз','влево','влево и вверх','вверх','вправо и вверх'][Math.round(wrap(theta/deg)/45)%8];
   if(!S.centered&&S.target.alt>=0&&S.mode==='ready'&&!$('alignBox')){
    ctx.save();ctx.translate(cx,cy);ctx.rotate(theta);ctx.fillStyle='#86f5d6';ctx.beginPath();ctx.moveTo(56,0);ctx.lineTo(34,-11);ctx.lineTo(39,0);ctx.lineTo(34,11);ctx.closePath();ctx.strokeStyle='#052e35';ctx.lineWidth=2;ctx.stroke();ctx.fill();ctx.restore()
   }
   S.angle=angle
  }
 }
 display()
}
function invalidate(){if(!frame)frame=requestAnimationFrame(render)}
function resize(){w=sky.clientWidth;h=sky.clientHeight;dpr=Math.min(devicePixelRatio||1,2.5);sky.width=w*dpr;sky.height=h*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);invalidate()}
mountain.onload=invalidate;
