const terrainDefaults={elevation:22,vegetation:-30};
const defaults=[{name:'Sword',range:11,delay:1},{name:'Spear',range:18,delay:2},{name:'Bow',range:46,delay:3}].map(w=>({...w,...terrainDefaults}));
const LIMIT=4000;
const rules={
  advantage:4,flagFraction:.20,notice:80,attraction:.08,falloff:1.65,
  reconsider:5,routeWeight:.92,alignment:.85,crowdedAt:9
};
// Settings preview and combat use the same modifiers at a unit's world position.
const highGround=(m,k,w)=>(w.elevation??terrainDefaults.elevation)/100*m.heights[k];
const treeCover=(m,k,w)=>(w.vegetation??terrainDefaults.vegetation)/100*m.woods[k];
function attackRadius(m,k,base,w=terrainDefaults){
  return Math.min(Number.MAX_VALUE,base*Math.max(0,1+highGround(m,k,w)+treeCover(m,k,w)));
}
const durability=n=>Math.max(1,Math.ceil(n*rules.flagFraction));
function enemyChance(enemyDistance,flagDistance){
  return 1/(1+(enemyDistance/Math.max(1,flagDistance*rules.attraction))**rules.falloff)
}
const pairDistance=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;
const winChance=(a,b)=>1/(1+rules.advantage**(b-a));
function formation(m,side,weapon,count,x,y,existing){
  const res=[],cols=Math.ceil(Math.sqrt(count*.78)),rows=Math.ceil(count/cols);
  for(let j=0;j<count;j++){
    const px=x+((j%cols)-(cols-1)/2)*10,py=y+((j/cols|0)-(rows-1)/2)*10;
    const unit={x:px,y:py,side,weapon};
    if(px<8||py<8||px>W-8||py>H-8||(side?px<1050:px>750)||m.water[idx(px,py)]||m.flags.some(f=>pairDistance(f,unit)<25**2)||existing.some(u=>pairDistance(u,unit)<7**2))continue;
    res.push(unit);
  }
  return res;
}
function starting(m){
  let troops=[];
  for(let side=0;side<2;side++){
    const pos=x=>side?W-x:x;
    for(const sign of [-1,1]){
      troops.push(...formation(m,side,2,20,pos(517),600+sign*69,troops));
      troops.push(...formation(m,side,0,24,pos(602),600+sign*74,troops));
      troops.push(...formation(m,side,1,16,pos(686),600+sign*50,troops));
    }
  }
  return troops;
}
function newBattle(m,troops,weapons,seed){
  m.paths??=m.flags.map(f=>field(m,f));
  const capacity=[0,1].map(s=>durability(troops.filter(u=>u.side===s).length));
  return {m,tick:0,seed,random:rng(seed),weapons,capacity,units:troops.map((u,i)=>({...u,id:i,px:u.x,py:u.y,ready:0,vx:0,vy:0,next:0,age:0})),hp:capacity.slice(),winner:null,fx:[]};
}
function step(g){
  if(g.winner!==null)return;
  g.tick++;g.fx=[];
  const {units,m,random,weapons,tick}=g;
  const bin=84,cols=Math.ceil(W/bin),rows=Math.ceil(H/bin),stride=cols+2,bins=[];
  for(const u of units){
    u.px=u.x;u.py=u.y;u.used=false;u.near=[];u.sx=u.sy=u.ax=u.ay=u.density=0;u.local=null;u.closest=rules.notice**2;
    u.k=idx(u.x,u.y);u.cell=(1+Math.floor(u.y/bin))*stride+1+Math.floor(u.x/bin);
    const weapon=weapons[u.weapon];
    u.reach=attackRadius(m,u.k,weapon.range,weapon);
    u.reach2=u.reach**2;
    (bins[u.cell]??=[]).push(u);
  }
  // Use the positions at the start of the tick, including during the movement phase.
  const canHit=(u,v)=>u.reach>0&&(u.px-v.px)**2+(u.py-v.py)**2<=u.reach2;
  // Short weapons use the local neighbor list. Larger circles are queried on demand
  // so a map-wide weapon does not store a copy of the opposing army for every unit.
  function enemies(u,firstOnly=false){
    if(u.reach<=bin)return firstOnly?u.near.some(v=>!v.dead):u.near;
    const x0=Math.max(0,Math.floor((u.px-u.reach)/bin));
    const x1=Math.min(cols-1,Math.floor((u.px+u.reach)/bin));
    const y0=Math.max(0,Math.floor((u.py-u.reach)/bin));
    const y1=Math.min(rows-1,Math.floor((u.py+u.reach)/bin));
    const found=[];
    for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){
      const group=bins[(y+1)*stride+x+1];
      if(!group)continue;
      for(const v of group){
        if(v.side===u.side||v.dead||!canHit(u,v))continue;
        if(firstOnly)return true;
        found.push(v);
      }
    }
    return firstOnly?false:found;
  }
  const active=[];
  for(const u of units){
    for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){
      const arr=bins[u.cell+a+b*stride];if(!arr)continue;
      for(const v of arr){
        if(u===v)continue;
        const d=pairDistance(u,v);
        if(u.side!==v.side){
          if(u.reach>0&&u.reach<=bin&&d<=u.reach2)u.near.push(v);
          if(d<u.closest){u.closest=d;u.local=v}
        }else if(d<22*22){
          const influence=1-d/484;
          u.ax+=v.vx*influence;u.ay+=v.vy*influence;u.density+=influence;
          if(d>=100)continue;
          const r=Math.sqrt(d)||.01,f=(10-r)/r;
          u.sx+=(u.x-v.x)*f;u.sy+=(u.y-v.y)*f;
        }
      }
    }
    if(u.ready<=tick&&enemies(u,true))active.push(u);
  }
  // Randomize local initiative, then exhaust each participant at most once.
  for(let i=active.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [active[i],active[j]]=[active[j],active[i]];
  }
  function spend(u){u.used=true;u.ready=tick+weapons[u.weapon].delay}
  const pick=arr=>arr[Math.floor(random()*arr.length)];
  function strike(u,v,hit){
    if(hit)v.dead=true;
    g.fx.push({x:u.x,y:u.y,tx:v.x,ty:v.y,hit,bow:u.weapon===2,side:u.side})
  }
  for(const u of active){
    if(u.dead||u.used)continue;
    const targets=enemies(u).filter(v=>!v.dead&&!v.used);
    if(!targets.length)continue;
    const v=pick(targets);
    if(v.ready>tick||!canHit(v,u)){
      spend(u);strike(u,v,random()<.5);continue;
    }
    // Reciprocal engagement. Count only ready allies with mutual reach of a focal opponent.
    const supporters=t=>enemies(t).filter(q=>!q.dead&&!q.used&&q.ready<=tick&&canHit(q,t));
    const A=supporters(v),B=supporters(u);
    for(const q of A)spend(q);
    for(const q of B)spend(q);
    if(random()<winChance(A.length,B.length))strike(pick(A),v,true);
    else strike(pick(B),u,true);
  }
  const damage=[0,0];
  for(const u of units){
    if(u.dead)continue;
    // Hold affects locomotion only. The ordinary exchange above already ran.
    if(u.hold){u.vx=u.vy=0;continue}
    const enemy=1-u.side,goal=m.flags[enemy],d2=pairDistance(u,goal);
    if(d2<=Math.max(15,u.reach)**2){
      if(u.ready<=tick&&!u.used){damage[enemy]++;spend(u);strike(u,goal,false)}
      continue;
    }
    if(u.used&&enemies(u,true)){u.vx=u.vy=0;continue}
    const dist=m.paths[enemy],k=u.k;
    let best=k;
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
      let j=k+a+b*NX;
      if(k%NX+a<0||k%NX+a>=NX||dist[j]>=dist[best]||!isFinite(dist[j]))continue;
      if(a&&b&&(!isFinite(m.cost[k+a])||!isFinite(m.cost[k+b*NX])))continue;
      best=j
    }
    // Waypoints attract the group until reached. Skip an obstructed route point
    // after a grace period. A river detour always uses the nearest viable bridge.
    const [fx,fy]=xy(best),way=u.route;
    while(way&&u.next<way.length&&(pairDistance(u,way[u.next])<26**2||u.age>165)){u.next++;u.age=0}
    let target=way?.[u.next];
    if(target)u.age++;
    if(!u.focus||u.focus.dead||tick>=u.decide||pairDistance(u,u.focus)>rules.notice**2){
      if(tick>= (u.decide||0)||u.focus){
        const p=enemyChance(Math.sqrt(u.closest),Math.sqrt(d2))*(target?1-rules.routeWeight:1);
        u.focus=u.local&&!u.local.dead&&random()<p?u.local:null;
        u.decide=tick+rules.reconsider;
      }
    }
    let aim=u.focus?{x:u.focus.px,y:u.focus.py}:target;
    if(aim&&m.bridges.length){
      const bank=o=>Math.sign(o.x-m.river(o.y));
      if(bank(u)!==bank(aim)&&!m.water[k]){
        const b=m.bridges.reduce((a,b)=>Math.abs(b-aim.y)<Math.abs(a-aim.y)?b:a);
        if(Math.abs(b-u.y)>8)aim={x:m.river(b)+bank(u)*(m.width(b)+21),y:b};
        else aim={x:m.river(b)-bank(u)*48,y:b};
      }
    }
    let dx=fx-u.x,dy=fy-u.y,r=Math.hypot(dx,dy)||1;
    const baseX=dx/r,baseY=dy/r;
    let speed=Math.min(r,7.4/m.cost[k]);
    if(aim){
      dx=aim.x-u.x;dy=aim.y-u.y;r=Math.hypot(dx,dy)||1;
      speed=Math.min(r,7.4/m.cost[k]);
      const w=u.focus?.96:rules.routeWeight;
      dx=w*dx/r+(1-w)*baseX;dy=w*dy/r+(1-w)*baseY;
    }else {dx=baseX;dy=baseY}
    const crowd=clamp(u.density/rules.crowdedAt),len=Math.hypot(u.ax,u.ay);
    let follow=rules.alignment*crowd;
    if(len>.01){
      const ax=u.ax/len,ay=u.ay/len;
      const agreement=clamp(dx*ax+dy*ay);
      speed*=1-.68*crowd*(1-agreement);
      dx=mix(dx,ax,follow);dy=mix(dy,ay,follow)
    }else speed*=1-.62*crowd;
    const push=Math.min(.6,2.6/Math.max(.01,Math.hypot(u.sx,u.sy)));
    let vx=dx*speed+u.sx*push,vy=dy*speed+u.sy*push;
    const safe=(a,b)=>isFinite(m.cost[idx(u.x+a,u.y+b)])&&isFinite(m.cost[idx(u.x+a*.5,u.y+b*.5)]);
    // Break gridlock without allowing a jump over water.
    if(!safe(vx,vy)||(!aim&&(tick+u.id)%7===0)||(!aim&&dist[idx(u.x+vx,u.y+vy)]>dist[k]+1)){
      vx=baseX*Math.min(5,Math.hypot(fx-u.x,fy-u.y));vy=baseY*Math.min(5,Math.hypot(fx-u.x,fy-u.y));
    }
    const slope=1+Math.max(0,m.heights[idx(u.x+vx,u.y+vy)]-m.heights[k])*5;
    vx/=slope;vy/=slope;
    if(!safe(vx,vy)){vx=vy=0}
    u.vx=vx;u.vy=vy;u.x=clamp(u.x+vx,3,W-3);u.y=clamp(u.y+vy,3,H-3);
  }
  g.units=units.filter(u=>!u.dead);
  g.hp=g.hp.map((v,i)=>Math.max(0,v-damage[i]));
  if(!g.hp[0]&&!g.hp[1]||!g.units.length||tick>=3600)g.winner=2;
  else if(!g.hp[0])g.winner=1;
  else if(!g.hp[1])g.winner=0;
  else if(g.units.every(u=>u.hold)&&!g.units.some(u=>enemies(u,true))){
    g.stalemate=true;g.winner=2;
  }
}
