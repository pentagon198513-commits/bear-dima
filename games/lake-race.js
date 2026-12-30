(() => {
  'use strict';
  // В гонке ось озера совпадает с трассой, а x показывает отклонение от её середины.
  function create({state,notify,sound,haptic,finish,play}){
    let elapsed,gap,next,stars,night,boost,cooldown,warning,done;
    const directions=[0,-1,1,1,-1];
    const gateX=i=>directions[i]*(night?9:7.5);
    const gateZ=i=>41+i*50;
    function start(dark){
      elapsed=next=stars=boost=cooldown=warning=0;
      night=dark;gap=35;done=false;
    }
    function siren(){
      const ac=sound();
      if(!ac)return;
      const t=ac.currentTime,osc=ac.createOscillator(),gain=ac.createGain();
      osc.frequency.setValueAtTime(460,t);
      osc.frequency.exponentialRampToValueAtTime(805,t+.24);
      osc.frequency.exponentialRampToValueAtTime(430,t+.65);
      gain.gain.setValueAtTime(0,t);
      gain.gain.linearRampToValueAtTime(.043,t+.05);
      gain.gain.linearRampToValueAtTime(0,t+.65);
      osc.connect(gain);gain.connect(ac.destination);osc.start(t);osc.stop(t+.66);
    }
    function turbo(){
      if(cooldown||done)return;
      boost=2.7;cooldown=6;play('cast',{seconds:.6,depth:1});haptic(38);
    }
    function tick(dt,base){
      if(done)return;
      elapsed+=dt;
      cooldown=Math.max(0,cooldown-dt);boost=Math.max(0,boost-dt);
      const beam=night&&Math.abs(-state.z-132)>24&&Math.abs(state.x-beamX())<2.8;
      // Отставание патруля зависит от реальной скорости и попадания в луч.
      const chase=base*(night?.98:.89)+(beam?2.3:0);
      if(elapsed>2)gap=Math.min(46,gap+(state.speed*Math.cos(state.heading)-chase)*dt);
      warning-=dt;
      if(warning<=0){siren();warning=gap<12?2.4:6;}
      if(gap<=0){done=true;finish(false,stars);return;}
      if(-state.z>=gateZ(next)){
        if(Math.abs(state.x-gateX(next))<=6){
          stars++;gap=Math.min(46,gap+6);haptic(23);play('bait');
        }else{
          gap-=7;play('splash',{depth:.6});haptic([45,50,45]);
          notify('Мимо! К следующим воротам');
        }
        next++;
        if(next===5){done=true;finish(stars>=3&&gap>0,stars);}
      }
    }
    const beamX=()=>10*Math.sin(elapsed*.9);
    return {start,tick,turbo,gateX,gateZ,beamX,get next(){return next;},get stars(){return stars;},
      get gap(){return gap;},get boost(){return boost;},get cooldown(){return cooldown;},get time(){return elapsed;}};
  }
  window.LakeRace={create};
})();
