/* third-party notice for the joint layout and pose conventions derived from Desk Break
https://github.com/shlomorsh/desk-break

MIT License

Copyright (c) 2026 Shlomy Reshef (parametric.co.il)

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
"use strict";(()=>{var B=Math.PI/180,tt=180/Math.PI,jt=1e-6;function j(t,e,n){return t<e?e:t>n?n:t}function z(t,e){return[t[0]+e[0],t[1]+e[1],t[2]+e[2]]}function A(t,e){return[t[0]-e[0],t[1]-e[1],t[2]-e[2]]}function W(t,e){return[t[0]*e,t[1]*e,t[2]*e]}function it(t,e){return[t[1]*e[2]-t[2]*e[1],t[2]*e[0]-t[0]*e[2],t[0]*e[1]-t[1]*e[0]]}function O(t){return Math.hypot(t[0],t[1],t[2])}function vt(t,e){return Math.hypot(t[0]-e[0],t[1]-e[1],t[2]-e[2])}function at(t){let e=O(t);return e<1e-12?[0,0,0]:[t[0]/e,t[1]/e,t[2]/e]}function ct(){return[1,0,0,0,1,0,0,0,1]}function H(t,e){return[t[0]*e[0]+t[1]*e[3]+t[2]*e[6],t[0]*e[1]+t[1]*e[4]+t[2]*e[7],t[0]*e[2]+t[1]*e[5]+t[2]*e[8],t[3]*e[0]+t[4]*e[3]+t[5]*e[6],t[3]*e[1]+t[4]*e[4]+t[5]*e[7],t[3]*e[2]+t[4]*e[5]+t[5]*e[8],t[6]*e[0]+t[7]*e[3]+t[8]*e[6],t[6]*e[1]+t[7]*e[4]+t[8]*e[7],t[6]*e[2]+t[7]*e[5]+t[8]*e[8]]}function D(t,e){return[t[0]*e[0]+t[1]*e[1]+t[2]*e[2],t[3]*e[0]+t[4]*e[1]+t[5]*e[2],t[6]*e[0]+t[7]*e[1]+t[8]*e[2]]}function pt(t){return[t[0],t[3],t[6],t[1],t[4],t[7],t[2],t[5],t[8]]}function Z(t){let e=Math.cos(t),n=Math.sin(t);return[1,0,0,0,e,-n,0,n,e]}function et(t){let e=Math.cos(t),n=Math.sin(t);return[e,0,n,0,1,0,-n,0,e]}function nt(t,e,n){let r=t*B,o=e*B,s=n*B,p=Math.cos(r),i=Math.sin(r),c=Math.cos(o),u=Math.sin(o),a=Math.cos(s),l=Math.sin(s);return[a*c,-l,a*u,p*l*c+i*u,p*a,p*l*u-i*c,i*l*c-p*u,i*a,i*l*u+p*c]}function lt(t){let e=j(-t[1],-1,1),n=Math.asin(e),r=Math.cos(n),o,s;return Math.abs(r)>jt?(o=Math.atan2(t[7],t[4]),s=Math.atan2(t[2],t[0])):(s=0,o=Math.atan2(-t[5],t[8])),[o*tt,s*tt,n*tt]}function kt(t){let[e,n,r,o]=t,s=n*n,p=r*r,i=o*o,c=n*r,u=n*o,a=r*o,l=e*n,d=e*r,x=e*o;return[1-2*(p+i),2*(c-x),2*(u+d),2*(c+x),1-2*(s+i),2*(a-l),2*(u-d),2*(a+l),1-2*(s+p)]}var xt=["hips","spine","neck","armL","elbowL","handL","armR","elbowR","handR","legL","kneeL","footL","legR","kneeR","footR"];function ut(t){return{hips:t,spine:t,neck:t,armL:t,elbowL:t,handL:t,armR:t,elbowR:t,handR:t,legL:t,kneeL:t,footL:t,legR:t,kneeR:t,footR:t}}var ot={hips:[0,.95,0],spine:[0,1.06,0],neck:[0,1.47,0],armL:[.205,1.42,0],elbowL:[.205,1.13,0],handL:[.205,.88,0],armR:[-.205,1.42,0],elbowR:[-.205,1.13,0],handR:[-.205,.88,0],legL:[.09,.9,0],kneeL:[.09,.48,0],footL:[.09,.08,0],legR:[-.09,.9,0],kneeR:[-.09,.48,0],footR:[-.09,.08,0]},rt={hips:null,spine:"hips",neck:"spine",armL:"spine",elbowL:"armL",handL:"elbowL",armR:"spine",elbowR:"armR",handR:"elbowR",legL:"hips",kneeL:"legL",footL:"kneeL",legR:"hips",kneeR:"legR",footR:"kneeR"},X=ut([0,0,0]);for(let t of xt){let e=rt[t];e&&(X[t]=A(ot[t],ot[e]))}var Wt={};for(let t of xt){let e=rt[t];e&&(Wt[`${e}->${t}`]=vt(ot[e],ot[t]))}var Pt=[{id:"legL",side:"L",kind:"leg",upper:"legL",mid:"kneeL",end:"footL",sign:1},{id:"legR",side:"R",kind:"leg",upper:"legR",mid:"kneeR",end:"footR",sign:1},{id:"armL",side:"L",kind:"arm",upper:"armL",mid:"elbowL",end:"handL",sign:-1},{id:"armR",side:"R",kind:"arm",upper:"armR",mid:"elbowR",end:"handR",sign:-1}],gt={hips:[[.12,-.09,-.08],[-.12,-.09,-.08],[.12,-.09,.07],[-.12,-.09,.07],[0,-.1,-.09],[0,-.1,.07],[.14,0,0],[-.14,0,0]],spine:[[.14,.22,-.09],[-.14,.22,-.09],[.15,.36,-.09],[-.15,.36,-.09],[.14,.22,.09],[-.14,.22,.09],[.15,.36,.09],[-.15,.36,.09]],neck:[[0,.17,-.1],[0,.17,.1],[.09,.17,0],[-.09,.17,0],[0,.28,0]],armL:[[.05,0,0],[0,-.15,-.045],[0,-.15,.045]],armR:[[-.05,0,0],[0,-.15,-.045],[0,-.15,.045]],elbowL:[[0,0,-.045],[0,-.12,-.04]],elbowR:[[0,0,-.045],[0,-.12,-.04]],handL:[[.035,-.06,.025],[-.035,-.06,.025],[.035,-.06,-.025],[-.035,-.06,-.025],[0,-.14,0]],handR:[[.035,-.06,.025],[-.035,-.06,.025],[.035,-.06,-.025],[-.035,-.06,-.025],[0,-.14,0]],legL:[[.055,-.2,0],[0,-.2,-.06],[0,-.2,.06]],legR:[[-.055,-.2,0],[0,-.2,-.06],[0,-.2,.06]],kneeL:[[0,0,.055],[.05,0,0],[0,-.2,-.048],[0,-.2,.048]],kneeR:[[0,0,.055],[-.05,0,0],[0,-.2,-.048],[0,-.2,.048]],footL:[[.042,-.08,-.045],[-.042,-.08,-.045],[.042,-.08,.155],[-.042,-.08,.155],[0,-.02,.165]],footR:[[.042,-.08,-.045],[-.042,-.08,-.045],[.042,-.08,.155],[-.042,-.08,.155],[0,-.02,.165]]},St={spine:{x:[-50,105],y:[-75,75],z:[-55,55]},neck:{x:[-65,70],y:[-90,90],z:[-60,60]},arm:{x:[-185,85],y:[-130,130],z:[-75,180]},elbow:{x:[-155,12],y:[-110,110],z:[-25,25]},hand:{x:[-95,95],y:[-55,55],z:[-55,55]},leg:{x:[-150,55],y:[-75,75],z:[-50,115]},knee:{x:[-12,160],y:[-35,35],z:[-20,20]},foot:{x:[-60,90],y:[-45,45],z:[-45,45]}};function bt({rotDeg:t={},quats:e=null,posOffsets:n={},rootOffset:r=[0,0,0]}){let o=ut([0,0,0]),s=ut(ct()),p=ut(ct());for(let i of xt){let c=rt[i],u;if(e&&e[i])u=kt(e[i]);else if(t[i]){let[l,d,x]=t[i];u=nt(l,d,x)}else u=ct();p[i]=u;let a=n[i]||[0,0,0];if(!c)o[i]=z(z(ot.hips,a),r),s[i]=u;else{let l=o[c],d=s[c],x=z(X[i],a);o[i]=z(l,D(d,x)),s[i]=H(d,u)}}return{worldPos:o,worldRot:s,localRot:p}}function Zt([t,e,n]){return[t,-e||0,-n||0]}function _(t,e){if(!Array.isArray(e)||e.length!==3||!Number.isFinite(e[0])||!Number.isFinite(e[1])||!Number.isFinite(e[2]))throw new RangeError(`${t} must be a finite 3-number vector`)}function Et(t,e){let n=yt(t,e);if(!n.ok)return n;let{upper:r,mid:o,end:s}=n.limb;return{ok:!0,middle:n.middle,angles:{[r]:n.upper,[o]:n.mid,[s]:n.end}}}function yt(t,e){let n=Pt.find(b=>b.end===e.end);if(!n)throw new RangeError("Choose handL, handR, footL or footR");if(_("target",e.target),_("bendToward",e.bendToward),e.rotation!==void 0&&e.along!==void 0)throw new RangeError("Choose rotation or along");if(e.rotation===void 0&&e.marker!==void 0)throw new RangeError("marker requires rotation");let{upper:r,mid:o,end:s,side:p,sign:i}=n,c=t.worldPos[r],u=t.worldRot[rt[r]],a=O(X[o]),l=e.rotation===void 0?e.along??0:0;if(!Number.isFinite(l)||l<0)throw new RangeError("along must be non-negative metres");let d=O(X[s])+l,x=e.target,P;e.rotation!==void 0&&(_("rotation",e.rotation),P=nt(...e.rotation),e.marker!==void 0&&(_("marker",e.marker),x=A(x,D(P,e.marker))));let y=A(x,c),h=O(y),g=Math.abs(a-d),v=a+d;if(!Number.isFinite(h)||!h)throw new RangeError("Give a finite target distinct from the shoulder or hip");if(h>v+1e-10||h<g-1e-10)return{ok:!1,distance:h,min:g,max:v};let w=at(y),L=it(A(e.bendToward,c),w);if(!(O(L)>1e-8))throw new RangeError("bendToward must be off the line to the target");let f=W(at(L),i),k=W(it(w,f),i),M=(a*a-d*d+h*h)/(2*h),E=Math.sqrt(Math.max(0,a*a-M*M)),F=z(W(w,M),W(k,E)),T=z(c,F),N=W(at(F),-1),$=it(f,N),J=[f[0],N[0],$[0],f[1],N[1],$[1],f[2],N[2],$[2]],R=i*Math.acos(j((h*h-a*a-d*d)/(2*a*d),-1,1)),m=b=>{let I=lt(b);return p==="R"?Zt(I):I},S=[R*tt,0,0],q=P?m(H(pt(H(J,Z(R))),P)):[0,0,0];return{ok:!0,limb:n,middle:T,upper:m(H(pt(u),J)),mid:S,end:q}}var wt=[0,-.06,-.025];var[,,Tt,,zt]=gt.footL,Kt=Math.atan2(zt[1]-Tt[1],zt[2]-Tt[2]);function Ht(t,e){let n=Math.atan2(-e[6],e[0]),r=Math.atan2(-e[5],e[4]),o=t.startsWith("heel")?j(r,-Math.PI/2,0):j(r,0,Kt);return H(et(n),Z(o))}function Ft(t,e,n){let r=(e[5]<0?2:0)+(e[3]<0?0:1),o=gt[t][r],s=D(e,o),p=Math.hypot(n[0],n[6]),i=p<1e-6?1:n[0]/p,c=p<1e-6?0:n[6]/p;return[s[0]-i*o[0]+c*o[2],s[1],s[2]-c*o[0]-i*o[2]]}function Nt(t,e){if(!e||!Number.isFinite(e.x))throw new RangeError(`Give ${t} a finite x position`);let{x:n,z:r=0,yaw:o=0,pitch:s=0,lift:p=0,kneeYaw:i=o}=e;if(![r,o,s,p,i].every(Number.isFinite)||p<0)throw new RangeError(`Use finite numbers and a non-negative lift for ${t}`);let c=t==="footL"?"L":"R",u=`${s<0?"heel":"toe"}${c}`,a=et(o*B),l=H(a,Z(s*B));if(Math.abs(s)>90||Math.abs(l[5]-Ht(u,l)[5])>1e-10)throw new RangeError(`Reduce the pitch of ${t} to keep the shoe above the floor`);let d=A([n,p,r],Ft(t,l,a)),x=D(et(i*B),[0,0,1]);return{end:t,side:c,x:n,z:r,target:d,guide:x,rotation:lt(l),contact:p?void 0:s?u:t}}function It({footL:t,footR:e,x:n,z:r,hips:o=[0,0,0],bend:s=15}){let p=[Nt("footL",t),Nt("footR",e)],[i,c]=p;if(!i.contact&&!c.contact)throw new RangeError("Keep at least one foot on the floor");_("hips",o);let u=(w,L)=>i.contact?c.contact?(w+L)/2:w:L,a=[n??u(i.x,c.x),0,r??u(i.z,c.z)];if(_("hip position",a),!Number.isFinite(s)||s<0||s>St.knee.x[1])throw new RangeError("Choose a knee bend from 0 to 160 degrees");let l={hips:o},d=bt({rotDeg:l,rootOffset:a}),x=p.map(({target:w,side:L,end:f})=>{let k=O(X[`knee${L}`]),M=O(X[f]),[E,F,T]=A(w,d.worldPos[`leg${L}`]),N=k*k+M*M+2*k*M*Math.cos(s*B)-E*E-T*T;if(N<-1e-10)throw new RangeError(`Move ${f} closer to the hip or reduce bend`);return F+Math.sqrt(Math.max(0,N))}),P=bt({rotDeg:l,rootOffset:[a[0],Math.min(...x),a[2]]}),y=[];function h({end:w,side:L,target:f,rotation:k,guide:M,contact:E}){let F=P.worldPos[`leg${L}`],T=yt(P,{end:w,target:f,rotation:k,bendToward:z(F,M)});if(!T.ok)throw new RangeError(`Cannot reach ${w} from this hip height`);return E&&y.push(E),T}let g=h(i),v=h(c);return{pos:a,hips:[...o],contacts:y,legL:K(g.upper),kneeL:K(g.mid),footL:K(g.end),legR:K(v.upper),kneeR:K(v.mid),footR:K(v.end)}}function K([t,e,n]){let r=o=>Number(o.toFixed(3))||0;return[r(t),r(e),r(n)]}var G=["R","L"],U=t=>t==="R"?-1:1,Ut=.19,C=[{R:[.25,-.36],L:[.28,.46]},{R:[.13,.32],L:[.55,.04]},{R:[.41,.37],L:[.39,-.36]},{R:[.055,-.28],L:[.18,.16]},{R:[.43,.23],L:[.43,.23]},{R:[.16,.43],L:[.075,-.53]},{R:[.53,-.13],L:[.07,.49]}];function dt(t,e,n,r,o,s){return{...It({footL:{x:.23,yaw:12},footR:{x:-.23,yaw:-12},x:t,z:n,bend:e,hips:[2,o,s*.3]}),spine:[r,-o*.8,s],neck:[-r/7,-o*1.1,-s*.57],arm:[-10,0,50],elbow:[-32,0,0]}}var At={id:"groove",name:"Side to side",curve:"smooth",view:"front",beat:.43,focus:["legs"],poses:[dt(0,20,-.025,0,0,0),dt(-.085,44,-.058,7,-9,9),dt(0,20,-.025,0,0,0),dt(.085,44,-.058,7,9,-9)]},Jt=-wt[1];function ht(t,e){t=Math.max(.035,t),e=Math.min(.55,Math.max(-.55,e));let n=.56/Math.max(.56,Math.hypot(t,e));return[t*n,e*n]}function ft(t,e,n,r=0,o=0){return ht(t[0]+(e[0]-t[0])*n+r,t[1]+(e[1]-t[1])*n+o)}function Ct(t,e,n){return{R:ft(t.R,e.R,n),L:ft(t.L,e.L,n)}}function Ot(t,e){let n=e*Math.PI*2,r=(1-Math.cos(n))/2,o=.14*Math.sin(n)**2,s=.09*Math.sin(n);return{R:ft(t.R,t.L,r,o,s),L:ft(t.L,t.R,r,o,-s)}}function Rt(t,e,[n,r]){let[o,s,p]=t.fk.worldPos[`arm${e}`];return[o+U(e)*n,s+r,p+Ut]}function Dt(t,e,n){let r={},o={...e.quats};for(let i of G){let[c,u,a]=e.fk.worldPos[`arm${i}`],l=Et(e.fk,{end:`hand${i}`,target:Rt(e,i,n[i]),along:Jt,bendToward:[c+U(i)*.45,u-.68,a-.24]});if(!l.ok)throw new RangeError("Hand outside reach");Object.assign(r,l.angles),delete o[`arm${i}`],delete o[`elbow${i}`],delete o[`hand${i}`]}let{posOffsets:s,rootOffset:p}=e;return t.evaluateFK({quats:o,rotDeg:t.expandPose(r).rotDeg,posOffsets:s,rootOffset:p})}var mt={base:"sandstone",bgTop:"transparent",bgBottom:"transparent",grid:"transparent",axis:"transparent",torso:"#f14d70",head:"#ffc354",pelvis:"#522e6d",waist:"#391942",outline:"#321632",nearSide:"#ffc474",nearLower:"#ffce89",farSide:"#e68853",farLower:"#ffa95c",accentNear:"#9051b8",accentNearLower:"#b296ef",accentFar:"#61316d",accentFarLower:"#8a4b9b",mat:"rgba(126,65,136,.10)",matBorder:"transparent",joint:"#3e2549",chair:"#d3b7dc"},$t=()=>matchMedia("(prefers-reduced-motion: reduce)");function qt(t,e,n){let r=!1,o=!1,s=0,p=0;function i(){o&&r&&!document.hidden&&!n?.aborted?p||(p=requestAnimationFrame(c)):(cancelAnimationFrame(p),p=s=0)}function c(a){p=0,s&&e(Math.min(.08,(a-s)/1e3)),s=a,i()}let u=new IntersectionObserver(([a])=>{r=a.isIntersecting,i()});return u.observe(t),document.addEventListener("visibilitychange",i,{signal:n}),n?.addEventListener("abort",()=>{u.disconnect(),i()}),a=>{o=a,i()}}function Bt(t,e,n){let r=Math.min(2,window.devicePixelRatio||1),o=Math.round(e*r),s=Math.round(n*r);(t.width!==o||t.height!==s)&&(t.width=o,t.height=s);let p=t.getContext("2d");return p.clearRect(0,0,o,s),p}var Qt={...mt,torso:"#3ac8ae",pelvis:"#254355",accentNear:"#37758e",accentNearLower:"#58a7bb",accentFar:"#214867",accentFarLower:"#315f7d"},te={...mt,torso:"#ad89ff",pelvis:"#5d244b",accentNear:"#db4776",accentNearLower:"#ff7395",accentFar:"#a03265",accentFarLower:"#c6446d"},st=420;function Lt(t,e){return t.createCamera({width:st,height:st,view:"front",angles:{azimDeg:e,elevDeg:0},bounds:{min:[-.88,0,-.16],max:[.88,2.01,.2],center:[0,1,.02]}})}function Xt(t,e,n){let r=Lt(e,0),o=Lt(e,-18),s=Lt(e,18),p={};function i(c,u,a,l,d,x,P,y,h){let g=d/st,v=u.project([0,0,0]),w=a-v.x*g,L=l-v.y*g;c.save(),c.fillStyle=P,c.beginPath(),c.ellipse(a,l,d*.255,d*.055,0,0,2*Math.PI),c.fill(),c.translate(w,L),c.scale(g,g);let f=Dt(e,y,h);if(e.roundLook.render(c,{camera:u,fk:f,frame:{...y,fk:f},move:n.move,width:st,height:st,dpr:1,focus:y.focus,seated:!1,planted:y.planted,palette:x,face:null}),c.restore(),u===r)for(let k of G){let M=u.project(Rt(y,k,h[k]));p[k]={x:w+M.x*g,y:L+M.y*g,scale:M.scale*g}}}return function(u,a){let l=t.clientWidth,d=t.clientHeight;if(!l||!d)return;let x=Bt(t,l,d);x.save(),x.scale(t.width/l,t.height/d);let P=Math.min(d,l*.85),y=Math.min(d*.71,l*.4),h=Math.min(l*.323,d*.56),g=d*.88-(P-y)*.46,v=w=>n.sampleAt(Math.max(0,u-w)%n.duration);return i(x,o,l/2-h,g,y,Qt,"#a0ebd8",v(.105),a(.105)),i(x,s,l/2+h,g,y,te,"#cfbaff",v(.21),a(.21)),i(x,r,l/2,d*.88,P,mt,"#ffb9ca",v(0),a(0)),x.restore(),p}}function Yt(t,e,n,r){return[U(t)*n/e.scale,-r/e.scale]}var _t=`:host {
  display: block;
  container-type: inline-size;
  --accent-ink: var(--dance-ink, #30162e);
  --press: 160ms cubic-bezier(.2,.7,.25,1);
}
* { box-sizing: border-box }
.crew {
  width: 100%;
  color: var(--accent-ink);
  font-family: inherit;
  font-size: clamp(15px, 2.7cqi, 18px);
  text-align: center;
}
.scene {
  position: relative;
  height: clamp(235px, 58cqi, var(--dance-max, 420px));
  touch-action: pan-y pinch-zoom;
  user-select: none;
}
canvas { display: block; width: 100%; height: 100%; pointer-events: none }
button {
  background: none;
  cursor: pointer;
  appearance: none;
  -webkit-tap-highlight-color: transparent;
  border: none;
  margin: 0;
  color: inherit;
  font: inherit;
  text-transform: inherit;
  font-weight: 680;
  letter-spacing: -.015em;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: .45em;
  min-height: 46px;
  min-width: 46px;
  touch-action: manipulation;
  transition: background-color var(--press), transform var(--press), color var(--press), opacity var(--press);
}
.hand {
  position: absolute;
  top: 0;
  left: 0;
  width: 46px;
  height: 46px;
  translate: -50% -50%;
  border-radius: 50%;
  padding: 0;
  touch-action: none;
  cursor: grab;
  transition-property: opacity;
}
.hand::before {
  content: "";
  position: absolute;
  width: clamp(23px, 5cqi, 34px);
  aspect-ratio: 1;
  border-radius: 50%;
  border: 2px solid #fffaf5;
  box-shadow: 0 0 0 2px #8e1651, inset 0 0 0 1.5px #8e1651;
  transition: transform var(--press), background-color var(--press), box-shadow var(--press);
}
.hand:hover::before, .hand:focus-visible::before {
  transform: scale(1.13);
  background: #fff2f53d;
  box-shadow: 0 0 0 3px #8e1651, inset 0 0 0 1.5px #8e1651;
}
.hand:active { cursor: grabbing }
.hand:active::before { transform: scale(.89) }
.hand:disabled { pointer-events: none; opacity: 0 }
.hand:focus-visible { outline: 2px dashed currentColor; outline-offset: 3px }
.buttons { display: flex; align-items: center; justify-content: center; gap: clamp(4px, 1.6cqi, 16px); min-height: 56px }
.buttons button {
  position: relative;
  padding: 0 clamp(10px, 3.1cqi, 23px);
  clip-path: polygon(0 11px,1px 5px,3px 2px,6px 1px,11px 0,calc(100% - 11px) 0,
    calc(100% - 6px) 1px,calc(100% - 3px) 2px,calc(100% - 1px) 5px,100% 11px,
    100% calc(100% - 11px),calc(100% - 1px) calc(100% - 5px),calc(100% - 3px) calc(100% - 2px),
    calc(100% - 6px) calc(100% - 1px),calc(100% - 11px) 100%,11px 100%,6px calc(100% - 1px),
    3px calc(100% - 2px),1px calc(100% - 5px),0 calc(100% - 11px));
}
@supports (corner-shape: squircle) {
  .buttons button { clip-path: none; corner-shape: squircle; border-radius: 17px }
}
.buttons button:focus-visible { outline: 3px solid currentColor; outline-offset: -5px }
.buttons button:hover { background-color: color-mix(in srgb, currentColor 9%, transparent) }
.buttons button:active { transform: scale(.95) }
.buttons svg {
  flex: none;
  width: 1.18em;
  height: 1.18em;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
  transition: transform var(--press);
}
.shuffle:hover svg { transform: rotate(12deg) }
.reset:hover svg { transform: rotate(-32deg) }
.buttons .play { color: var(--dance-label, #30162e); background: var(--dance-fill, #ffca58); min-width: 7em }
.buttons .play:hover { background: color-mix(in srgb, var(--dance-fill, #ffca58) 78%, white) }
.play svg { width: .96em; height: .96em; stroke: none; fill: currentColor }
.buttons .reset { padding-inline: 8px }
.buttons .reset svg { width: 1.32em; height: 1.32em }
.buttons .play span { display: grid }
.play span b { transition: opacity var(--press); font-weight: inherit; grid-area: 1/1 }
.play path { transition: opacity var(--press) }
.play .pause, .playing .play .start { opacity: 0 }
.playing .play .pause { opacity: 1 }
.sr { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); overflow: hidden }
@container (max-width: 340px) {
  .buttons .play { min-width: 6.1em }
  .buttons .shuffle { padding-inline: 7px }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before { transition: none !important }
}
`;var Gt=.22;function ne(t){return`<button type="button" class="hand" data-side="${t}" aria-label="Move the hand on your ${t==="R"?"left":"right"}"
    aria-describedby="help" title="Drag, tap or use the arrow keys"></button>`}var oe=`
<div class="crew" role="group" aria-label="Pose the middle dancer">
  <p id="help" class="sr">Drag a hand or use the arrow keys. Press Enter to try another position. Home resets this hand.</p>
  <div class="scene">
    <canvas aria-hidden="true"></canvas>
    ${G.map(ne).join("")}
  </div>
  <div class="buttons">
    <button type="button" class="play" aria-label="Dance">
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path class="start" d="M4 3q0-2 2-1l12 7q1.6 1 0 2L6 18q-2 1-2-1Z"/>
        <path class="pause" d="M4 2h4v16H4zm8 0h4v16h-4z"/>
      </svg><span aria-hidden="true"><b class="start">Dance</b><b class="pause">Pause</b></span>
    </button>
    <button type="button" class="shuffle">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <g transform="rotate(-12 12 12)"><rect x="3" y="3" width="18" height="18" rx="4"/>
          <path stroke-width="3" d="M8 8h.1m3.9 4h.1m3.9 4h.1"/>
        </g>
      </svg>Shuffle
    </button>
    <button type="button" class="reset" aria-label="Reset dance" title="Reset dance">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11a8 8 0 1 1 2.4 7M4 4v7h7"/></svg>
    </button>
  </div>
  <span class="sr" role="status"></span>
</div>`;function Vt(t,e){let n=t.shadowRoot??t.attachShadow({mode:"open"});n.innerHTML="<style>"+_t+"</style>"+oe;let r=new AbortController,{signal:o}=r,s=$t(),p=n.querySelector(".crew"),i=n.querySelector(".play"),c=n.querySelector("[role=status]"),u=Array.from(n.querySelectorAll(".hand")),a=n.querySelector("canvas"),l=e.solveMove(e.normalizeMove(At)),d=Xt(a,e,l),x=C[0],P=0,y=0,h=!1,g,v=0,w=0,L,f;function k(R=0){let m=Ot(x,Math.max(0,y-P-R)/l.duration);return g?Ct(g,m,1-(1-v/Gt)**3):m}function M(){if(L=d(y,k),!(!L||h))for(let[R,m]of G.entries()){let{x:S,y:q}=L[m];u[R].style.transform=`translate(${S}px, ${q}px)`}}let E=qt(a,R=>{h&&(y+=R),g&&(v+=R)>=Gt&&(g=void 0),M(),!h&&!g&&E(!1)},o);function F(R){h=R,p.classList.toggle("playing",h),i.setAttribute("aria-label",h?"Pause":"Dance");for(let m of u)m.disabled=h;M(),E(h||!!g)}function T(R,m=!1){g=m&&!s.matches?k():void 0,x=R,P=y,v=0,M(),E(h||!!g)}function N(R){let[m,S]=x[R];c.textContent=(R==="R"?"Left":"Right")+" hand, "+Math.round(m*100)+" cm out, "+Math.round(Math.abs(S)*100)+(S<0?" cm down":" cm up")}function $(R,m,S){T({...k(),[R]:m},S),f||N(R)}for(let[R,m]of G.entries()){let S=u[R],q=!1;S.onpointerdown=b=>{!L||!b.isPrimary||b.button!==0||h||f||(q=!1,S.setPointerCapture(b.pointerId),f={id:b.pointerId,x:b.clientX,y:b.clientY,from:k()[m],grip:L[m],moved:!1})},S.onpointermove=b=>{if(!f||f.id!==b.pointerId)return;let I=b.clientX-f.x,Y=b.clientY-f.y;if(!f.moved&&Math.hypot(I,Y)<3)return;f.moved=!0;let[Q,V]=Yt(m,f.grip,I,Y);$(m,ht(f.from[0]+Q,f.from[1]+V),!1)},S.onlostpointercapture=b=>{f?.id===b.pointerId&&(q=f.moved,f.moved&&N(m),f=void 0)},S.onclick=b=>{if(b.detail&&q){q=!1;return}let[I,Y]=x[m],Q=C.findIndex(V=>Math.hypot(V[m][0]-I,V[m][1]-Y)<.05);$(m,C[(Q+1)%C.length][m],!0)},S.onkeydown=b=>{if(b.key==="Home"){b.preventDefault(),$(m,C[0][m],!0);return}let I=+(b.key==="ArrowRight")-+(b.key==="ArrowLeft"),Y=+(b.key==="ArrowUp")-+(b.key==="ArrowDown");if(!I&&!Y)return;b.preventDefault();let[Q,V]=k()[m],Mt=b.shiftKey?.1:.04;$(m,ht(Q+I*U(m)*Mt,V+Y*Mt),!1)}}i.onclick=()=>{f||F(!h)},n.querySelector(".shuffle").onclick=()=>{f||(w=(w+1+Math.floor(Math.random()*(C.length-1)))%C.length,T(C[w],!0),c.textContent="New pose")},n.querySelector(".reset").onclick=()=>{f||(F(!1),y=P=w=0,T(C[0]),c.textContent="Dance reset")},s.addEventListener("change",()=>{s.matches&&(g=void 0,F(!1))},{signal:o});let J=new ResizeObserver(M);return J.observe(a),M(),()=>{r.abort(),J.disconnect(),n.replaceChildren()}}for(let t of document.querySelectorAll("[data-dance]"))Vt(t,Posable);})();
