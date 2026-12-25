// Находит переводимые надписи: текст и подписи внутри строк JS и в разметке. Используется и сборкой.
'use strict';
const acorn=require('acorn');
const ATTR=/((?:^|\s)(?:title|aria-label|placeholder|alt|data-tip|data-tooltip|data-empty))="([^"<>]*[A-Za-z]{2,}[^"<>]*)("|$)/g;
function segs(raw,html){
  const out=[];if(!html&&!/[<>]/.test(raw)){
    // хвост атрибута вида: " title="Open  - режем и его
    let m;ATTR.lastIndex=0;let hit=false;while((m=ATTR.exec(raw))){hit=true;const s=m.index+m[1].length+2;out.push([s,s+m[2].length,'attr'])}
    if(!hit)out.push([0,raw.length,'plain']);return out}
  let m;ATTR.lastIndex=0;while((m=ATTR.exec(raw))){const s=m.index+m[1].length+2;out.push([s,s+m[2].length,'attr'])}
  let i=0;const f=raw.search(/[<>]/);if(f>=0&&raw[f]==='>')i=f+1;
  while(i<raw.length){const lt=raw.indexOf('<',i),e=lt<0?raw.length:lt;if(e>i)out.push([i,e,'text']);if(lt<0)break;const gt=raw.indexOf('>',lt);if(gt<0)break;i=gt+1}
  return out}
function collect(src){
  const items=[];const add=(b,raw,html,ctx)=>{for(const[s,e,k]of segs(raw,html)){const t=raw.slice(s,e);const l=t.match(/^(?:\s|&middot;|&nbsp;|·)*/)[0].length;const r=t.slice(l).match(/(?:\s|&nbsp;)*$/)[0].length;const core=t.slice(l,t.length-r);if(/[A-Za-z]{2,}/.test(core.replace(/&#?\w+;/g,'')))items.push({s:b+s+l,e:b+e-r,t:core,k,ctx})}};
  const si=src.search(/<script[\s>]/),sb=src.indexOf('>',si)+1,se=src.lastIndexOf('</script>');
  const bi=src.indexOf('<body');add(bi,src.slice(bi,si),true,'html');
  const js=src.slice(sb,se);const ast=acorn.parse(js,{ecmaVersion:'latest',allowReturnOutsideFunction:true});
  (function walk(n,par,key){if(!n||typeof n.type!=='string')return;
    if(n.type==='Literal'&&typeof n.value==='string'||n.type==='TemplateElement'){
      let skip=false,c=par.type+'.'+key;const p=par;
      if(p.type==='BinaryExpression'&&/^[!=]==?$/.test(p.operator)||p.type==='SwitchCase'||p.type==='MemberExpression'||p.type==='ExpressionStatement')skip=true;
      if(p.type==='Property'){if(key==='key')skip=true;else c='prop:'+(p.key.name||p.key.value)}
      if(p.type==='CallExpression')c='call:'+js.slice(p.callee.start,p.callee.end).slice(-30)+'#'+p.arguments.indexOf(n);
      if(p.type==='AssignmentExpression')c='set:'+js.slice(p.left.start,p.left.end).slice(-30);
      if(!skip){const q=n.type==='Literal'?1:0;add(sb+n.start+q,js.slice(n.start+q,n.end-q),false,c)}}
    for(const k in n){if(k==='type'||k==='start'||k==='end')continue;const v=n[k];if(Array.isArray(v))v.forEach(x=>walk(x,n,k));else if(v&&typeof v==='object')walk(v,n,k)}
  })(ast,{type:'Root'},'');
  return items}
module.exports={collect};
