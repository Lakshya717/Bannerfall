function polygon(c,points,fill,line,width=1){
  c.beginPath();for(const [x,y] of points)c.lineTo(x,y);c.closePath();
  if(fill){c.fillStyle=fill;c.fill()}
  if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke()}
}
function curve(c,pts,color,width){
  c.beginPath();for(const [x,y] of pts)c.lineTo(x,y);
  c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
function oval(c,x,y,w,h,color){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,TAU);c.fill();
}
function atlas(m,mode){
  const art=document.createElement('canvas');
  art.width=W;art.height=H;
  const c=art.getContext('2d'),random=rng(m.seed+303),n=noise(m.seed+40);
  const image=c.createImageData(W,H),p=image.data,topo=mode==='Elevation',forest=mode==='Vegetation';
  const palette=topo?[[63,100,88],[124,150,106],[179,178,110],[204,160,98],[154,104,68],[250,231,188]]:
  forest?[[211,202,147],[171,187,115],[123,159,91],[78,131,77],[44,100,73],[22,68,58]]:
  [[99,135,79],[141,162,86],[170,179,100],[191,188,113],[203,187,119],[178,160,106]];
  const smooth=(arr,x,y)=>{
    const a=clamp(x/CELL-.5,0,NX-1.001),b=clamp(y/CELL-.5,0,NY-1.001);
    const i=a|0,j=b|0,k=j*NX+i;
    return mix(mix(arr[k],arr[k+1],a-i),mix(arr[k+NX],arr[k+NX+1],a-i),b-j)
  };
  for(let y=0,i=0;y<H;y++){
    const mid=m.river(y),r=m.width(y);
    for(let x=0;x<W;x++,i+=4){
      const h=smooth(m.heights,x,y),v=smooth(m.woods,x,y),d=Math.abs(mid-x)-r;
      const rough=n(x/25,y/18),soft=n(x/188,y/164),grain=random()-.5;
      const t=clamp(topo?h:forest?v:.07+.43*soft+.43*h+.13*rough-.25*v,0,.999)*5;
      const a=t|0,b=t-a,L=palette[a],R=palette[a+1];
      let light=grain*15+(rough-.5)*12+(n(x/6,y/5)-.5)*9;
      if(topo){light+=h*15%1<.065?-42:0}
      else if(!forest){
        light+=clamp((smooth(m.heights,x+6,y+6)-h)*405,-29,28)-v*24;
        if(h*13%1<.054)light-=8;
      }
      if(r&&d<8){
        const water=d<grain*2,foam=d>-3&&water;
        const deep=clamp(-d/25);
        light+=rough*7+(foam?35:0);
        p[i]=(water?85-38*deep:193)+light;
        p[i+1]=(water?159-37*deep:177)+light;
        p[i+2]=(water?158-23*deep:117)+light;
      }else for(let j=0;j<3;j++)p[i+j]=mix(L[j],R[j],b)+light;
      p[i+3]=255;
    }
  }
  c.putImageData(image,0,0);
  c.lineCap='round';c.lineJoin='round';
  if(!topo&&!forest){
    for(let j=0;j<47000;j++){
      const x=random()*W,y=random()*H;if(m.water[idx(x,y)])continue;
      const a=random()*3+1;
      if(j%6===0){
        const col=random()<.5?'#4c572c61':'#fbdf8c80';
        curve(c,[[x-2,y-a*.7],[x,y],[x+1,y-a],[x,y],[x+3,y-2]],col,.85)
      }else oval(c,x,y,a,.5+random(),random()<.5?'#faf0a328':'#4b552320')
    }
  }
  if(m.type!==2){
    for(let j=0;j<2100;j++){
      const y=random()*H,x=m.river(y)+(random()-.5)*(m.width(y)-3)*2;
      const l=2+random()*10;
      curve(c,[[x,y],[x+m.river(y+l)-m.river(y),y+l]],j%3?'#e2ffe433':'#0c556239',.45+random());
    }
  }
  for(const pts of m.roads){
    curve(c,pts,'#68502d3a',13);curve(c,pts,'#dfc283',10);curve(c,pts,'#edd29b',6);
    for(let j=0;j<400;j++){
      const [x,y]=pts[random()*pts.length|0];
      oval(c,x+random()*8-4,y+random()*14-7,random()*2+.2,.4+random(),j%2?'#61432136':'#fff7d061')
    }
  }
  if(!topo&&!forest){
    function rock(x,y,r){
      oval(c,x+2,y+2,r*1.15,r*.68,'#3b402a59');
      c.save();c.translate(x,y);c.scale(r,r);
      polygon(c,[[-1,.17],[-.49,-.62],[.4,-.71],[.97,-.06],[.74,.55],[-.16,.66]],'#736c52','#4b4c36',.09);
      polygon(c,[[-.96,.14],[-.5,-.58],[.38,-.67],[.14,.07],[-.36,.43]],'#d2c595');
      polygon(c,[[.38,-.67],[.92,-.08],[.12,.2],[-.36,.43]],'#aba179');
      c.restore();
    }
    const items=[];
    for(let j=0;j<33000;j++){
      const x=random()*W,y=random()*H,k=idx(x,y),v=m.woods[k],h=m.heights[k];
      const bank=Math.abs(x-m.river(y))-m.width(y);
      if(m.water[k]||m.road[k]||m.road[k-1]||m.road[k+1]||m.road[k-NX]||m.road[k+NX])continue;
      if(m.type!==2&&bank<9){if(random()<.32)items.push([x,y,1+random()*4,0]);continue}
      if(h>.64&&random()<clamp((h-.64)*3)){
        items.push([x,y,(3+random()*12)*(h+.28),0])
      }else if(random()<v**1.65*.82+.0025){
        items.push([x,y,(4+random()*6.5)*(.8+.3*v),random()<.65?1:2])
      }else if(j%51===0&&Math.abs(y-600)>155)items.push([x,y,1+random()*3,0])
    }
    items.sort((a,b)=>a[1]-b[1]);
    for(const [x,y,r,kind] of items)if(kind)oval(c,x+3,y+2,r*1.16,r*.83,'#152e2280');
    for(const [x,y,r,kind] of items){
      if(!kind){rock(x,y,r);continue}
      const light=random(),dark=light<.5?'#24482d':'#384f27',mid=light<.5?'#466632':'#5e782f',bright=light<.5?'#78933f':'#91a646';
      if(kind===1){
        curve(c,[[x,y-r],[x,y+1]],'#453a24',r*.27);
        for(let j=0;j<3;j++){
          const w=r*(1-j*.21),base=y-j*r*.67;
          polygon(c,[[x-w,base],[x,base-w*1.7],[x+w,base],[x,base+w*.22]],dark,'#2e4224',.65);
          polygon(c,[[x-w*.94,base],[x,base-w*1.7],[x+w*.11,base-w*.24],[x-w*.2,base-.2*w],[x-w*.15,base]],mid);
          curve(c,[[x-w*.84,base-.1*w],[x,base-w*1.63]],bright,.85)
        }
      }else{
        oval(c,x,y-r*.45,r,r*.99,dark);
        for(let j=0;j<7;j++){
          const a=j*2.4,xx=x+r*(Math.cos(a)*.52-.08),yy=y+r*(Math.sin(a)*.52-.77);
          oval(c,xx,yy,r*.5,r*.48,mid);oval(c,xx-r*.1,yy-r*.17,r*.35,r*.25,bright)
        }
      }
    }
  }
  for(let b of m.bridges){
    const mid=m.river(b),len=Math.ceil((m.width(b)+Math.abs(m.river(b+14)-mid)+14)/6)*6;
    c.fillStyle='#34281980';c.fillRect(mid-len+3,b-10,2*len,30);
    for(let x=mid-len;x<mid+len;x+=6){
      c.fillStyle='#624633';c.fillRect(x,b-13,6,26);
      c.fillStyle=random()<.5?'#bc8b53':'#d0a365';c.fillRect(x,b-12,5,24);
      curve(c,[[x+1,b-12],[x+1,b+10]],'#f6d690',.7)
    }
    for(let y of [b-13,b+13]){
      curve(c,[[mid-len,y],[mid+len,y]],'#533922',4);
      curve(c,[[mid-len,y-1],[mid+len,y-1]],'#d3a46a',1);
      for(let x=mid-len;x<=mid+len;x+=len/3){oval(c,x,y,3,3,'#4b3626');oval(c,x,y-1,2,2,'#e0ba75')}
    }
  }
  return art;
}
