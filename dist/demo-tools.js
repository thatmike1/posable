/*! Posable

MIT License

Copyright (c) 2026 Michal Pšenčík

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
"use strict";var PosableRoutine=(()=>{var v=Object.defineProperty;var W=Object.getOwnPropertyDescriptor;var L=Object.getOwnPropertyNames;var S=Object.prototype.hasOwnProperty;var z=(t,e)=>{for(var a in e)v(t,a,{get:e[a],enumerable:!0})},E=(t,e,a,i)=>{if(e&&typeof e=="object"||typeof e=="function")for(let n of L(e))!S.call(t,n)&&n!==a&&v(t,n,{get:()=>e[n],enumerable:!(i=W(e,n))||i.enumerable});return t};var T=t=>E(v({},"__esModule",{value:!0}),t);var M={};z(M,{createSearch:()=>k,embedCode:()=>C,playerTag:()=>j,routinePage:()=>H});function h(t){return t.toLowerCase().replace(/['’]/g,"").replace(/[^\p{L}\p{N}]+/gu," ").trim()}function k(t){let e=t.map(a=>{let i=h(a.id),n=h(a.name),c=h(a.category+"/"+a.id),u=a.support??(a.seated?"chair":""),p=h([n,c,u,a.equipment].join(" ")),g=(a.steps??[]).map(s=>({text:s,value:h(s)}));return{move:a,id:i,key:c,name:n,tags:p,cues:g}});return function(i,n){let c=h(i),u=c.split(" "),p=s=>u.every(o=>s.includes(o)),g=[];for(let{move:s,id:o,key:b,name:$,tags:d,cues:f}of e){if(n&&s.category!==n)continue;let m,x;if(!c||b===c||o===c||$===c)m=0;else if(d.includes(c))m=1;else if(p(d))m=2;else{let w=f.find(y=>y.value.includes(c)),r=w||f.find(y=>p(y.value))||f.find(y=>p(d+" "+y.value));if(!r)continue;x=r.text,m=w?3:4}g.push({move:s,rank:m,cue:x})}return g.sort((s,o)=>s.rank-o.rank)}}var l=t=>String(t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"),q=`
*{box-sizing:border-box}
body{margin:0 auto;padding:clamp(16px,5vw,56px);max-width:1120px;color:#362339;background:#fffafb;font:16px/1.5 system-ui,sans-serif;overflow-wrap:anywhere}
h1,h2{margin:0;line-height:1.13;letter-spacing:-.03em;text-wrap:balance}
h1{font-size:clamp(30px,5vw,48px)}
h2{font-size:clamp(24px,3vw,32px)}
article{display:grid;grid-template-columns: minmax(0,1.3fr) minmax(0,1fr);align-items:center;gap:4%;padding:36px 0;border-top:1px solid #e8dae1}
aside,p{margin:12px 0 0;color:#884064;font-weight:650}
aside{color:#8e214c}
.watch{margin:0 0 12px}
ol{margin:16px 0 0;padding-left:1.4em}
li{padding-left:.2em;margin-bottom:.6em}
li::marker{font-weight:650;color:#944269}
nav{display:flex;flex-wrap:wrap;gap:0 24px;margin:12px 0 16px}
a{display:inline-flex;align-items:center;min-height:44px;color:#8e214c;text-underline-offset:4px;transition:color .15s}
a:hover,a:focus-visible{color:#38132d}
article:only-child{padding-top:0;border-top:0}
@media(max-width:720px){article{grid-template-columns:minmax(0,1fr);gap:18px;padding:24px 0}}
@media(prefers-reduced-motion:reduce){a{transition:none}}
`;function j(t,e={}){let a=["look","palette","view","turn","speed"].filter(n=>e[n]!=null&&e[n]!=="").map(n=>` ${n}="${l(e[n])}"`).join(""),i=e.inline?"'"+JSON.stringify(t).replace(/&/g,"&amp;").replace(/'/g,"&#39;").replace(/</g,"&lt;").replace(/>/g,"&gt;")+"'":'"'+l(t.category+"/"+t.id)+'"';return`<posable-player${a} move=${i}></posable-player>`}function C(t,e){return`<script src="posable.js"><\/script>
`+e.steps.filter(i=>i.startsWith("!Watch only")).map(i=>"<p><strong>"+l(i.slice(1))+`</strong></p>
`).join("")+j(t,e)}function H(t,e,a){let{title:i}=a;if(/<\/script|<!--/i.test(t))throw new Error("Unexpected HTML delimiter in script");let n=e.length>1||!!i,c=i||(n?"Exercises":e[0].name),u=e.map((s,o)=>`<a href="#move-${o+1}">${l(s.name)}</a>`),p=e.length>1?'<nav aria-label="Exercises">'+u.join("")+"</nav>":"",g=e.map((s,o)=>{let{name:b,amount:$,steps:d=[]}=s,f=d.filter(r=>r.startsWith("!Watch only")).map(r=>`<aside class="watch">${l(r.slice(1))}</aside>`),m=d.filter(r=>r.startsWith("!")&&!r.startsWith("!Watch only")).map(r=>`<aside>${l(r.slice(1))}</aside>`),x=d.filter(r=>!r.startsWith("!")).map(r=>`<li>${l(r)}</li>`),w=n?"h2":"h1";return`<article id="move-${o+1}">
<div>${f.join("")}${j(s,a)}</div>
<div><${w}>${l(b)}</${w}>
${$?"<p>"+l($)+"</p>":""}
${m.join("")}
${x.length?"<ol>"+x.join("")+"</ol>":""}</div>
</article>`});return`<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${l(c)}</title>
<style>${q}</style>
<script>${t}<\/script>
</head><body><main>
${n?"<h1>"+l(c)+"</h1>":""}${p}
${g.join(`
`)}
</main></body></html>
`}return T(M);})();
