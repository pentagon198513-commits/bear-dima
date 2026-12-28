(function(){
  'use strict';
  // Уход в сторону, нырок, возврат лески за рывок и характерный ритм вибрации.
  const moves={
    crucian:['Тянет вбок', .68,.18,.24,[28,90,25]],
    perch:['Частые толчки', .55,.34,.28,[22,40,26,44,22]],
    bream:['Упирается боком', .83,.27,.39,[70,115,48]],
    pike:['Бросок в сторону', 1.6,.12,.89,[85,42,38]],
    catfish:['Тянет на дно', .24,1,.95,[130,85,110]],
    gold:['Кружит', .93,.38,.32,[18,55,18,55,38]],
    roach:['Мелкая дрожь', .42,.27,.18,[16,44,15]],
    rudd:['Уходит по воде', 1.1,.04,.3,[35,55,24]],
    tench:['Уходит в траву', 1.12,.52,.62,[70,75,50]],
    carp:['Сильная потяжка', 1,.68,.78,[85,65,90]],
    wildcarp:['Длинный бросок', 1.4,.48,1.08,[96,45,68,65,42]],
    zander:['Трясёт головой', .68,.52,.54,[46,55,45]],
    trout:['Резкий разворот', 1.35,.08,.56,[34,32,28,44,54]],
    grayling:['Уходит по дуге', 1.08,.14,.41,[32,65,25,55,19]],
    burbot:['Тянет в глубину', .42,.87,.72,[99,100,92]],
    ruffe:['Мелкие рывки', .34,.18,.12,[14,34,14,34,14]],
    salmon:['Резкий бросок',1.45,.17,.81,[48,36,72,48,32]],
    sturgeon:['Тянет ко дну',.35,1,.92,[124,86,138]],
    chub:['Уходит зигзагом',1.15,.12,.43,[25,42,26]],
    asp:['Мчится вбок',1.63,.18,.76,[78,40,52]],
    amur:['Уходит в заросли',1.22,.55,.95,[85,54,94]],
    ide:['Идёт кругами',1.07,.33,.53,[34,55,40,52,30]]
  };
  function create(fish,length){
    const [label,side,dive,escape,pulse]=moves[fish.id];
    const turns=Math.ceil((fish.profile.minFight*.95+fish.hp*.01+Math.max(0,length-10)*.095)/.21);
    // Возвращаем долю лески: у самого берега один рывок не отменяет всю подмотку.
    const retreat=escape*length/(9+Math.min(4,fish.weight*.7));
    return {length,left:length,turn:length/turns,label,side,dive,escape:retreat,pulse,
      load:.86+.28*fish.size,runStart:0,runEnd:0,number:0,drag:0};
  }
  function beginRun(f,start,end){
    f.runStart=start; f.runEnd=end; f.number++;
    f.drag=f.load*(.22+.78*f.left/f.length);
  }
  // Нарастание и спад усилия. Разность значений сохраняет результат при пропуске кадров.
  const pull=t=>t-Math.sin(2*Math.PI*t)/(2*Math.PI);
  function run(f,profile,start,end){
    const duration=f.runEnd-f.runStart;
    const gain=pull((end-f.runStart)/duration)-pull((start-f.runStart)/duration);
    const lost=Math.min(f.length*1.12-f.left,f.escape*f.drag*gain*.62);
    f.left+=lost;
    return gain*duration/1000*profile.pull*f.drag*.55;
  }
  function motion(f,fish,now){
    const t=Math.max(0,Math.min(1,(now-f.runStart)/Math.max(1,f.runEnd-f.runStart)));
    const effort=Math.sin(t*Math.PI);
    const dir=fish.direction*(f.number%2?1:-1);
    const wave=fish.profile.rhythm*t*Math.PI;
    let dx=f.side*(.85+.15*Math.sin(wave));
    if(['trout','gold','salmon','chub','ide'].includes(fish.id)) dx*=Math.cos(2*Math.PI*t);
    if(['ruffe','perch','zander','roach'].includes(fish.id)) dx*=Math.sin(wave*2);
    return {x:dir*dx*effort*fish.profile.sway,depth:f.dive*effort,effort};
  }
  window.FishingFight={create,beginRun,run,motion};
})();
