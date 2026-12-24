const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
const colors=['#ed4f46','#398cf6'],names=['Crimson','Azure'];
// The rim identifies the army. The fill identifies its weapon, even at low zoom.
const troopColors=[
  ['#ff3532','#ffab16','#ff68bf'],
  ['#3081ff','#21ecf4','#ab80ff']
];
const troopTints=[
  ['#ff9387','#ffe290','#ffc4e9'],
  ['#90caff','#baffff','#e2ceff']
];
function swatch(s,w){
  return '<i class="unitDot" aria-hidden="true" style="background:'+troopColors[s][w]+'"></i>'
}
const icons={
  hold:'M4 4 20 20M4 20 20 4M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18',
  brush:'M9 13 19 3q3-1 2 2L12 16ZM9 13q-4-1-5 4l-2 4q10 0 10-5',
  route:'M4 18q-3-7 6-6t8-6M7 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0M15 3l6 6m0-6-6 6',
  erase:'M3 14 14 3l7 7-10 11H9zM8 9l7 7m-4 5h10',
  pan:'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3m14-6 3 3-3 3',
  sliders:'M4 7h7m4 0h5M4 17h3m4 0h9M15 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M11 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2q-2 1-2 3m0 3h.1',
  map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16',
  down:'M6 9l6 6 6-6',dice:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M7 7h.3m9.4 0h.3m-5 5h.3M7 17h.3m9.4 0h.3',
  layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  mountain:'M2 19 10 4l8 15zm11-10 3-4 7 14h-5M7 10l3 2 2-3',
  tree:'M12 2 6 10h3l-5 8h16l-5-8h3zM12 18v4',
  plus:'M5 12h14M12 5v14',minus:'M5 12h14',fit:'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5',
  undo:'M4 11 10 5M4 11l6 6M4 11h10q7 0 7 8',trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  reset:'M3 10a9 9 0 1 1 2 8M3 4v6h6',x:'M5 5l14 14M19 5 5 19',
  Sword:'M8 14 17 4l5-2-2 6-10 9M5 12l7 7m-4-3-5 5',
  Spear:'M3 21 16 8m-2 0 2-4 6-2-2 6-4 2z',
  Bow:'M3 4Q18 3 21 21L3 4ZM3 21 20 4m-5 0h5v5',
  play:'M6 4 20 12 6 20Z',pause:'M6 4h4v16H6zM15 4h4v16h-4z',
  check:'M4 13l5 5L20 6'
};
function icon(name){return '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="'+(name==='dice'?2.3:1.8)+'" fill="'+(['play','pause'].includes(name)?'currentColor':'none')+'"><path d="'+icons[name]+'"/></svg>'}
function shield(s){
  return '<svg class="shield" viewBox="0 0 30 35" aria-hidden="true"><path d="M15 2 28 6v10q0 10-13 17Q2 26 2 16V6Z" fill="'+colors[s]+'" stroke="'+(s?'#a2d4ff':'#ffafa0')+'" stroke-width="1.6"/><path d="M15 3v28q12-7 12-15V7Z" fill="#0002"/><path d="'+(s?'M15 8 21 21l-6-4-6 4Z':'M7 12l5 3 3-6 3 6 5-3-2 9H9Z')+'" fill="#fff4d7"/></svg>'
}
all('[data-icon]').forEach(b=>b.innerHTML=icon(b.dataset.icon));
$('#unitKey').innerHTML=defaults.map((w,i)=>'<span>'+swatch(0,i)+swatch(1,i)+w.name+'</span>').join('');
$('#score').innerHTML=names.map((name,s)=>'<div class="force" style="--team:'+colors[s]+'">'+shield(s)+'<div><div class="stats"><span>'+name+'</span><b></b></div><div class="hp"><div></div></div></div></div>').join('<span class="versus">vs</span>');
const canvas=$('#field'),ctx=canvas.getContext('2d');
let map,army=[],game=null,layer='Terrain',images={},side=0,arm=0,weapons=defaults.map(o=>({...o})),historyStack=[];
let cw,ch,dpr,portrait,z=1,low,camX=900,camY=600,dirty=true,hover=null;
const counts=units=>units.reduce((tot,u)=>{tot[u.side]++;return tot},[0,0]);
function score(){
  const totals=counts(game?game.units:army);
  all('.force').forEach((el,s)=>{
    const max=game?game.capacity[s]:durability(totals[s]),hp=game?game.hp[s]:max;
    el.querySelector('b').textContent=totals[s];el.querySelector('.hp div').style.width=100*hp/max+'%';
    el.title=names[s]+' · '+totals[s]+' soldiers · Flag '+hp+'/'+max;
    el.setAttribute('aria-label',el.title);
  });
  $('#undo').disabled=!historyStack.length;$('#clear').disabled=!army.length;
  $('#start').disabled=!totals[0]||!totals[1];
  dirty=true;
}
function limit(){
  if(inspector){
    const {w,h}=availableArea(),p=world(w/2,h/2);
    camX+=clamp(p.x,0,W)-p.x;camY+=clamp(p.y,0,H)-p.y;
    dirty=true;return
  }
  const a=(portrait?ch:cw)/z/2,b=(portrait?cw:ch)/z/2;
  const margin=portrait?180/z:0;
  camX=clamp(camX,a,W-a+margin);camY=clamp(camY,b,H-b);dirty=true
}
function center(){
  const reserve=portrait?(game?62:160):0;
  low=Math.max((portrait?ch-reserve:cw)/W,(portrait?cw:ch)/H);
  z=Math.max(low,(portrait?ch-reserve:cw)/1460);
  camX=900+(portrait?reserve/(2*z):0);camY=600+(!portrait&&ch>510?40/z:0);
  limit();
}
function resize(){
  cw=canvas.clientWidth;ch=canvas.clientHeight;dpr=Math.min(2,devicePixelRatio||1);
  canvas.width=cw*dpr;canvas.height=ch*dpr;
  portrait=cw<ch*.94;center()
}
function world(x,y){
  const a=(x-cw/2)/z,b=(y-ch/2)/z;
  return {x:camX+(portrait?b:a),y:camY+(portrait?-a:b)}
}
function zoom(f,x=cw/2,y=ch/2){
  const before=world(x,y);z=clamp(z*f,inspector?mapFit():low,low*6);const after=world(x,y);
  camX+=before.x-after.x;camY+=before.y-after.y;limit()
}
function point(u){
  let dx=(u.x-camX)*z,dy=(u.y-camY)*z;
  return [cw/2+(portrait?-dy:dx),ch/2+(portrait?dx:dy)]
}
function standard(f,s){
  const [x,y]=point(f),c=ctx;
  c.save();c.translate(x,y);c.scale((s?-1:1)*clamp(z,.7,1.65),clamp(z,.7,1.65));
  oval(c,2,2,26,10,'#1e200e55');oval(c,0,0,19,7,'#544128');oval(c,0,-3,19,7,'#b29b6d');
  oval(c,0,-4,14,5,'#756342');oval(c,0,-6,10,4,'#ddc18b');
  curve(c,[[0,-5],[0,-82]],'#3a281b',6);curve(c,[[-1,-5],[-1,-82]],'#efd197',2);
  oval(c,0,-83,5,5,'#553a20');oval(c,-1,-84,3.6,3.6,'#ffd980');
  c.beginPath();c.moveTo(2,-76);c.bezierCurveTo(20,-87,31,-65,58,-74);c.lineTo(48,-54);c.lineTo(58,-35);c.bezierCurveTo(34,-25,23,-49,2,-37);c.closePath();
  const grad=c.createLinearGradient(2,0,58,0);
  [colors[s],s?'#539ffc':'#f65b4d',s?'#1450ae':'#a32026',s?'#277ef2':'#de3737'].forEach((p,i)=>grad.addColorStop(i/3,p));
  c.fillStyle=grad;c.fill();c.lineWidth=2;c.strokeStyle='#442f23';c.stroke();
  curve(c,[[5,-73],[14,-75],[23,-74],[40,-69],[52,-70]],'#fff2bba0',1.3);
  polygon(c,s?[[24,-68],[34,-46],[24,-53],[14,-46]]:[[11,-61],[19,-56],[24,-65],[29,-55],[37,-59],[33,-48],[15,-50]],'#fff1ce');
  c.restore();
}
function paint(t=1){
  const c=ctx;c.setTransform(dpr,0,0,dpr,0,0);c.save();
  c.translate(cw/2,ch/2);if(portrait)c.rotate(Math.PI/2);
  c.scale(z,z);c.translate(-camX,-camY);
  c.fillStyle='#161c20';c.fillRect(camX-(cw+ch)/z,camY-(cw+ch)/z,2*(cw+ch)/z,2*(cw+ch)/z);
  if(portrait&&!inspector){c.save();c.translate(2*W,0);c.scale(-1,1);c.globalAlpha=.54;c.drawImage(images[layer],0,0);c.restore()}
  c.drawImage(images[layer],0,0);
  if(!game&&!inspector)drawTools(c);
  if(!inspector)drawHoldZones(c,game?game.units:army);
  const r=Math.max(3.85,2.2/z);
  for(const u of game?game.units:army){
    const x=game?mix(u.px,u.x,t):u.x,y=game?mix(u.py,u.y,t):u.y;
    oval(c,x+.65,y+1,r+.75,r+.75,'#271d1680');
    oval(c,x,y,r,r,u.side?'#072457':'#601620');
    oval(c,x,y,r*.83,r*.83,troopColors[u.side][u.weapon]);
    if(r*z>=3.2)oval(c,x-r*.18,y-r*.29,r*.34,r*.24,troopTints[u.side][u.weapon]);
  }
  if(!inspector)drawHoldMarks(c,game?game.units:army);
  if(game)for(const e of game.fx){
    c.globalAlpha=1-t*.85;
    if(e.bow)curve(c,[[e.x,e.y],[e.tx,e.ty]],'#fff8bd',1.5/z);
    if(e.hit){const x=e.tx,y=e.ty,a=5+t*4;curve(c,[[x-a,y-a],[x+a,y+a]],'#fff5b4',1.9/z);curve(c,[[x-a,y+a],[x+a,y-a]],'#fff5b4',1.9/z)}
  }
  c.restore();
  map.flags.forEach((f,s)=>{if(!game||game.hp[s]>0)standard(f,s)});
  if(inspector)drawRange(c);
  dirty=false;
}
