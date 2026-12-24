const fs=require('fs'),assert=require('assert/strict');
const noop=()=>{},ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),createLinearGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]||noop});
const nodes=new Map();
function el(key=''){
  if(key&&nodes.has(key))return nodes.get(key);
  let e={clientWidth:390,clientHeight:783,dataset:{},value:'5',style:{},classList:{toggle:noop},setAttribute:noop,getContext:()=>ctx,append:noop,showModal(){this.open=true},close(){this.open=false},querySelector:el,addEventListener:noop,replaceChildren:noop};
  if(key)nodes.set(key,e);return e
}
global.document={querySelector:el,querySelectorAll:s=>s==='.force'?[el('force1'),el('force2')]:[],body:el('body'),documentElement:{outerHTML:''},createElement:()=>el(),addEventListener:noop};
global.window=global;global.requestAnimationFrame=noop;global.devicePixelRatio=2;global.addEventListener=noop;
const src=fs.readFileSync('dist/index.html','utf8').split('<script>')[1].split('</script>')[0];
new Function('assert',src+'\n('+checks.toString()+')(assert)')(assert);
function checks(assert){
  paint();assert.equal(army.length,240);
  const fills=new Set(),palette=troopColors.flat();
  assert.equal(new Set(palette).size,6);
  ctx.fill=()=>{if(palette.includes(ctx.fillStyle))fills.add(ctx.fillStyle)};
  function assertWeaponColors(){
    fills.clear();paint();
    assert.equal(fills.size,6);
    for(const color of palette)assert.ok($('#unitKey').innerHTML.includes(color));
  }
  assertWeaponColors();
  for(let s=0;s<2;s++){
    selectTeam(s);
    for(let i=0;i<3;i++){
      selectWeapon(i);
      assert.ok($('#weapon').innerHTML.includes(troopColors[s][i]));
      beginBrush({x:s?1490:310,y:280+i*65});endBrush();
      assert.equal(army.at(-1).weapon,i);assert.equal(army.at(-1).side,s);
      $('#undo').onclick();
    }
  }
  selectTeam(0);selectWeapon(0);game=newBattle(map,army,weapons,38);
  step(game);assertWeaponColors();game=null;
  console.log('All six troop colors verified in setup and battle');
  const original=army,first=army[0],other=army.at(-1);
  changeTool('hold');beginBrush(first);continueBrush(army[35]);paint();endBrush();paint();
  assert.ok(army[0].hold);assert.ok(army[35].hold);assert.ok(!army.at(-1).hold);
  const held=army;
  beginBrush(first);endBrush();assert.equal(army[0].hold,false);
  $('#undo').onclick();assert.equal(army,held);
  beginBrush(first);endBrush(true);assert.equal(army,held);
  beginBrush(other);endBrush();assert.equal(army,held);
  changeTool('route');beginBrush(first);continueBrush({x:840,y:500});endBrush();
  assert.equal(army[0].hold,false);assert.ok(army[0].route);
  changeTool('hold');beginBrush(first);endBrush();assert.equal(army[0].route,null);
  for(let i=0;i<3;i++)$('#undo').onclick();
  assert.equal(army,original);
  const originalZoom=z;
  function checkDragging(pointerType){
    const deployment=JSON.stringify(army),originalLayer=layer;
    $('#menu').hidden=true;canvas.setPointerCapture=()=>{};
    canvas.getBoundingClientRect=()=>({left:0,top:61});
    openRanges();showWeapon(2);view('Elevation');$('#fit').onclick();
    const startCamera=[camX,camY,z];
    function event(id,p){
      const [x,y]=point(p);
      return {pointerId:id,pointerType,button:0,clientX:x,clientY:y+61}
    }
    const shot=inspector.draft[2].range;
    const from=event(5,inspector.at);
    canvas.onpointerdown(from);assert.ok(inspector.drag);
    const places=[{x:891,y:237},{x:699,y:333},{x:285,y:597}];
    const values=[];
    for(const p of places){
      canvas.onpointermove(event(5,p));paint();
      assert.ok(pairDistance(inspector.at,p)<.001);
      const cell=idx(p.x,p.y),radius=attackRadius(map,cell,shot);
      assert.equal(inspector.radius,radius);
      assert.ok($('#effective').textContent.includes(radius.toFixed(1)));
      assert.ok($('#elevationGain').textContent.includes((shot*.22*map.heights[cell]).toFixed(1)));
      assert.ok($('#coverLoss').textContent.includes((shot*.30*map.woods[cell]).toFixed(1)));
      const g=newBattle(map,[{...p,side:0,weapon:2,hold:true},other],inspector.draft,101);
      step(g);assert.equal(g.units[0].reach,radius);
      assert.deepEqual([camX,camY,z],startCamera);
      values.push(radius)
    }
    assert.ok(values[1]>values[0]&&values[2]<values[0]);
    const bank={...inspector.at},river={x:map.river(500),y:500};
    canvas.onpointermove(event(5,river));assert.deepEqual(inspector.at,bank);
    canvas.onpointermove(event(5,places[1]));canvas.onpointerup(event(5,places[1]));
    assert.equal(inspector.drag,null);assert.equal(inspector.radius,values[1]);
    canvas.onpointerdown(event(6,inspector.at));canvas.onpointerdown(event(7,places[2]));
    assert.equal(inspector.drag,null);
    canvas.onpointercancel({pointerId:6});canvas.onpointercancel({pointerId:7});
    assert.equal(pointers.size,0);
    closeRanges(false);assert.equal(JSON.stringify(army),deployment);
    assert.equal(layer,originalLayer);
    console.log(pointerType,'live drag, three terrain cells, combat agreement and cancellation',values.map(n=>n.toFixed(1)))
  }
  checkDragging('touch');
  function setFactor(key,value){
    const control=$('#'+key);
    control.value=String(value);control.oninput()
  }
  openRanges();showWeapon(2);
  assert.equal($('#elevationNum').value,'22');assert.equal($('#vegetationNum').value,'-30');
  setFactor('elevationSlide',0);setFactor('vegetationNum',0);
  for(const p of [{x:699,y:333},{x:285,y:597}]){
    probe(p,true);assert.equal(inspector.radius,46)
  }
  setFactor('vegetationNum',125.5);
  assert.equal($('#vegetationSlide').max,'125.5');
  assert.equal($('#coverLoss').dataset.effect,'positive');
  assert.ok(inspector.radius>46);assert.equal(inspector.draft[0].vegetation,-30);
  setFactor('vegetationNum',-300);
  assert.equal(inspector.radius,0);paint();
  assert.ok($('#terrainEffect').textContent.includes('-100.0%'));
  setFactor('vegetationSlide',15);setFactor('elevationNum',-50);
  assert.equal($('#vegetationNum').value,'15');
  probe({x:699,y:333},true);assert.ok(inspector.radius<46);
  assert.equal($('#elevationGain').dataset.effect,'negative');
  const customReach=inspector.radius;
  $('#copyTerrain').onclick();
  for(let i=0;i<3;i++){
    showWeapon(i);
    assert.equal(inspector.draft[i].elevation,-50);assert.equal(inspector.draft[i].vegetation,15);
    assert.equal(inspector.draft[i].range,defaults[i].range);
    assert.equal(inspector.draft[i].delay,defaults[i].delay)
  }
  assert.deepEqual(weapons,defaults);closeRanges(false);assert.deepEqual(weapons,defaults);
  openRanges();showWeapon(2);setFactor('elevationNum',-50);setFactor('vegetationNum',15);
  $('#applyWeapons').onclick();
  assert.deepEqual(weapons.slice(0,2),defaults.slice(0,2));
  const hillTest=newBattle(map,[{x:699,y:333,side:0,weapon:2,hold:true},other],weapons,71);
  step(hillTest);assert.equal(hillTest.units[0].reach,customReach);
  openRanges();assert.equal($('#elevationNum').value,'-50');
  $('#restoreWeapons').onclick();closeRanges(true);
  assert.deepEqual(weapons,defaults);selectWeapon(0);
  console.log('Terrain coefficients passed zero, reverse, extreme, copy, cancel, apply and combat checks');
  $('#rangeSlide').min='1';$('#rangeSlide').max='500';
  $('#delaySlide').min='1';$('#delaySlide').max='9';
  $('#settings').onclick();assert.ok(inspector);showWeapon(2);paint();
  const ring=inspector.radius;
  const [x,y]=point(inspector.at);
  assert.ok(x>0&&x<cw&&y>0&&y<ch-250);
  $('#rangeSlide').value='500';$('#rangeSlide').oninput();$('#rangeSlide').onchange();paint();
  assert.ok(Number($('#rangeSlide').max)>500);
  assert.ok(inspector.radius>ring);assert.equal(weapons[2].range,46);
  $('#dismissRanges').onclick();assert.equal(inspector,null);
  assert.equal(z,originalZoom);assert.equal(weapons[2].range,46);
  openRanges();
  const longRanges=[275,1200,1000000];
  for(const [i,n] of longRanges.entries()){
    showWeapon(i);$('#rangeNum').value=String(n);$('#rangeNum').oninput();paint();
    assert.equal(inspector.draft[i].range,n);
    assert.ok(Number($('#rangeSlide').max)>=n);
    assert.equal(Number($('#rangeSlide').value),n);
  }
  assert.ok(inspector.whole);
  assert.match($('#effective').textContent,/whole map/);
  const area=availableArea();
  for(const pt of [{x:0,y:0},{x:W,y:H}]){
    const [a,b]=point(pt);assert.ok(a>=0&&a<=area.w&&b>=0&&b<=area.h);
  }
  closeRanges(true);openRanges();
  for(const [i,n] of longRanges.entries()){
    showWeapon(i);assert.equal(Number($('#rangeNum').value),n);
    assert.equal(weapons[i].range,n);
  }
  $('#restoreWeapons').onclick();closeRanges(true);
  console.log('Uncapped inputs, expanding slider, full-map preview and Apply passed');
  openRanges();showWeapon(1);probe(first);
  $('#rangeNum').value='42';$('#rangeNum').oninput();
  $('#delaySlide').value='5';$('#delaySlide').oninput();
  const preview=inspector.radius;
  let ringDrawn=false;
  ctx.arc=(a,b,r)=>{if(Math.abs(r-preview*z)<1e-8)ringDrawn=true};
  paint();assert.ok(ringDrawn);$('#applyWeapons').onclick();
  assert.equal(weapons[1].range,42);assert.equal(weapons[1].delay,5);
  let trial=newBattle(map,[{...first,weapon:1,hold:true},other],weapons,3);
  step(trial);assert.equal(preview,trial.units[0].reach);
  openRanges();$('#restoreWeapons').onclick();closeRanges(true);
  assert.deepEqual(weapons,defaults);
  selectWeapon(0);changeTool('deploy');
  console.log('Hold brush, release, undo, route replacement, settings, map ring and engine agreement passed');
  for(const f of map.flags)console.log('portrait flag at',point(f));
  beginBrush({x:320,y:400});continueBrush({x:500,y:400});endBrush();
  assert.ok(army.length>260);const total=army.length;
  changeTool('route');beginBrush({x:320,y:400});continueBrush({x:770,y:354});endBrush();
  assert.ok(army.some(u=>u.route));paint();
  changeTool('erase');beginBrush({x:320,y:400});endBrush();
  assert.ok(army.length<total);$('#undo').onclick();assert.equal(army.length,total);
  beginBrush({x:400,y:400});endBrush(true);assert.equal(army.length,total);
  changeTool('deploy');selectTeam(1);beginBrush({x:1300,y:390});endBrush();
  assert.ok(army.length>total);
  canvas.clientWidth=1366;canvas.clientHeight=692;resize();paint();
  checkDragging('mouse');
  openRanges();paint();const [tx,ty]=point(inspector.at);
  assert.ok(tx>0&&tx<cw-338&&ty>0&&ty<ch);closeRanges(false);
  for(const f of map.flags)console.log('landscape flag at',point(f));
  battle(174);assert.ok(game);for(let t=0;t<2000&&game.winner===null;t++)animate(then+175);
  assert.ok(modal.open);console.log('result',game.winner,game.tick);
  reset();assert.equal(game,null);
  console.log('application logic checks passed');
}
