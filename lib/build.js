'use strict';
// Собирает русскую страницу из английской. Чистая функция: файлы не трогает.
const acorn=require('acorn');
const{collect}=require('./extract');
const patches=require('./patches');
const dict=require('../data/dict.json'),forms=require('../data/forms.json'),values=require('../data/values.json'),server=require('../data/server.json');
const MARK='<!-- agentmemory-ru -->';
const q=s=>{let o=false;return s.replace(/"/g,()=>(o=!o)?'«':'»')};
function build(src){
  const warn=[];let s=src;
  for(const[a,b]of patches){if(!s.includes(a)){warn.push('нет места: '+a.slice(0,90));continue}s=s.split(a).join(b)}
  s=s.replace(/'( |<\/b>|)([a-z][a-z ]*)' \+ \(((?:[\w.]|\([\w.]*\))+) === 1 \? '' : 's'\)/g,(m,p,w,e)=>{if(!forms[w]){warn.push('нет склонения: '+w);return m}return`'${p}' + ruPl(${e}, '${forms[w]}')`});
  s=s.replace(/(String\([^()]*\)|[\w.]+)\.replace\(\/_\/g, ' '\)/g,(m,e)=>`ruVal(${e})`);
  s=s.replace(/>' \+ esc\(((?:mem|node|n|t|c|x|s|prev|next)\.(?:type|status)(?: \|\| '\w+')?)\) \+ '</g,(m,e)=>`>' + esc(ruVal(${e})) + '<`);
  const it=collect(s).filter(x=>dict[x.t]!==undefined).sort((a,b)=>b.s-a.s);let last=Infinity;
  for(const x of it){if(x.e>last)continue;let v=q(dict[x.t]);const inJs=x.ctx!=='html';if(inJs)v=v.replace(/(?<!\\)'/g,"\\'");s=s.slice(0,x.s)+v+s.slice(x.e);last=x.s}
  const helper="\n    function ruPl(n, f) { f = f.split('|'); n = Math.abs(Number(n)) || 0; var a = n % 100, b = n % 10; return a > 10 && a < 20 ? f[2] : b === 1 ? f[0] : b > 1 && b < 5 ? f[1] : f[2]; }\n    var RU_VALUES = "+JSON.stringify(values).replace(/</g,'\\u003c')+";\n    function ruVal(v) { v = String(v); return Object.prototype.hasOwnProperty.call(RU_VALUES, v) ? RU_VALUES[v] : v.replace(/_/g, ' '); }\n    var RU_SERVER = "+JSON.stringify(server.map(([x,y])=>[x,q(y)])).replace(/</g,'\\u003c')+".map(function(r) { return [new RegExp(r[0], 'g'), r[1]]; });\n    function ruText(v) { if (!v) return v; v = String(v); RU_SERVER.forEach(function(r) { v = v.replace(r[0], r[1]); }); return v; }\n";
  const si=s.search(/<script[\s>]/),sb=s.indexOf('>',si)+1;s=s.slice(0,sb)+helper+s.slice(sb);
  s=s.replace('<html lang="en">','<html lang="ru">').replace(/<head>/,'<head>'+MARK);
  acorn.parse(s.slice(s.indexOf('>',s.search(/<script[\s>]/))+1,s.lastIndexOf('</script>')),{ecmaVersion:'latest',allowReturnOutsideFunction:true});
  const tags=x=>(x.match(/<\/?[a-z][a-z0-9]*/gi)||[]).length;if(tags(s)<tags(src)-60)throw new Error('После перевода пропала часть разметки, страница не изменена');
  return{s,warn,n:it.length}}
module.exports={build,MARK};
