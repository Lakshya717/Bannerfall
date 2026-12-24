let speed=1,paused=false,elapsed=0,then=performance.now(),noticeId,changed=false;
const menu=$('#menu'),modal=$('#modal'),content=$('#content');
function hint(message){
  clearTimeout(noticeId);
  $('#tip').classList.toggle('alert',!!message);
  $('#tip').innerHTML=message||(game?(game.winner!==null?'Battle finished':paused?'Paused':''):({deploy:'Paint troops in your home zone',hold:'Paint to hold. Start on a cross to release.',route:'Drag from a group to guide its march',erase:'Brush over your troops to remove them',pan:'Drag the map or pinch to zoom'})[tool]);
  if(message)noticeId=setTimeout(()=>hint(),2600)
}
function amount(){return clamp(Math.round(Number($('#amount').value)||1),1,15)}
function selectTeam(s){
  side=s;['#red','#blue'].forEach((key,i)=>{
    const b=$(key);b.innerHTML=shield(i);b.classList.toggle('on',s===i);b.setAttribute('aria-pressed',s===i)
  });selectWeapon(arm);dirty=true;
}
function selectWeapon(i){
  arm=i;const a=weapons[i];$('#weapon').innerHTML=swatch(side,i)+a.name+icon('down');
  dirty=true;
  $('#weapon').title='Range '+a.range+' · Every '+a.delay+' tick(s)';
}
function saveArmy(){
  if(historyStack.length>60)historyStack.shift();
  historyStack.push(army);changed=true
}
function show(title,body,actions=[]){
  menu.hidden=true;hover=null;dirty=true;
  if(game&&game.winner===null&&!paused)pause(true);
  $('h2').textContent=title;content.innerHTML=body;
  if(actions.length){
    const buttons=document.createElement('div');buttons.className='actions';
    for(const [label,fn,main] of actions){
      const b=document.createElement('button');b.textContent=label;
      if(main)b.className='go';
      b.onclick=()=>{modal.close();fn?.()};buttons.append(b);
    }
    content.append(buttons)
  }
  if(!modal.open)modal.showModal();
}
function popup(btn,options,above=false){
  if(!menu.hidden&&menu.anchor===btn){menu.hidden=true;return}
  menu.anchor=btn;menu.replaceChildren();menu.hidden=false;
  options.forEach(([html,fn,active])=>{
    const b=document.createElement('button');b.innerHTML=html;if(active)b.className='on';
    b.onclick=()=>{menu.hidden=true;fn()};menu.append(b)
  });
  const rect=btn.getBoundingClientRect(),top=canvas.getBoundingClientRect().top;
  menu.style.left=clamp(rect.left,7,cw-menu.offsetWidth-7)+'px';
  menu.style.top=clamp((above?rect.top-menu.offsetHeight-10:rect.bottom+10)-top,5,ch-menu.offsetHeight-5)+'px'
}
function view(name){
  layer=name;
  if(!images[name])images[name]=atlas(map,name);
  all('[data-layer]').forEach(b=>{b.classList.toggle('on',name===b.dataset.layer);b.setAttribute('aria-pressed',name===b.dataset.layer)});
  const key=$('#legend');key.hidden=name==='Terrain';
  key.innerHTML=name==='Elevation'?'Low <i style="background:linear-gradient(90deg,#3f6458,#b3b26e,#cca062,#9a6844,#fae7bc)"></i> High':'Sparse <i style="background:linear-gradient(90deg,#d3ca93,#7b9f5b,#16443a)"></i> Dense';
  dirty=true;
}
function loadMap(spec){
  function swap(){
    map=terrain(spec);images={};army=starting(map);historyStack=[];changed=false;
    $('#place').textContent=map.name;$('#land').title='Map seed '+map.seed;
    view('Terrain');reset();selectTeam(0);center();
  }
  if(changed||game)show('Change battlefield?','<p>This replaces the current deployment with two starting armies.</p>',[['Cancel'],['Change map',swap,true]]);
  else swap()
}
function randomMap(){
  const seed=Math.floor(Math.random()*999999)+1;
  loadMap({name:['Ash Vale','Greenbank','Stone Ridge','Westmere','Fox Hollow'][seed%5],seed,type:Math.floor(Math.random()*3)});
}
function setupPanel(live){
  $('#tools').hidden=live;$('#meter').hidden=!live;$('#plan').hidden=live;$('#running').hidden=!live;
  document.body.classList.toggle('watch',live);
  $('#settings').disabled=live;canvas.style.cursor=live||tool==='pan'?'grab':'crosshair';
  $('#land').disabled=$('#roll').disabled=live;
  hover=null;if(portrait)center();score();hint();
}
function reset(){game=null;paused=false;setupPanel(false);changeTool('deploy')}
function pause(value){
  paused=value;then=performance.now();dirty=true;
  const b=$('#pause');b.innerHTML=icon(value?'play':'pause');b.title=value?'Resume':'Pause';b.setAttribute('aria-label',b.title);hint();
}
function battle(seed=Math.floor(Math.random()*4294967296)){
  if(inspector||stroke||!counts(army).every(Boolean))return;
  game=newBattle(map,army,weapons,seed);elapsed=0;setupPanel(true);pause(false);clock()
}
let frames=0,lastFPS=0,fps=0;
function clock(){
  $('#meter').innerHTML='<b>'+game.hp[0]+'/'+game.capacity[0]+'</b> Flag hits left <b>'+game.hp[1]+'/'+game.capacity[1]+'</b> | '+(fps||'...')+' FPS';
  const secs=Math.floor(game.tick/6);
  $('#timer').textContent=String(secs/60|0).padStart(2,'0')+':'+String(secs%60).padStart(2,'0')
}
function finish(){
  const {winner,seed,hp,units,tick}=game;
  const left=counts(units),before=counts(army);
  const explanation=game.stalemate?'All survivors are holding out of range.':winner===2?(tick>=3600?'Time limit reached.':!units.length?'Both armies fell.':'Both flags fell.'):'The '+names[1-winner]+' flag fell after '+tick+' ticks.';
  pause(true);
  show(winner===2?'Draw':names[winner]+' wins', '<p>'+explanation+'</p><table><tr><th>Army</th><th>Survivors</th><th>Losses</th><th>Flag</th></tr>'+names.map((n,i)=>'<tr><td>'+n+'</td><td>'+left[i]+'</td><td>'+(before[i]-left[i])+'</td><td>'+hp[i]+'/'+game.capacity[i]+'</td></tr>').join('')+'</table>',[['Edit armies',reset],['Replay',()=>battle(seed)],['Run again',()=>battle(),true]]);
}
function animate(now){
  frames++;if(now-lastFPS>=700){fps=Math.round(frames*1000/(now-lastFPS));frames=0;lastFPS=now}
  const dt=clamp(now-then,0,200);then=now;
  if(game&&!paused&&game.winner===null){
    elapsed+=dt*speed*6/1000;
    if(elapsed>=1){
      while(elapsed>=1&&game.winner===null){step(game);elapsed--}
      score();clock();if(game.winner!==null)finish()
    }
    dirty=true;
  }
  if(dirty)paint(game&&game.winner===null?elapsed:1);
  requestAnimationFrame(animate)
}
$('#land').onclick=()=>popup($('#land'),[...maps.map(a=>[icon('map')+a.name+'<em>'+['3 bridges','1 bridge','Ridges'][a.type]+'</em>',()=>loadMap(a),a.seed===map.seed]),[icon('dice')+'Random map',randomMap]]);
$('#roll').onclick=randomMap;
all('[data-layer]').forEach(b=>b.onclick=()=>view(b.dataset.layer));
$('#weapon').onclick=()=>popup($('#weapon'),weapons.map((w,i)=>[swatch(side,i)+icon(w.name)+w.name+'<em>Range '+w.range+' &middot; '+w.delay+'t</em>',()=>selectWeapon(i),arm===i]),true);
$('#red').onclick=()=>selectTeam(0);$('#blue').onclick=()=>selectTeam(1);
$('#less').onclick=()=>$('#amount').value=Math.max(1,amount()-1);
$('#more').onclick=()=>$('#amount').value=Math.min(15,amount()+1);
$('#amount').onchange=()=>$('#amount').value=amount();
$('#undo').onclick=()=>{if(historyStack.length){army=historyStack.pop();score();hint()}};
$('#clear').onclick=()=>{
  const clear=s=>{saveArmy();army=army.filter(u=>s!==2&&u.side!==s);score();hint('Cleared · Undo to restore')};
  const actions=names.map((name,i)=>'<button class="choice">'+shield(i)+'Clear '+name+'</button>').join('');
  show('Clear troops',actions+'<button class="choice">'+icon('trash')+'Clear both armies</button><button class="choice">'+icon('reset')+'Restore starting formations</button>');
  all('.choice').forEach((b,i)=>b.onclick=()=>{modal.close();if(i===3){saveArmy();army=starting(map);score();hint()}else clear(i)})
};
$('#start').onclick=()=>battle();
$('#pause').onclick=()=>game.winner===null?pause(!paused):finish();
$('#stop').onclick=()=>{if(game.winner!==null)reset();else show('Return to setup?','<p>Your original troop placements will be restored.</p>',[['Continue battle',()=>pause(false)],['Return to setup',reset,true]])};
all('[data-speed]').forEach(b=>b.onclick=()=>{speed=+b.dataset.speed;all('[data-speed]').forEach(x=>x.classList.toggle('on',b===x))});
$('#close').onclick=()=>modal.close();
$('#settings').onclick=()=>inspector?closeRanges(false):openRanges();
$('#help').onclick=()=>{
  show('Field guide','<p><strong>Deploy both sides.</strong> Choose a shield and weapon. Tap or paint inside that army&#39;s home zone. Brush size 1 places a single dot. Erase affects only the selected side. Undo reverses one stroke. Up to 4,000 troops per army are available for performance testing.</p><p><strong>Hold position.</strong> Paint friendly troops with Hold to keep them in formation. Crosses mark stationary soldiers. Start another Hold stroke on a cross to release troops. A route also releases its group. Soldiers still attack within reach. If all survivors hold out of reach, the battle ends in a draw.</p><p><strong>Check range.</strong> Open the sliders in the header. Drag the gold-outlined soldier to test reach without moving your troops. Switch to Elevation to find hills. The dashed ring shows base range and the gold ring shows actual reach. The map overview shows the full battlefield. Focus returns to your marker. Apply updates both armies.</p><p><strong>Guide the march.</strong> In Route mode, start on friendly dots and draw towards a destination. Brush size controls the selection radius. Highlighted troops follow the line, then seek the flag. Obstacles, crowding and combat can divert them. Draw again to replace their route.</p><p><strong>Scout the map.</strong> Use Pan to drag or use two fingers in any mode. Scroll or pinch to zoom. During battle, drag anywhere. The map menu offers three starting landscapes. Dice roll a new map. Woods slow movement. Weapon settings let you change the effect of elevation and vegetation on range for each weapon. The defaults are +22% at full height and -30% at full density. Set either to 0 to disable it. Copy to all weapons copies only the terrain percentages. Press Apply to save for this session. Bridges are the only river crossings.</p><p><strong>Start battle.</strong> Unmarked soldiers seek the enemy flag. A ready soldier fights when an enemy enters range. Mutual duels are 50/50. Ready fighters in mutual reach support a local exchange. Two against one gives the pair an 80% chance to take one enemy down. An unanswered strike has a 50% hit chance. Each participant then waits for their weapon cooldown.</p><p><strong>Win.</strong> Each flag takes one hit per five starting defenders, rounded up. Crowd pressure slows soldiers moving against nearby allies. Outside combat, nearer enemies are more likely to draw pursuit. Both flags falling together, no survivors or 3,600 ticks result in a draw. Replay repeats the rolls. Run again uses fresh rolls.</p><p>Map seed '+map.seed+' · '+['Ford','Forest','Pass'][map.type]+'</p>',[['Save offline copy',offline],['Got it',null,true]])
};
$('#plus').onclick=()=>zoom(1.3);$('#minus').onclick=()=>zoom(1/1.3);$('#fit').onclick=()=>inspector?overviewRange():center();
const pointers=new Map();let moved=false,downAt;
function pos(e){const rect=canvas.getBoundingClientRect();return {x:e.clientX-rect.left,y:e.clientY-rect.top}}
function midpoint(){
  const [a,b]=[...pointers.values()];
  return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.sqrt(pairDistance(a,b))}:a
}
canvas.onpointerdown=e=>{
  if(e.button!==0)return;
  canvas.setPointerCapture(e.pointerId);const p=pos(e);
  if(!pointers.size){
    moved=!menu.hidden;downAt=p;
    if(!moved&&inspector)grabProbe(p,e.pointerId);
    else if(!moved&&!game&&tool!=='pan')beginBrush(world(p.x,p.y))
  }else{moved=true;releaseProbe();endBrush(true)}
  pointers.set(e.pointerId,p);dirty=true;
};
canvas.onpointermove=e=>{
  const p=pos(e);
  if(!pointers.has(e.pointerId)){
    if(inspector&&!pointers.size&&e.pointerType==='mouse'){
      const [x,y]=point(inspector.at);
      canvas.style.cursor=Math.hypot(p.x-x,p.y-y)<=24?'grab':'crosshair'
    }else if(!game&&!inspector&&e.pointerType==='mouse'){hover=world(p.x,p.y);dirty=true}
    return
  }
  if(inspector?.drag?.id===e.pointerId&&pointers.size===1){
    pointers.set(e.pointerId,p);moved=true;dragProbe(p);return
  }
  if(stroke&&pointers.size===1){
    pointers.set(e.pointerId,p);continueBrush(world(p.x,p.y));return
  }
  if(!moved&&pairDistance(p,downAt)<30)return;
  moved=true;const a=midpoint();pointers.set(e.pointerId,p);const b=midpoint();
  const w=world(a.x,a.y);if(a.d&&b.d)z=clamp(z*b.d/a.d,inspector?mapFit():low,low*6);
  const v=world(b.x,b.y);camX+=w.x-v.x;camY+=w.y-v.y;limit()
};
canvas.onpointerup=e=>{
  if(!pointers.has(e.pointerId))return;
  pointers.delete(e.pointerId);
  if(inspector?.drag?.id===e.pointerId){
    dragProbe(pos(e));releaseProbe();return
  }
  if(inspector&&!moved&&pairDistance(pos(e),downAt)<30){
    const p=pos(e);probe(world(p.x,p.y));return
  }
  if(stroke){const p=pos(e);continueBrush(world(p.x,p.y));endBrush()}
};
canvas.onlostpointercapture=canvas.onpointercancel=e=>{if(inspector?.drag?.id===e.pointerId)releaseProbe();if(pointers.has(e.pointerId))endBrush(true);pointers.delete(e.pointerId);moved=true};
canvas.onpointerleave=()=>{hover=null;dirty=true};
canvas.onwheel=e=>{e.preventDefault();const p=pos(e);hover=null;zoom(Math.exp(-clamp(e.deltaY,-150,150)*.002),p.x,p.y)};
document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target)&&!menu.anchor?.contains(e.target))menu.hidden=true});
window.addEventListener('keydown',e=>{if(inspector&&!modal.open){if(e.key==='Escape')closeRanges(false);return}if(e.key==='Escape')menu.hidden=true;if(modal.open||e.target.closest('input,button'))return;if(e.code==='Space'){e.preventDefault();if(!game)battle();else if(game.winner===null)pause(!paused)}});
window.addEventListener('resize',()=>{resize();menu.hidden=true;if(inspector)focusRange();hint()});
window.addEventListener('blur',()=>{releaseProbe();if(stroke)endBrush(true);pointers.clear()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&game&&game.winner===null)pause(true)});
resize();selectWeapon(0);loadMap(maps[0]);requestAnimationFrame(animate);
