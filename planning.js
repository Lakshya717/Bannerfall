let inspector=null;
// A hold order belongs to the soldier, so a brush can preserve any shape.
function drawHoldZones(c,troops){
  const editing=stroke&&tool==='hold';
  c.save();c.fillStyle='#ffe8a34d';c.beginPath();
  for(const u of troops){
    const marked=editing&&stroke.group.has(u);
    if(!(marked?!stroke.release:u.hold))continue;
    const r=Math.max(6,3.4/z);
    c.moveTo(u.x+r,u.y);c.arc(u.x,u.y,r,0,TAU)
  }
  c.fill();c.restore()
}
function drawHoldMarks(c,troops){
  const editing=stroke&&tool==='hold';
  c.save();c.lineCap='round';c.beginPath();
  const r=Math.max(2.45/z,2.9);
  for(const u of troops){
    if(!(editing&&stroke.group.has(u)?!stroke.release:u.hold))continue;
    c.moveTo(u.x-r,u.y-r);c.lineTo(u.x+r,u.y+r);
    c.moveTo(u.x+r,u.y-r);c.lineTo(u.x-r,u.y+r)
  }
  c.lineWidth=Math.max(2.6/z,2.35);c.strokeStyle='#1b130ccc';c.stroke();
  c.lineWidth=Math.max(1.35/z,1.1);c.strokeStyle='#fff0b3';c.stroke();c.restore()
}
function defaultProbe(){
  const matching=army.filter(u=>u.side===side&&u.weapon===arm);
  return matching[Math.floor(matching.length/2)]||army.find(u=>u.side===side)||{x:side?1200:600,y:600}
}
function openRanges(){
  if(game||stroke||inspector)return;
  menu.hidden=true;hover=null;
  inspector={draft:weapons.map(w=>({...w})),slot:arm,at:defaultProbe(),camera:{camX,camY,z,cw,ch,layer}};
  $('#ranges').hidden=false;document.body.classList.toggle('inspecting',true);
  $('#settings').setAttribute('aria-expanded','true');
  canvas.style.cursor='crosshair';
  $('#fit').title='Show whole map';$('#fit').setAttribute('aria-label','Show whole map');
  showWeapon(arm)
}
function closeRanges(apply){
  if(!inspector)return;
  const {camera,draft,slot}=inspector;
  if(apply){weapons=draft;selectWeapon(slot)}
  inspector=null;$('#ranges').hidden=true;document.body.classList.toggle('inspecting',false);
  if(layer!==camera.layer)view(camera.layer);
  $('#fit').title='Center map';$('#fit').setAttribute('aria-label','Center map');
  $('#settings').setAttribute('aria-expanded','false');
  if(camera.cw===cw&&camera.ch===ch){camX=camera.camX;camY=camera.camY;z=camera.z;limit()}
  else center();
  canvas.style.cursor=tool==='pan'?'grab':'crosshair';
  hint(apply?'Weapon settings applied':null);dirty=true
}
function showWeapon(i){
  inspector.slot=i;
  const w=inspector.draft[i];
  for(const b of all('[data-arm]')){
    const on=+b.dataset.arm===i;
    b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)
  }
  $('#rangeSlide').max=String(sliderExtent(w.range));
  for(const prop of ['range','delay']){
    $('#'+prop+'Num').value=w[prop];$('#'+prop+'Slide').value=w[prop]
  }
  for(const prop of ['elevation','vegetation'])syncFactor(prop,w[prop]);
  $('#copyTerrain').textContent='Copy to all weapons';
  updateRange();focusRange()
}
function syncFactor(prop,v){
  const slider=$('#'+prop+'Slide');
  const bound=Math.max(100,Math.abs(v));
  slider.min=String(-bound);slider.max=String(bound);slider.value=String(v);
  $('#'+prop+'Num').value=String(v)
}
// This is only the span of the drag control. Direct entry is independent of it.
function sliderExtent(value){
  if(value<500)return 500;
  return Math.min(Number.MAX_VALUE,500*2**(1+Math.floor(Math.log2(value/500))));
}
function updateRange(){
  const {at,slot,draft}=inspector;
  const weapon=draft[slot],base=weapon.range,k=idx(at.x,at.y);
  const elevation=highGround(map,k,weapon),vegetation=treeCover(map,k,weapon);
  inspector.radius=attackRadius(map,k,base,weapon);
  const change=Math.max(-100,(elevation+vegetation)*100);
  const farthest=Math.hypot(Math.max(at.x,W-at.x),Math.max(at.y,H-at.y));
  inspector.whole=inspector.radius>=farthest;
  $('#effective').textContent='Reach '+inspector.radius.toFixed(1)+' units'+(inspector.whole?' (whole map)':'');
  $('#terrainEffect').textContent='Net '+(change>=0?'+':'')+change.toFixed(1)+'%';
  function delta(id,amount){
    const el=$(id),sign=amount>0?'+':'';
    el.dataset.effect=amount>0?'positive':amount<0?'negative':'zero';
    el.textContent=sign+(base*amount).toFixed(1)+'  ('+sign+(amount*100).toFixed(1)+'%)'
  }
  delta('#elevationGain',elevation);
  delta('#coverLoss',vegetation);
  dirty=true
}
function availableArea(){
  const panel=$('#ranges');
  const bottom=typeof matchMedia==='function'?
    matchMedia('(max-width:740px) and (orientation:portrait), (max-width:540px)').matches&&!matchMedia('(max-height:490px) and (orientation:landscape)').matches:
    cw<=740&&cw<=ch+61;
  return bottom?{w:cw,h:Math.max(70,ch-(panel.offsetHeight||274)-12)}:
    {w:Math.max(100,cw-(panel.offsetWidth||338)-26),h:ch}
}
function mapFit(){
  const {w,h}=availableArea();
  return .92*Math.min(w/(portrait?H:W),h/(portrait?W:H));
}
function focusRange(){
  if(!inspector)return;
  const {w,h}=availableArea(),{at,radius}=inspector;
  // Keep the normal close view for melee. For larger radii show the intersection
  // with the battlefield, without shrinking the map to a speck for extreme values.
  const zoomForRing=Math.min(w,h)*.40/Math.max(80,radius);
  z=clamp(Math.min(3.8,zoomForRing),mapFit(),low*6);
  const halfW=(portrait?h:w)*.46/z,halfH=(portrait?w:h)*.46/z;
  function position(v,half,size){
    if(radius<=half)return v;
    return half*2>=size?size/2:clamp(v,half,size-half);
  }
  camX=position(at.x,halfW,W);camY=position(at.y,halfH,H);
  const cx=camX,cy=camY;
  const t=world(w/2,h/2);
  camX+=cx-t.x;camY+=cy-t.y;limit()
}
function overviewRange(){
  if(!inspector)return;
  const {w,h}=availableArea();z=mapFit();camX=W/2;camY=H/2;
  const t=world(w/2,h/2);camX+=W/2-t.x;camY+=H/2-t.y;limit()
}
function nearestTroop(p){
  let closest=Math.max(5,12/z)**2,at=null;
  for(const u of army){
    const d=pairDistance(u,p);
    if(d<closest){at=u;closest=d}
  }
  return at
}
function probe(p,dragging=false){
  if(!inspector||p.x<0||p.x>=W||p.y<0||p.y>=H)return;
  // Never move a deployed unit. During a drag sample the exact cell under the marker.
  const at=dragging?p:nearestTroop(p)||p;
  if(map.water[idx(at.x,at.y)]===1){
    $('#terrainEffect').textContent='Water · last land';return
  }
  inspector.at={x:at.x,y:at.y,side:at.side??inspector.drag?.side??side};
  updateRange()
}
function grabProbe(p,id){
  const [x,y]=point(inspector.at);
  let at=inspector.at;
  if(Math.hypot(p.x-x,p.y-y)>24)at=nearestTroop(world(p.x,p.y));
  if(!at)return false;
  const [ax,ay]=point(at);
  inspector.drag={id,dx:ax-p.x,dy:ay-p.y,side:at.side??side};
  inspector.at={x:at.x,y:at.y,side:at.side??side};
  canvas.style.cursor='grabbing';updateRange();return true
}
function dragProbe(p){
  const {dx,dy}=inspector.drag,{w,h}=availableArea();
  const pos=world(clamp(p.x+dx,0,w),clamp(p.y+dy,0,h));
  probe({x:clamp(pos.x,0,W-.001),y:clamp(pos.y,0,H-.001)},true)
}
function releaseProbe(){
  if(!inspector?.drag)return;
  inspector.drag=null;canvas.style.cursor='crosshair';updateRange()
}
function drawRange(c){
  const {at,radius,slot,draft}=inspector,[x,y]=point(at),r=radius*z;
  const base=draft[slot].range;
  c.save();c.lineCap='round';
  const [x0,y0]=point({x:0,y:0}),[x1,y1]=point({x:W,y:H});
  c.beginPath();c.rect(Math.min(x0,x1),Math.min(y0,y1),Math.abs(x1-x0),Math.abs(y1-y0));c.clip();
  c.fillStyle='#ffe59b34';
  if(inspector.whole){
    c.fill();c.strokeStyle='#ffdd7d';c.lineWidth=4;c.stroke();
  }else{
    c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
    c.strokeStyle='#322411da';c.lineWidth=4;c.stroke();
    c.strokeStyle='#ffdd7d';c.lineWidth=2.1;c.stroke();
    c.beginPath();c.moveTo(x,y);c.lineTo(x+r,y);
    c.setLineDash([4,3]);c.lineWidth=2;c.strokeStyle='#34220b';c.stroke();
    c.lineWidth=1;c.strokeStyle='#fff4c3';c.stroke();c.setLineDash([]);
    for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
      const dx=Math.cos(a),dy=Math.sin(a);
      curve(c,[[x+dx*(r-3),y+dy*(r-3)],[x+dx*(r+3),y+dy*(r+3)]],'#fffbe0',2)
    }
  }
  if(base<=Math.hypot(W,H)&&Math.abs(base-radius)>.001){
    c.setLineDash([5,5]);c.beginPath();c.arc(x,y,base*z,0,TAU);
    c.lineWidth=3;c.strokeStyle='#152026a6';c.stroke();
    c.lineWidth=1.5;c.strokeStyle='#ffffff';c.stroke();c.setLineDash([])
  }
  c.restore();
  c.save();
  const size=inspector.drag?10:9;
  oval(c,x,y,size+2,size+2,'#261c13');oval(c,x,y,size,size,'#ffdb78');
  oval(c,x,y,size-2,size-2,'#332614');oval(c,x,y,size-3,size-3,troopColors[at.side??side][slot]);
  oval(c,x-1.5,y-2,2.6,1.9,'#ffffff85');
  // Offset the live value so a finger does not cover it on touch screens.
  const {w,h}=availableArea();
  if(x>=0&&x<=w&&y>=0&&y<=h){
    const label=radius.toFixed(1)+' units';
    c.font='600 14px "Segoe UI", sans-serif';c.textAlign='center';c.textBaseline='middle';
    const width=Math.max(88,(c.measureText(label)?.width||80)+20);
    const cx=clamp(x,width/2+5,w-width/2-5);
    const gap=inspector.drag?63:43,cy=y>gap+17?y-gap:y+gap;
    c.fillStyle='#141c20ed';c.beginPath();
    if(c.roundRect)c.roundRect(cx-width/2,cy-14,width,28,8);
    else c.rect(cx-width/2,cy-14,width,28);
    c.fill();c.strokeStyle='#e9c777';c.lineWidth=1;c.stroke();
    c.fillStyle='#ffdf92';c.fillText(label,cx,cy)
  }
  c.restore()
}
for(const tab of all('[data-arm]'))tab.onclick=()=>showWeapon(+tab.dataset.arm);
for(const prop of ['range','delay']){
  const slider=$('#'+prop+'Slide'),num=$('#'+prop+'Num');
  function adjust(source){
    if(!inspector||source.value==='')return;
    const n=Math.round(Number(source.value));
    const v=prop==='range'?Math.max(1,n):clamp(n,Number(slider.min),Number(slider.max));
    if(!Number.isFinite(v))return;
    inspector.draft[inspector.slot][prop]=v;
    if(prop==='range'&&source===num)slider.max=String(sliderExtent(v));
    if(source===slider)num.value=v;else slider.value=v;
    updateRange();
    if(prop==='range'){
      const {w,h}=availableArea(),fraction=inspector.radius*z/Math.min(w,h);
      if(fraction>.46||fraction<.15||inspector.whole)focusRange()
    }
  }
  slider.oninput=()=>adjust(slider);num.oninput=()=>adjust(num);
  slider.onchange=()=>{
    if(inspector&&prop==='range'&&Number(slider.value)>=Number(slider.max)){
      slider.max=String(sliderExtent(Number(slider.value)))
    }
  };
  num.onchange=()=>{if(inspector)num.value=inspector.draft[inspector.slot][prop]};
}
for(const prop of ['elevation','vegetation']){
  const slider=$('#'+prop+'Slide'),num=$('#'+prop+'Num');
  function adjustFactor(source){
    if(!inspector||source.value==='')return;
    const value=Number(source.value);
    if(!Number.isFinite(value))return;
    inspector.draft[inspector.slot][prop]=value;
    if(source===num){
      const bound=Math.max(100,Math.abs(value));
      slider.min=String(-bound);slider.max=String(bound);slider.value=String(value)
    }else num.value=String(value);
    $('#copyTerrain').textContent='Copy to all weapons';
    updateRange()
  }
  slider.oninput=()=>adjustFactor(slider);
  num.oninput=()=>adjustFactor(num);
  num.onchange=num.onblur=()=>{if(inspector)syncFactor(prop,inspector.draft[inspector.slot][prop])};
}
$('#copyTerrain').onclick=()=>{
  const {draft,slot}=inspector;
  const {elevation,vegetation}=draft[slot];
  for(const w of draft)Object.assign(w,{elevation,vegetation});
  $('#copyTerrain').textContent='Copied to all';
};
$('#applyWeapons').onclick=()=>closeRanges(true);
$('#dismissRanges').onclick=()=>closeRanges(false);
$('#focusRange').onclick=focusRange;
$('#restoreWeapons').onclick=()=>{inspector.draft=defaults.map(w=>({...w}));showWeapon(inspector.slot)};
