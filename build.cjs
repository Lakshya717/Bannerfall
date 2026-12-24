const fs=require('node:fs');
const read=f=>fs.readFileSync(f,'utf8');
const source=['world','battle','atlas','view','brush','planning','input'].map(n=>read(n+'.js')).join('\n');
const html=read('screen.html').replace('/*STYLES*/',()=>read('style.css')).replace('/*PROGRAM*/',()=>`
'use strict';
const initialHTML='<!doctype html>\\n'+document.documentElement.outerHTML;
function offline(){
  const a=document.createElement('a');a.download='Bannerfall.html';
  a.href=URL.createObjectURL(new Blob([initialHTML],{type:'text/html;charset=utf-8'}));
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
${source}
`);
new Function(source);fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/index.html',html);
