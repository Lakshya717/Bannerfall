const W=1800,H=1200,CELL=6,NX=W/CELL,NY=H/CELL,TAU=2*Math.PI;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(v,b));
const mix=(a,b,t)=>a+(b-a)*t;
function rng(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
}
function noise(seed){
  const random=rng(seed),table=Float32Array.from({length:65536},random);
  return (x,y)=>{
    let i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
    u=u*u*(3-2*u);v=v*v*(3-2*v);
    const k=(i+j*256)&65535;
    return mix(mix(table[k],table[(k+1)&65535],u),mix(table[(k+256)&65535],table[(k+257)&65535],u),v);
  }
}
const maps=[
  {name:'Willow Ford',seed:4281,type:0},
  {name:'Pinewatch',seed:1705,type:1},
  {name:'High Pass',seed:7308,type:2}
];
const idx=(x,y)=>clamp(Math.floor(y/CELL),0,NY-1)*NX+clamp(Math.floor(x/CELL),0,NX-1);
const xy=k=>[(k%NX+.5)*CELL,((k/NX|0)+.5)*CELL];
function terrain({seed,type,name}){
  const n=noise(seed),random=rng(seed+112);
  const shift=type===0?0:random()*5;
  const river=y=>900+(type===1?48:80)*Math.sin((y-600)/119+shift)+22*Math.sin((y-600)/47+shift)+15*(n(76,y/48)-.5);
  const width=y=>type===2?0:(type===1?20:30)+14*(n(y/108,93)-.5)+4*(n(y/15,24)-.5);
  const bridges=type===2?[]:type===1?[597]:[354,614,861];
  const flags=[{x:418,y:600},{x:1382,y:600}];
  const roads=[];
  for(const level of bridges.length?bridges:[470,745]){
    const mid=type===2?900:river(level);
    for(const s of [-1,1]){
      const path=[];
      for(let j=0;j<=64;j++){
        let t=j/64,x=mix(mid,900+s*482,t);
        let y=mix(level,600,t*t*(3-2*t))+Math.sin(t*Math.PI)**2*(28*Math.sin(7*t+level+s)+33*(n(x/110,level)-.5));
        path.push([x,y]);
      }
      roads.push(path)
    }
  }
  const size=NX*NY,heights=new Float32Array(size),woods=new Float32Array(size),cost=new Float32Array(size),road=new Uint8Array(size),water=new Uint8Array(size);
  for(const path of roads)for(let j=1;j<path.length;j++){
    const [x,y]=path[j],[a,b]=path[j-1];
    for(let t=0;t<=1;t+=.25)road[idx(mix(x,a,t),mix(y,b,t))]=1
  }
  for(let k=0;k<size;k++){
    const [x,y]=xy(k),d=Math.abs(x-river(y)),r=width(y);
    const bank=type===2?1:clamp((d-r)/120);
    const spawn=Math.hypot((Math.abs(x-900)-330)/225,(y-600)/235);
    const clear=clamp((spawn-.68)*1.8);
    let h=.48*n(x/328,y/318)+.31*n(x/147,y/142)+.15*n(x/65,y/66)+.06*n(x/24,y/26);
    if(type===2)h+=.32*Math.exp(-(((x-920)/210)**2))*(1-.95*Math.max(0,1-Math.min(Math.abs(y-470),Math.abs(y-745))/112));
    heights[k]=clamp((h-.13)*1.24)*(.24+.76*bank)*(.72+.28*clear);
    let v=.55*n(x/173+81,y/163)+.27*n(x/84,y/73+156)+.13*n(x/32+12,y/34)+.05*n(x/12,y/12);
    woods[k]=clamp((v-(type===1?.315:.42))*4.9)*clear*clamp(bank*5+.2)*clamp((.83-heights[k])*6);
    if(r&&d<r+1){
      water[k]=bridges.some(b=>Math.abs(y-b)<14)?2:1;
      woods[k]=0
    }
    if(road[k])woods[k]=0;
    cost[k]=water[k]===1?Infinity:water[k]===2?1:road[k]?.88:1+woods[k]*.76+heights[k]**3*1.65;
  }
  return {seed,type,name,river,width,bridges,roads,heights,woods,cost,road,water,flags};
}
// Reverse least-cost distances. Diagonals must have two passable side cells.
function field(m,target){
  const dist=new Float32Array(NX*NY).fill(Infinity),heap=[];
  function put(k,d){
    let i=heap.length;
    while(i&&heap[(i-1)>>1][1]>d){heap[i]=heap[(i-1)>>1];i=(i-1)>>1}
    heap[i]=[k,d];
  }
  function take(){
    const first=heap[0],last=heap.pop();
    if(heap.length){
      let i=0;
      while(i*2+1<heap.length){
        let child=i*2+1;
        if(child+1<heap.length&&heap[child+1][1]<heap[child][1])child++;
        if(heap[child][1]>=last[1])break;
        heap[i]=heap[child];i=child;
      }
      heap[i]=last;
    }
    return first;
  }
  let origin=idx(target.x,target.y);dist[origin]=0;put(origin,0);
  while(heap.length){
    const [k,d]=take();if(d>dist[k])continue;
    const ix=k%NX;
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
      if((!a&&!b)||ix+a<0||ix+a>=NX)continue;
      let j=k+a+b*NX;
      if(j<0||j>=dist.length||!isFinite(m.cost[j])||(a&&b&&(!isFinite(m.cost[k+a])||!isFinite(m.cost[k+b*NX]))))continue;
      let nd=d+(a&&b?1.4142:1)*((m.cost[k]+m.cost[j])*.5+Math.max(0,m.heights[k]-m.heights[j])*4);
      if(nd<dist[j]){dist[j]=nd;put(j,dist[j])}
    }
  }
  return dist;
}
