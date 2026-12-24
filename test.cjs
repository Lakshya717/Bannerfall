const assert=require('node:assert/strict');
const fs=require('node:fs');
const engine=['world','battle'].map(n=>fs.readFileSync(n+'.js','utf8')).join('\n');
const run=new Function('assert',engine+'\n('+tests.toString()+')()');
function tests(){
  const wins=[0,0,0];
  function simulate(m,troops,seed){
    let g=newBattle(m,troops,defaults,seed);
    while(g.winner===null){
      step(g);
      for(const u of g.units)assert.ok(Number.isFinite(m.cost[idx(u.x,u.y)]));
    }
    assert.ok(g.tick<3600,'timeout '+m.seed);
    assert.ok(!g.hp[0]||!g.hp[1]||!g.units.length);
    return [g.winner,g.tick,g.hp,g.units.length];
  }
  for(const spec of maps){
    const m=terrain(spec),troops=starting(m);
    assert.equal(troops.length,240);
    for(let seed=1;seed<=10;seed++){
      const result=simulate(m,troops,seed);
      if(seed===1)assert.deepEqual(result,simulate(m,troops,seed));
      wins[result[0]]++;
    }
  }
  console.log('30 preset battles and three replays passed. Crimson, Azure, draws:',wins);
  for(let i=0;i<9;i++){
    const m=terrain({seed:3733*i+24,type:i%3});
    simulate(m,starting(m),i+1);
    for(let k=0;k<m.cost.length;k++)if(!m.water[k])assert.ok(isFinite(m.paths[0][k])&&isFinite(m.paths[1][k]));
  }
  console.log('9 extra maps passed reachability and battle checks');
  const m=terrain(maps[2]),random=rng(76);
  for(let n=1;n<=3;n++){
    let wins=0;
    let placement=[{x:620,y:600,side:1,weapon:0}];
    for(let i=0;i<n;i++)placement.push({x:615,y:596+4*i,side:0,weapon:0});
    for(let i=0;i<10000;i++){
      const g=newBattle(m,placement,defaults,random()*4294967296);
      step(g);assert.equal(g.units.length,n);
      wins+=g.units.every(u=>u.side===0)?1:0;
    }
    console.log(n+' v 1:',wins/100+'%');
    assert.ok(Math.abs(wins/10000-winChance(n,1))<.018);
  }
  let g=newBattle(m,[{x:615,y:600,side:0,weapon:2},{x:650,y:600,side:1,weapon:0}],defaults,27);
  g.random=()=>.99;step(g);assert.equal(g.units[0].ready,4);assert.equal(g.units.length,2);
  step(g);assert.equal(g.fx.length,0);
  step(g);assert.equal(g.fx.length,0);
  console.log('Unopposed bow miss and cooldown passed');
  assert.equal(durability(1),1);assert.equal(durability(120),24);assert.equal(durability(121),25);
  assert.ok(enemyChance(10,500)>enemyChance(70,500));
  assert.ok(enemyChance(50,500)>enemyChance(50,150));
  const march=[{x:540,y:600},{x:535,y:350},{x:900,y:354},{x:1200,y:354}];
  const ford=terrain(maps[0]);
  let trial=newBattle(ford,[{x:540,y:600,side:0,weapon:0,route:march}],defaults,1);
  let minY=600,crossed=false;
  while(trial.winner===null){
    step(trial);const u=trial.units[0];minY=Math.min(minY,u.y);
    if(ford.water[idx(u.x,u.y)]===2&&Math.abs(u.y-354)<15)crossed=true;
    assert.ok(isFinite(ford.cost[idx(u.x,u.y)]))
  }
  console.log('Northern route',minY,crossed,trial.tick,trial.winner);
  assert.equal(trial.winner,0);assert.ok(minY<390&&crossed);
  const guard={x:600,y:600,side:0,weapon:2,hold:true};
  const invader={x:630,y:600,side:1,weapon:0};
  const duel=newBattle(ford,[guard,invader],defaults,25);
  duel.random=()=>.9;
  step(duel);
  assert.equal(duel.units[0].ready,4);
  assert.equal(duel.units[0].x,guard.x);
  assert.equal(duel.units[0].reach,attackRadius(ford,idx(guard.x,guard.y),defaults[2].range));
  step(duel);assert.equal(duel.units[0].x,guard.x);
  const sentry=newBattle(ford,[guard,{...invader,x:1320}],defaults,31);
  for(let i=0;i<50;i++)step(sentry);
  assert.deepEqual([sentry.units[0].x,sentry.units[0].y],[600,600]);
  assert.ok(sentry.units[1].x<1320);
  const standoff=newBattle(ford,[guard,{...invader,x:1320,hold:true}],defaults,20);
  step(standoff);assert.ok(standoff.stalemate);assert.equal(standoff.winner,2);
  const close=newBattle(ford,[guard,{...invader,hold:true}],defaults,30);
  close.random=()=>.9;step(close);assert.equal(close.winner,null);
  close.random=()=>.1;step(close);step(close);step(close);
  assert.equal(close.units.length,1);assert.equal(close.winner,2);
  const crowd=newBattle(ford,[guard,...Array.from({length:10},(_,i)=>({...guard,x:590+i*2,hold:false}))],defaults,1);
  for(let i=0;i<10;i++)step(crowd);
  assert.deepEqual([crowd.units[0].x,crowd.units[0].y],[600,600]);
  console.log('Hold, moving allies, cooldown, stalemate and range checks passed');
  // Check both sides of the radius boundary, including across many map cells.
  const flat={...ford,heights:new Float32Array(ford.heights.length),woods:new Float32Array(ford.woods.length)};
  const patch={heights:[.5],woods:[.25]};
  assert.equal(attackRadius(patch,0,100,{elevation:80,vegetation:-40}).toFixed(1),'130.0');
  assert.equal(attackRadius(patch,0,100,{elevation:0,vegetation:0}),100);
  assert.equal(attackRadius(patch,0,100,{elevation:-300,vegetation:0}),0);
  const high={...flat,heights:new Float32Array(flat.heights.length).fill(1)};
  for(let weapon=0;weapon<3;weapon++){
    const troops=[{x:300,y:300,side:0,weapon,hold:true},{x:460,y:300,side:1,weapon,hold:true}];
    const custom=defaults.map(w=>({...w,range:100,elevation:0}));
    const off=newBattle(high,troops,custom,1);step(off);assert.ok(off.stalemate);
    custom[weapon].elevation=80;
    const on=newBattle(high,troops,custom,1);step(on);assert.equal(on.fx.length,1);
  }
  for(let weapon=0;weapon<3;weapon++){
    const long=defaults.map(w=>({...w,range:800}));
    const shooter={side:0,x:100,y:200,weapon,hold:true};
    const foe={side:1,x:580,y:840,weapon,hold:true};
    const edge=newBattle(flat,[shooter,foe],long,42);
    step(edge);assert.equal(edge.units.length,1);
    assert.equal(edge.fx.length,1);assert.ok(edge.fx[0].hit);
    const outside=newBattle(flat,[shooter,{...foe,y:841}],long,42);
    step(outside);assert.equal(outside.fx.length,0);assert.ok(outside.stalemate);
    const huge=defaults.map(w=>({...w,range:1000000}));
    const across=newBattle(ford,[{...shooter,x:5,y:8},{...foe,x:1795,y:1192}],huge,7);
    step(across);assert.equal(across.units.length,1);
    const mixed=defaults.map((w,i)=>({...w,range:i===weapon?900:10}));
    const oneWay=newBattle(flat,[shooter,{...foe,weapon:(weapon+1)%3}],mixed,3);
    oneWay.random=()=>.95;step(oneWay);
    assert.equal(oneWay.units[0].ready,1+mixed[weapon].delay);
    assert.equal(oneWay.units[1].ready,0);
    assert.equal(oneWay.units[0].local,null);
    assert.equal(oneWay.winner,null);assert.equal(oneWay.fx.length,1);
    const flagTest=newBattle(flat,[{...shooter,hold:false}],huge,4);
    const oldHP=flagTest.hp[1];step(flagTest);assert.equal(flagTest.hp[1],oldHP-1);
  }
  console.log('All weapons passed 800-unit boundary, map-wide reach, one-way fire and flag tests');
  const stress=[];
  for(let s=0;s<2;s++)for(let x=0;x<40;x++)for(let y=0;y<25;y++){
    stress.push({x:s?1500-x*9:300+x*9,y:480+y*9,side:s,weapon:(x+y)%3})
  }
  console.time('2000 soldiers, 80 ticks');let h=newBattle(ford,stress,defaults,244);
  for(let i=0;i<80;i++)step(h);
  console.timeEnd('2000 soldiers, 80 ticks');
  console.log('Surviving troops',h.units.length);
}
run(assert);
