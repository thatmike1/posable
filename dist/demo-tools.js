"use strict";var PosableRoutine=(()=>{var s=Object.defineProperty;var v=Object.getOwnPropertyDescriptor;var j=Object.getOwnPropertyNames;var W=Object.prototype.hasOwnProperty;var k=(t,e)=>{for(var l in e)s(t,l,{get:e[l],enumerable:!0})},z=(t,e,l,n)=>{if(e&&typeof e=="object"||typeof e=="function")for(let a of j(e))!W.call(t,a)&&a!==l&&s(t,a,{get:()=>e[a],enumerable:!(n=v(e,a))||n.enumerable});return t};var E=t=>z(s({},"__esModule",{value:!0}),t);var M={};k(M,{embedCode:()=>H,playerTag:()=>d,routinePage:()=>L});var r=t=>String(t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"),T=`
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
`;function d(t,e={}){let l=["look","palette","view","turn","speed"].filter(a=>e[a]!=null&&e[a]!=="").map(a=>` ${a}="${r(e[a])}"`).join(""),n=e.inline?"'"+JSON.stringify(t).replace(/&/g,"&amp;").replace(/'/g,"&#39;").replace(/</g,"&lt;").replace(/>/g,"&gt;")+"'":'"'+r(t.category+"/"+t.id)+'"';return`<posable-player${l} move=${n}></posable-player>`}function H(t,e){return`<script src="posable.js"><\/script>
`+e.steps.filter(n=>n.startsWith("!Watch only")).map(n=>"<p><strong>"+r(n.slice(1))+`</strong></p>
`).join("")+d(t,e)}function L(t,e,l){let{title:n}=l;if(/<\/script|<!--/i.test(t))throw new Error("Unexpected HTML delimiter in script");let a=e.length>1||!!n,m=n||(a?"Exercises":e[0].name),f=e.map((o,p)=>`<a href="#move-${p+1}">${r(o.name)}</a>`),u=e.length>1?'<nav aria-label="Exercises">'+f.join("")+"</nav>":"",$=e.map((o,p)=>{let{name:w,amount:g,steps:c=[]}=o,y=c.filter(i=>i.startsWith("!Watch only")).map(i=>`<aside class="watch">${r(i.slice(1))}</aside>`),b=c.filter(i=>i.startsWith("!")&&!i.startsWith("!Watch only")).map(i=>`<aside>${r(i.slice(1))}</aside>`),h=c.filter(i=>!i.startsWith("!")).map(i=>`<li>${r(i)}</li>`),x=a?"h2":"h1";return`<article id="move-${p+1}">
<div>${y.join("")}${d(o,l)}</div>
<div><${x}>${r(w)}</${x}>
${g?"<p>"+r(g)+"</p>":""}
${b.join("")}
${h.length?"<ol>"+h.join("")+"</ol>":""}</div>
</article>`});return`<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${r(m)}</title>
<style>${T}</style>
<script>${t}<\/script>
</head><body><main>
${a?"<h1>"+r(m)+"</h1>":""}${u}
${$.join(`
`)}
</main></body></html>
`}return E(M);})();
