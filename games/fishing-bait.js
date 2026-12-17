(function () {
  'use strict';

  const baits = [
    {id:'worm', name:'Червь', icon:'🪱'},
    {id:'bread', name:'Хлеб', icon:'🍞'},
    {id:'corn', name:'Кукуруза', icon:'🌽'},
    {id:'fly', name:'Муха', icon:'🪰'},
    {id:'minnow', name:'Живец', icon:'🐟'},
    {id:'meat', name:'Мясо', icon:'🥩'}
  ];

  // Список возможного улова и подсказки используют одни игровые веса.
  const boosts = new Map([
    ['worm',   {crucian:3, perch:3, ruffe:3, tench:4, bream:2, catfish:2, roach:1}],
    ['bread',  {roach:4, rudd:5, bream:4, crucian:2, gold:2}],
    ['corn',   {carp:9, wildcarp:9, bream:4, tench:4, crucian:2}],
    ['fly',    {trout:7, grayling:9, rudd:4, roach:2, gold:2}],
    ['minnow', {pike:9, zander:10, perch:3, burbot:5}],
    ['meat',   {catfish:14, burbot:12, tench:4, ruffe:2}]
  ]);

  function weightedFish(baitId, previousName) {
    const boost = boosts.get(baitId) || boosts.get('worm');
    return window.FishingSpecies.fish.map(fish => {
      // Сапогу даём меньше одного шанса на тысячу даже после снижения веса повтора.
      const base = fish.junk ? .05 : fish.rarity * (boost[fish.id] || 0);
      return {fish, weight:fish.name === previousName ? base * .25 : base};
    });
  }

  function targets(baitId) {
    return weightedFish(baitId)
      .filter(item => !item.fish.junk && item.weight>0)
      .sort((a,b) => b.weight - a.weight)
      .map(item => item.fish);
  }

  function choose(baitId, previousName, random = Math.random) {
    const pool = weightedFish(baitId, previousName);
    let value = random() * pool.reduce((sum,item) => sum + item.weight, 0);
    for (const {fish, weight} of pool) {
      value -= weight;
      if (value < 0) return fish;
    }
    return pool[pool.length - 1].fish;
  }

  window.FishingBait = {baits, choose, targets};
})();
