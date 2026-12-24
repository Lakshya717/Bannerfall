let tool='deploy',stroke=null;
function changeTool(next){
  tool=next;hover=null;dirty=true;
  for(const b of all('[data-tool]')){
    b.classList.toggle('on',b.dataset.tool===tool);
    b.setAttribute('aria-pressed',b.dataset.tool===tool)
  }
  canvas.style.cursor=tool==='pan'?'grab':'crosshair';hint()
}
all('[data-tool]').forEach(b=>b.onclick=()=>changeTool(b.dataset.tool));
const brushRadius=()=>tool==='hold'?Math.max(6,amount()*8):tool==='route'?Math.max(18,amount()*12):tool==='erase'?Math.max(7,amount()*5):amount()*5;
function drawTools(c){
  if(tool==='deploy'){
    c.fillStyle=side?'#1b6add0d':'#e341350d';
    c.fillRect(side?1050:0,0,750,H);
    c.setLineDash([10/z,7/z]);
    for(const [i,x] of [750,1050].entries())curve(c,[[x,0],[x,H]],i===side?'#fff5d99a':'#fff5d94d',1.4/z);
    c.setLineDash([])
  }
  function trace(path,s){
    if(path.length<2)return;
    let points=path.map(o=>[o.x,o.y]),p=path.at(-1),v=path.at(-2);
    curve(c,points,'#372c1ca6',5/z);curve(c,points,colors[s],3/z);
    c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(p.y-v.y,p.x-v.x));c.scale(1/z,1/z);
    polygon(c,[[6,0],[-10,-7],[-7,0],[-10,7]],colors[s],'#fff2c2');c.restore();
  }
  const seen=new Set();
  for(const u of army)if(u.route&&!seen.has(u.route)){trace(u.route,u.side);seen.add(u.route)}
  if(stroke&&tool==='route'){
    trace(stroke.path,side);
    for(const u of stroke.group)oval(c,u.x,u.y,5.5,5.5,'#fff3a8')
  }
  if(hover&&tool!=='pan'){
    const r=brushRadius();c.beginPath();c.arc(hover.x,hover.y,r,0,TAU);
    const tint=tool==='deploy'?troopColors[side][arm]:colors[side];
    c.fillStyle=tool==='erase'?'#15151544':tint+'40';c.fill();
    c.strokeStyle=tool==='deploy'?tint:'#fff7cf';c.lineWidth=1.8/z;c.stroke()
  }
}
function beginBrush(p){
  const r=brushRadius();
  stroke={base:army,last:p,path:[p],group:new Set(),total:counts(army)[side],r};
  if(tool==='hold'){
    stamp(p)
  }else if(tool==='route'){
    for(const u of army)if(u.side===side&&pairDistance(p,u)<=r*r)stroke.group.add(u)
  }else{
    army=army.slice();
    if(tool==='deploy'){
      const bins=new Map();
      for(const u of army)bins.set(Math.floor(u.x/7)+300*Math.floor(u.y/7),u);
      stroke.bins=bins;
    }
    stamp(p);
  }
  hover=p;dirty=true
}
function stamp(p){
  const {r,bins}=stroke;
  if(tool==='hold'){
    // Decide whether to set or clear once per stroke, on the first contact.
    let closest=Infinity,first=null;
    for(const u of army){
      if(u.side!==side)continue;
      const d=pairDistance(p,u);
      if(d>r*r)continue;
      if(d<closest){first=u;closest=d}
      stroke.group.add(u)
    }
    if(first&&stroke.release===undefined)stroke.release=!!first.hold;
    return
  }
  if(tool==='erase'){
    army=army.filter(u=>u.side!==side||pairDistance(p,u)>r*r);return
  }
  const x0=Math.round(p.x/9)*9,y0=Math.round(p.y/9)*9;
  const rows=Math.floor(r/9);
  for(let a=-rows;a<=rows;a++)for(let b=-rows;b<=rows;b++){
    if((a*a+b*b)*81>=r*r||stroke.total>=LIMIT)continue;
    let x=rows?x0+a*9:p.x,y=rows?y0+b*9:p.y;
    if(x<7||x>W-7||y<7||y>H-7||(side?x<1050:x>750)||map.water[idx(x,y)])continue;
    const u={x,y,side,weapon:arm};
    if(map.flags.some(f=>pairDistance(f,u)<25**2))continue;
    const key=Math.floor(x/7)+300*Math.floor(y/7);
    let free=true;
    for(let i=-1;i<=1&&free;i++)for(let j=-1;j<=1;j++){
      const v=bins.get(key+i+j*300);
      if(v&&pairDistance(v,u)<49){free=false;break}
    }
    if(free){army.push(u);bins.set(key,u);stroke.total++}
  }
}
function continueBrush(p){
  hover=p;dirty=true;
  const prev=stroke.last,len=Math.sqrt(pairDistance(p,prev));
  if(tool==='route'){
    if(len<14)return;
    stroke.path.push({x:clamp(p.x,0,W-1),y:clamp(p.y,0,H-1)})
  }else{
    if(len<5)return;
    const n=Math.ceil(len/Math.max(7,stroke.r*.5));
    for(let i=1;i<=n;i++)stamp({x:mix(prev.x,p.x,i/n),y:mix(prev.y,p.y,i/n)});
    score()
  }
  stroke.last=p
}
function endBrush(cancel=false){
  if(!stroke)return;
  const {base,group,path,total,release}=stroke;
  stroke=null;hover=null;dirty=true;
  let next=army;army=base;
  if(cancel){score();return}
  if(tool==='hold'){
    const selected=[...group].filter(u=>!!u.hold===release);
    if(!selected.length){hint('Brush over friendly soldiers');return}
    next=army.map(u=>group.has(u)&&!!u.hold===release?
      {...u,hold:!release,route:null}:u);
    hint((release?'Released ':'Holding ')+selected.length+(selected.length===1?' soldier':' soldiers'))
  }else if(tool==='route'){
    if(!group.size){hint('Start on friendly troops');return}
    if(path.length<2){hint('Draw a route from the selected soldiers');return}
    next=army.map(u=>group.has(u)?{...u,hold:false,route:path}:u);
    hint('Route set for '+group.size+' troops')
  }else if(next.length===base.length){
    hint(total>=LIMIT?'4,000 troops reached':tool==='erase'?'Brush over your selected army':'Use open ground inside your home zone');return
  }else hint();
  saveArmy();army=next;score()
}
