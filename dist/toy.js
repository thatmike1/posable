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
"use strict";(()=>{var D=Math.PI/180,ot=180/Math.PI,Kt=1e-6;function Z(t,e,n){return t<e?e:t>n?n:t}function A(t,e){return[t[0]+e[0],t[1]+e[1],t[2]+e[2]]}function I(t,e){return[t[0]-e[0],t[1]-e[1],t[2]-e[2]]}function U(t,e){return[t[0]*e,t[1]*e,t[2]*e]}function pt(t,e){return[t[1]*e[2]-t[2]*e[1],t[2]*e[0]-t[0]*e[2],t[0]*e[1]-t[1]*e[0]]}function F(t){return Math.hypot(t[0],t[1],t[2])}function St(t,e){return Math.hypot(t[0]-e[0],t[1]-e[1],t[2]-e[2])}function lt(t){let e=F(t);return e<1e-12?[0,0,0]:[t[0]/e,t[1]/e,t[2]/e]}function ut(){return[1,0,0,0,1,0,0,0,1]}function H(t,e){return[t[0]*e[0]+t[1]*e[3]+t[2]*e[6],t[0]*e[1]+t[1]*e[4]+t[2]*e[7],t[0]*e[2]+t[1]*e[5]+t[2]*e[8],t[3]*e[0]+t[4]*e[3]+t[5]*e[6],t[3]*e[1]+t[4]*e[4]+t[5]*e[7],t[3]*e[2]+t[4]*e[5]+t[5]*e[8],t[6]*e[0]+t[7]*e[3]+t[8]*e[6],t[6]*e[1]+t[7]*e[4]+t[8]*e[7],t[6]*e[2]+t[7]*e[5]+t[8]*e[8]]}function O(t,e){return[t[0]*e[0]+t[1]*e[1]+t[2]*e[2],t[3]*e[0]+t[4]*e[1]+t[5]*e[2],t[6]*e[0]+t[7]*e[1]+t[8]*e[2]]}function dt(t){return[t[0],t[3],t[6],t[1],t[4],t[7],t[2],t[5],t[8]]}function K(t){let e=Math.cos(t),n=Math.sin(t);return[1,0,0,0,e,-n,0,n,e]}function rt(t){let e=Math.cos(t),n=Math.sin(t);return[e,0,n,0,1,0,-n,0,e]}function it(t,e,n){let r=t*D,o=e*D,i=n*D,a=Math.cos(r),s=Math.sin(r),l=Math.cos(o),p=Math.sin(o),c=Math.cos(i),u=Math.sin(i);return[c*l,-u,c*p,a*u*l+s*p,a*c,a*u*p-s*l,s*u*l-a*p,s*c,s*u*p+a*l]}function ft(t){let e=Z(-t[1],-1,1),n=Math.asin(e),r=Math.cos(n),o,i;return Math.abs(r)>Kt?(o=Math.atan2(t[7],t[4]),i=Math.atan2(t[2],t[0])):(i=0,o=Math.atan2(-t[5],t[8])),[o*ot,i*ot,n*ot]}function Et(t){let[e,n,r,o]=t,i=n*n,a=r*r,s=o*o,l=n*r,p=n*o,c=r*o,u=e*n,x=e*r,m=e*o;return[1-2*(a+s),2*(l-m),2*(p+x),2*(l+m),1-2*(i+s),2*(c-u),2*(p-x),2*(c+u),1-2*(i+a)]}var yt=["hips","spine","neck","armL","elbowL","handL","armR","elbowR","handR","legL","kneeL","footL","legR","kneeR","footR"];function ht(t){return{hips:t,spine:t,neck:t,armL:t,elbowL:t,handL:t,armR:t,elbowR:t,handR:t,legL:t,kneeL:t,footL:t,legR:t,kneeR:t,footR:t}}var st={hips:[0,.95,0],spine:[0,1.06,0],neck:[0,1.47,0],armL:[.205,1.42,0],elbowL:[.205,1.13,0],handL:[.205,.88,0],armR:[-.205,1.42,0],elbowR:[-.205,1.13,0],handR:[-.205,.88,0],legL:[.09,.9,0],kneeL:[.09,.48,0],footL:[.09,.08,0],legR:[-.09,.9,0],kneeR:[-.09,.48,0],footR:[-.09,.08,0]},at={hips:null,spine:"hips",neck:"spine",armL:"spine",elbowL:"armL",handL:"elbowL",armR:"spine",elbowR:"armR",handR:"elbowR",legL:"hips",kneeL:"legL",footL:"kneeL",legR:"hips",kneeR:"legR",footR:"kneeR"},$=ht([0,0,0]);for(let t of yt){let e=at[t];e&&($[t]=I(st[t],st[e]))}var Jt={};for(let t of yt){let e=at[t];e&&(Jt[`${e}->${t}`]=St(st[e],st[t]))}var Tt=[{id:"legL",side:"L",kind:"leg",upper:"legL",mid:"kneeL",end:"footL",sign:1},{id:"legR",side:"R",kind:"leg",upper:"legR",mid:"kneeR",end:"footR",sign:1},{id:"armL",side:"L",kind:"arm",upper:"armL",mid:"elbowL",end:"handL",sign:-1},{id:"armR",side:"R",kind:"arm",upper:"armR",mid:"elbowR",end:"handR",sign:-1}],wt={hips:[[.12,-.09,-.08],[-.12,-.09,-.08],[.12,-.09,.07],[-.12,-.09,.07],[0,-.1,-.09],[0,-.1,.07],[.14,0,0],[-.14,0,0]],spine:[[.14,.22,-.09],[-.14,.22,-.09],[.15,.36,-.09],[-.15,.36,-.09],[.14,.22,.09],[-.14,.22,.09],[.15,.36,.09],[-.15,.36,.09]],neck:[[0,.17,-.1],[0,.17,.1],[.09,.17,0],[-.09,.17,0],[0,.28,0]],armL:[[.05,0,0],[0,-.15,-.045],[0,-.15,.045]],armR:[[-.05,0,0],[0,-.15,-.045],[0,-.15,.045]],elbowL:[[0,0,-.045],[0,-.12,-.04]],elbowR:[[0,0,-.045],[0,-.12,-.04]],handL:[[.035,-.06,.025],[-.035,-.06,.025],[.035,-.06,-.025],[-.035,-.06,-.025],[0,-.14,0]],handR:[[.035,-.06,.025],[-.035,-.06,.025],[.035,-.06,-.025],[-.035,-.06,-.025],[0,-.14,0]],legL:[[.055,-.2,0],[0,-.2,-.06],[0,-.2,.06]],legR:[[-.055,-.2,0],[0,-.2,-.06],[0,-.2,.06]],kneeL:[[0,0,.055],[.05,0,0],[0,-.2,-.048],[0,-.2,.048]],kneeR:[[0,0,.055],[-.05,0,0],[0,-.2,-.048],[0,-.2,.048]],footL:[[.042,-.08,-.045],[-.042,-.08,-.045],[.042,-.08,.155],[-.042,-.08,.155],[0,-.02,.165]],footR:[[.042,-.08,-.045],[-.042,-.08,-.045],[.042,-.08,.155],[-.042,-.08,.155],[0,-.02,.165]]},zt={spine:{x:[-50,105],y:[-75,75],z:[-55,55]},neck:{x:[-65,70],y:[-90,90],z:[-60,60]},arm:{x:[-185,85],y:[-130,130],z:[-75,180]},elbow:{x:[-155,12],y:[-110,110],z:[-25,25]},hand:{x:[-95,95],y:[-55,55],z:[-55,55]},leg:{x:[-150,55],y:[-75,75],z:[-50,115]},knee:{x:[-12,160],y:[-35,35],z:[-20,20]},foot:{x:[-60,90],y:[-45,45],z:[-45,45]}};function Rt({rotDeg:t={},quats:e=null,posOffsets:n={},rootOffset:r=[0,0,0]}){let o=ht([0,0,0]),i=ht(ut()),a=ht(ut());for(let s of yt){let l=at[s],p;if(e&&e[s])p=Et(e[s]);else if(t[s]){let[u,x,m]=t[s];p=it(u,x,m)}else p=ut();a[s]=p;let c=n[s]||[0,0,0];if(!l)o[s]=A(A(st.hips,c),r),i[s]=p;else{let u=o[l],x=i[l],m=A($[s],c);o[s]=A(u,O(x,m)),i[s]=H(x,p)}}return{worldPos:o,worldRot:i,localRot:a}}function Qt([t,e,n]){return[t,-e||0,-n||0]}function _(t,e){if(!Array.isArray(e)||e.length!==3||!Number.isFinite(e[0])||!Number.isFinite(e[1])||!Number.isFinite(e[2]))throw new RangeError(`${t} must be a finite 3-number vector`)}function Ct(t,e){let n=vt(t,e);if(!n.ok)return n;let{upper:r,mid:o,end:i}=n.limb;return{ok:!0,middle:n.middle,angles:{[r]:n.upper,[o]:n.mid,[i]:n.end}}}function vt(t,e){let n=Tt.find(d=>d.end===e.end);if(!n)throw new RangeError("Choose handL, handR, footL or footR");if(_("target",e.target),_("bendToward",e.bendToward),e.rotation!==void 0&&e.along!==void 0)throw new RangeError("Choose rotation or along");if(e.rotation===void 0&&e.marker!==void 0)throw new RangeError("marker requires rotation");let{upper:r,mid:o,end:i,side:a,sign:s}=n,l=t.worldPos[r],p=t.worldRot[at[r]],c=F($[o]),u=e.rotation===void 0?e.along??0:0;if(!Number.isFinite(u)||u<0)throw new RangeError("along must be non-negative metres");let x=F($[i])+u,m=e.target,R;e.rotation!==void 0&&(_("rotation",e.rotation),R=it(...e.rotation),e.marker!==void 0&&(_("marker",e.marker),m=I(m,O(R,e.marker))));let k=I(m,l),h=F(k),y=Math.abs(c-x),M=c+x;if(!Number.isFinite(h)||!h)throw new RangeError("Give a finite target distinct from the shoulder or hip");if(h>M+1e-10||h<y-1e-10)return{ok:!1,distance:h,min:y,max:M};let v=lt(k),g=pt(I(e.bendToward,l),v);if(!(F(g)>1e-8))throw new RangeError("bendToward must be off the line to the target");let f=U(lt(g),s),z=U(pt(v,f),s),E=(c*c-x*x+h*h)/(2*h),L=Math.sqrt(Math.max(0,c*c-E*E)),P=A(U(v,E),U(z,L)),T=A(l,P),C=U(lt(P),-1),q=pt(f,C),tt=[f[0],C[0],q[0],f[1],C[1],q[1],f[2],C[2],q[2]],et=s*Math.acos(Z((h*h-c*c-x*x)/(2*c*x),-1,1)),B=d=>{let S=ft(d);return a==="R"?Qt(S):S},ct=[et*ot,0,0],b=R?B(H(dt(H(tt,K(et))),R)):[0,0,0];return{ok:!0,limb:n,middle:T,upper:B(H(dt(p),tt)),mid:ct,end:b}}var Lt=[0,-.06,-.025];var[,,At,,Ht]=wt.footL,te=Math.atan2(Ht[1]-At[1],Ht[2]-At[2]);function It(t,e){let n=Math.atan2(-e[6],e[0]),r=Math.atan2(-e[5],e[4]),o=t.startsWith("heel")?Z(r,-Math.PI/2,0):Z(r,0,te);return H(rt(n),K(o))}function Nt(t,e,n){let r=(e[5]<0?2:0)+(e[3]<0?0:1),o=wt[t][r],i=O(e,o),a=Math.hypot(n[0],n[6]),s=a<1e-6?1:n[0]/a,l=a<1e-6?0:n[6]/a;return[i[0]-s*o[0]+l*o[2],i[1],i[2]-l*o[0]-s*o[2]]}function Ft(t,e){if(!e||!Number.isFinite(e.x))throw new RangeError(`Give ${t} a finite x position`);let{x:n,z:r=0,yaw:o=0,pitch:i=0,lift:a=0,kneeYaw:s=o}=e;if(![r,o,i,a,s].every(Number.isFinite)||a<0)throw new RangeError(`Use finite numbers and a non-negative lift for ${t}`);let l=t==="footL"?"L":"R",p=`${i<0?"heel":"toe"}${l}`,c=rt(o*D),u=H(c,K(i*D));if(Math.abs(i)>90||Math.abs(u[5]-It(p,u)[5])>1e-10)throw new RangeError(`Reduce the pitch of ${t} to keep the shoe above the floor`);let x=I([n,a,r],Nt(t,u,c)),m=O(rt(s*D),[0,0,1]);return{end:t,side:l,x:n,z:r,target:x,guide:m,rotation:ft(u),contact:a?void 0:i?p:t}}function Ot({footL:t,footR:e,x:n,z:r,hips:o=[0,0,0],bend:i=15}){let a=[Ft("footL",t),Ft("footR",e)],[s,l]=a;if(!s.contact&&!l.contact)throw new RangeError("Keep at least one foot on the floor");_("hips",o);let p=(v,g)=>s.contact?l.contact?(v+g)/2:v:g,c=[n??p(s.x,l.x),0,r??p(s.z,l.z)];if(_("hip position",c),!Number.isFinite(i)||i<0||i>zt.knee.x[1])throw new RangeError("Choose a knee bend from 0 to 160 degrees");let u={hips:o},x=Rt({rotDeg:u,rootOffset:c}),m=a.map(({target:v,side:g,end:f})=>{let z=F($[`knee${g}`]),E=F($[f]),[L,P,T]=I(v,x.worldPos[`leg${g}`]),C=z*z+E*E+2*z*E*Math.cos(i*D)-L*L-T*T;if(C<-1e-10)throw new RangeError(`Move ${f} closer to the hip or reduce bend`);return P+Math.sqrt(Math.max(0,C))}),R=Rt({rotDeg:u,rootOffset:[c[0],Math.min(...m),c[2]]}),k=[];function h({end:v,side:g,target:f,rotation:z,guide:E,contact:L}){let P=R.worldPos[`leg${g}`],T=vt(R,{end:v,target:f,rotation:z,bendToward:A(P,E)});if(!T.ok)throw new RangeError(`Cannot reach ${v} from this hip height`);return L&&k.push(L),T}let y=h(s),M=h(l);return{pos:c,hips:[...o],contacts:k,legL:J(y.upper),kneeL:J(y.mid),footL:J(y.end),legR:J(M.upper),kneeR:J(M.mid),footR:J(M.end)}}function J([t,e,n]){let r=o=>Number(o.toFixed(3))||0;return[r(t),r(e),r(n)]}var G=["R","L"],Q=t=>t==="R"?-1:1,ee=.19,N=[{R:[.25,-.36],L:[.28,.46]},{R:[.13,.32],L:[.55,.04]},{R:[.41,.37],L:[.39,-.36]},{R:[.055,-.28],L:[.18,.16]},{R:[.43,.23],L:[.43,.23]},{R:[.16,.43],L:[.075,-.53]},{R:[.53,-.13],L:[.07,.49]}];function mt(t,e,n,r,o,i){return{...Ot({footL:{x:.23,yaw:12},footR:{x:-.23,yaw:-12},x:t,z:n,bend:e,hips:[2,o,i*.3]}),spine:[r,-o*.8,i],neck:[-r/7,-o*1.1,-i*.57],arm:[-10,0,50],elbow:[-32,0,0]}}var Dt={id:"groove",name:"Side to side",curve:"smooth",view:"front",beat:.43,focus:["legs"],poses:[mt(0,20,-.025,0,0,0),mt(-.085,44,-.058,7,-9,9),mt(0,20,-.025,0,0,0),mt(.085,44,-.058,7,9,-9)]},ne=-Lt[1];function gt(t,e){t=Math.max(.035,t),e=Math.min(.55,Math.max(-.55,e));let n=.56/Math.max(.56,Math.hypot(t,e));return[t*n,e*n]}function xt(t,e,n,r=0,o=0){return gt(t[0]+(e[0]-t[0])*n+r,t[1]+(e[1]-t[1])*n+o)}function $t(t,e,n){return{R:xt(t.R,e.R,n),L:xt(t.L,e.L,n)}}function qt(t,e){let n=e*Math.PI*2,r=(1-Math.cos(n))/2,o=.14*Math.sin(n)**2,i=.09*Math.sin(n);return{R:xt(t.R,t.L,r,o,i),L:xt(t.L,t.R,r,o,-i)}}function Mt(t,e,[n,r]){let[o,i,a]=t.fk.worldPos[`arm${e}`];return[o+Q(e)*n,i+r,a+ee]}function Bt(t,e,n){let r={},o={...e.quats};for(let s of G){let[l,p,c]=e.fk.worldPos[`arm${s}`],u=Ct(e.fk,{end:`hand${s}`,target:Mt(e,s,n[s]),along:ne,bendToward:[l+Q(s)*.45,p-.68,c-.24]});if(!u.ok)throw new RangeError("Hand outside reach");Object.assign(r,u.angles),delete o[`arm${s}`],delete o[`elbow${s}`],delete o[`hand${s}`]}let{posOffsets:i,rootOffset:a}=e;return t.evaluateFK({quats:o,rotDeg:t.expandPose(r).rotDeg,posOffsets:i,rootOffset:a})}var bt={base:"sandstone",bgTop:"transparent",bgBottom:"transparent",grid:"transparent",axis:"transparent",torso:"#f14d70",head:"#ffc354",pelvis:"#522e6d",waist:"#391942",outline:"#321632",nearSide:"#ffc474",nearLower:"#ffce89",farSide:"#e68853",farLower:"#ffa95c",accentNear:"#9051b8",accentNearLower:"#b296ef",accentFar:"#61316d",accentFarLower:"#8a4b9b",mat:"rgba(126,65,136,.10)",matBorder:"transparent",joint:"#3e2549",chair:"#d3b7dc"},Xt=()=>matchMedia("(prefers-reduced-motion: reduce)");function Yt(t,e,n){let r=!1,o=!1,i=0,a=0;function s(){o&&r&&!document.hidden&&!n?.aborted?a||(a=requestAnimationFrame(l)):(cancelAnimationFrame(a),a=i=0)}function l(c){a=0,i&&e(Math.min(.08,(c-i)/1e3)),i=c,s()}let p=new IntersectionObserver(([c])=>{r=c.isIntersecting,s()});return p.observe(t),document.addEventListener("visibilitychange",s,{signal:n}),n?.addEventListener("abort",()=>{p.disconnect(),s()}),c=>{o=c,s()}}function _t(t,e,n){let r=Math.min(2,window.devicePixelRatio||1),o=Math.round(e*r),i=Math.round(n*r);(t.width!==o||t.height!==i)&&(t.width=o,t.height=i);let a=t.getContext("2d");return a.clearRect(0,0,o,i),a}function Gt(t,e,n){let r=0,o;function i(a){r=Math.round(a)%360,r<-180&&(r+=360),r>180&&(r-=360),t.setAttribute("aria-valuenow",String(r)),t.setAttribute("aria-valuetext",r?r+" degrees":"Original angle"),e(r,!!o)}return t.onpointerdown=a=>{!a.isPrimary||a.button!==0||o||(t.setPointerCapture(a.pointerId),o={pointer:a.pointerId,x:a.clientX,initial:r})},t.onpointermove=a=>{o?.pointer===a.pointerId&&i(o.initial+(o.x-a.clientX)*330/t.clientWidth)},t.onlostpointercapture=a=>{o?.pointer===a.pointerId&&(o=void 0,n?.())},t.onkeydown=a=>{let s={ArrowLeft:r-15,ArrowRight:r+15,ArrowDown:r-15,ArrowUp:r+15,Home:0,End:180,PageUp:r+90,PageDown:r-90};Object.prototype.hasOwnProperty.call(s,a.key)&&(a.preventDefault(),i(s[a.key]))},i}var oe={...bt,torso:"#3ac8ae",pelvis:"#254355",accentNear:"#37758e",accentNearLower:"#58a7bb",accentFar:"#214867",accentFarLower:"#315f7d"},re={...bt,torso:"#ad89ff",pelvis:"#5d244b",accentNear:"#db4776",accentNearLower:"#ff7395",accentFar:"#a03265",accentFarLower:"#c6446d"},V=420;function kt(t,e){return t.createCamera({width:V,height:V,view:"front",angles:{azimDeg:e,elevDeg:0},bounds:{min:[-.88,0,-.16],max:[.88,2.01,.2],center:[0,1,.02]}})}function Vt(t,e,n){let r,o,i,a,s={};function l(p,c,u,x,m,R,k,h,y){let M=m/V,v=c.project([0,0,0]),g=u-v.x*M,f=x-v.y*M;p.save(),p.fillStyle=k,p.beginPath(),p.ellipse(u,x,m*.255,m*.055,0,0,2*Math.PI),p.fill(),p.translate(g,f),p.scale(M,M);let z=Bt(e,h,y);if(e.roundLook.render(p,{camera:c,fk:z,frame:{...h,fk:z},move:n.move,width:V,height:V,dpr:1,focus:h.focus,seated:!1,planted:h.planted,palette:R,face:null}),p.restore(),c===o)for(let E of G){let L=c.project(Mt(h,E,y[E])),P=c.forward[0]/L.depth,T=c.right[0]-(L.x-V/2)*P/L.scale;s[E]={x:g+L.x*M,y:f+L.y*M,scale:L.scale*M,horizontal:T,vertical:(L.y-V/2)*P/L.scale,direction:T<0?-1:1,perspective:P}}}return function(c,u,x){r!==x&&(r=x,o=kt(e,r),i=kt(e,r-18),a=kt(e,r+18));let m=t.clientWidth,R=t.clientHeight;if(!m||!R)return;let k=_t(t,m,R);k.save(),k.scale(t.width/m,t.height/R);let h=Math.min(R,m*.85),y=Math.min(R*.71,m*.4),M=Math.min(m*.323,R*.56),v=R*.88-(h-y)*.46,g=f=>n.sampleAt(Math.max(0,c-f)%n.duration);return l(k,i,m/2-M,v,y,oe,"#a0ebd8",g(.105),u(.105)),l(k,a,m/2+M,v,y,re,"#cfbaff",g(.21),u(.21)),l(k,o,m/2,R*.88,h,bt,"#ffb9ca",g(0),u(0)),k.restore(),s}}function jt(t,e,n,r){let o=n/e.scale,i=r/e.scale,a=e.direction*(e.horizontal-o*e.perspective),s=e.direction*o/Math.max(.25,a);return[Q(t)*s,-i-s*(e.vertical+i*e.perspective)]}var Wt=`:host {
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
canvas { display: block; width: 100%; height: 100%; cursor: grab; touch-action: pan-y pinch-zoom }
canvas:active { cursor: grabbing }
canvas:focus-visible { outline: 2px dashed currentColor; outline-offset: -3px }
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
`;var Zt=.22;function se(t){return`<button type="button" class="hand" data-side="${t}" aria-label="Move the hand on your ${t==="R"?"left":"right"}"
    aria-describedby="help" title="Drag, tap or use the arrow keys"></button>`}var ae=`
<div class="crew" role="group" aria-label="Pose the middle dancer">
  <p id="help" class="sr">Drag a hand or use the arrow keys. Press Enter to try another position. Home resets this hand.</p>
  <div class="scene">
    <canvas tabindex="0" role="slider" aria-label="Turn the dancers with the arrow keys"
      aria-valuemin="-180" aria-valuemax="180" aria-valuenow="0"></canvas>
    ${G.map(se).join("")}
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
</div>`;function Ut(t,e){let n=t.shadowRoot??t.attachShadow({mode:"open"});n.innerHTML="<style>"+Wt+"</style>"+ae;let r=new AbortController,{signal:o}=r,i=Xt(),a=n.querySelector(".crew"),s=n.querySelector(".play"),l=n.querySelector("[role=status]"),p=Array.from(n.querySelectorAll(".hand")),c=n.querySelector("canvas"),u=e.solveMove(e.normalizeMove(Dt)),x=Vt(c,e,u),m=N[0],R=0,k=0,h=!1,y,M=0,v=0,g,f,z=0,E=Gt(c,b=>{z=b,P()});function L(b=0){let d=qt(m,Math.max(0,k-R-b)/u.duration);return y?$t(y,d,1-(1-M/Zt)**3):d}function P(){if(g=x(k,L,z),!(!g||h))for(let[b,d]of G.entries()){let{x:S,y:j}=g[d];p[b].setAttribute("aria-label","Move the hand on your "+tt(d)),p[b].style.transform=`translate(${S}px, ${j}px)`}}let T=Yt(c,b=>{h&&(k+=b),y&&(M+=b)>=Zt&&(y=void 0),P(),!h&&!y&&T(!1)},o);function C(b){h=b,a.classList.toggle("playing",h),s.setAttribute("aria-label",h?"Pause":"Dance");for(let d of p)d.disabled=h;P(),T(h||!!y)}function q(b,d=!1){y=d&&!i.matches?L():void 0,m=b,R=k,M=0,P(),T(h||!!y)}function tt(b){let d=g&&g.R.x>g.L.x?"L":"R";return b===d?"left":"right"}function et(b){let[d,S]=m[b];l.textContent=(tt(b)==="left"?"Left":"Right")+" hand, "+Math.round(d*100)+" cm out, "+Math.round(Math.abs(S)*100)+(S<0?" cm down":" cm up")}function B(b,d,S){q({...L(),[b]:d},S),f||et(b)}for(let[b,d]of G.entries()){let S=p[b],j=!1;S.onpointerdown=w=>{!g||!w.isPrimary||w.button!==0||h||f||(j=!1,S.setPointerCapture(w.pointerId),f={id:w.pointerId,x:w.clientX,y:w.clientY,from:L()[d],grip:g[d],moved:!1})},S.onpointermove=w=>{if(!f||f.id!==w.pointerId)return;let X=w.clientX-f.x,Y=w.clientY-f.y;if(!f.moved&&Math.hypot(X,Y)<3)return;f.moved=!0;let[nt,W]=jt(d,f.grip,X,Y);B(d,gt(f.from[0]+nt,f.from[1]+W),!1)},S.onlostpointercapture=w=>{f?.id===w.pointerId&&(j=f.moved,f.moved&&et(d),f=void 0)},S.onclick=w=>{if(w.detail&&j){j=!1;return}let[X,Y]=m[d],nt=N.findIndex(W=>Math.hypot(W[d][0]-X,W[d][1]-Y)<.05);B(d,N[(nt+1)%N.length][d],!0)},S.onkeydown=w=>{if(w.key==="Home"){w.preventDefault(),B(d,N[0][d],!0);return}let X=+(w.key==="ArrowRight")-+(w.key==="ArrowLeft"),Y=+(w.key==="ArrowUp")-+(w.key==="ArrowDown");if(!X&&!Y)return;w.preventDefault();let[nt,W]=L()[d],Pt=w.shiftKey?.1:.04;B(d,gt(nt+X*Q(d)*(g?.[d].direction??1)*Pt,W+Y*Pt),!1)}}s.onclick=()=>{f||C(!h)},n.querySelector(".shuffle").onclick=()=>{f||(v=(v+1+Math.floor(Math.random()*(N.length-1)))%N.length,q(N[v],!0),l.textContent="New pose")},n.querySelector(".reset").onclick=()=>{f||(C(!1),k=R=v=0,E(0),q(N[0]),l.textContent="Dance reset")},i.addEventListener("change",()=>{i.matches&&(y=void 0,C(!1))},{signal:o});let ct=new ResizeObserver(P);return ct.observe(c),P(),()=>{r.abort(),ct.disconnect(),n.replaceChildren()}}for(let t of document.querySelectorAll("[data-dance]"))Ut(t,Posable);})();
