import{A as e,C as t,D as n,F as r,M as i,N as a,O as o,S as s,c,g as l,i as u,j as d,k as f,m as p,n as m,o as h,r as g,v as _,w as v,y}from"../chunks/B2TdH0e4.js";var b=class{cols;rows;mat;constructor(e,t){this.cols=e,this.rows=t,this.mat=Array.from({length:t},()=>Array(e).fill(` `))}set(e,t,n){e<0||e>=this.cols||t<0||t>=this.rows||(this.mat[t][e]=n)}clear(){for(let e of this.mat)e.fill(` `)}toString(){return this.mat.map(e=>e.join(``)).join(`
`)}},x={"*":`fg-snow`,".":`bg-snow`,"|":`bark`},S=e=>{let t=0,n;for(let r of e.split(`
`)){let e=r.replace(/[\s*.]/g,``);e.length>0&&/^['T]+$/.test(e)&&(n=[t,t+r.length]),t+=r.length+1}return n},C=e=>x[e]||(/\s/.test(e)?``:`tree-main`),w=e=>{let t=[],n=S(e);for(let r=0;r<e.length;r++){let i=e[r],a=n!==void 0&&r>=n[0]&&r<n[1]&&i!==`*`&&i!==`.`&&!/\s/.test(i)?`bark`:C(i),o=t[t.length-1];o&&o.className===a?o.text+=i:t.push({text:i,className:a})}return t},T=e=>e.replaceAll(`&`,`&amp;`).replaceAll(`<`,`&lt;`).replaceAll(`>`,`&gt;`),E=e=>w(e).map(({text:e,className:t})=>t?`<span class="${t}">${T(e)}</span>`:`<span>${T(e)}</span>`).join(``);function D(e,t,n){return Math.ceil(e*t*n)}var O=class{right;down;random;char;cols;rows;xs;ys;density;n;constructor(e,t=80,n=40,r,i,a,o=Math.random){this.right=i,this.down=a,this.random=o,this.char=e,this.density=r,this.right=i,this.down=a,this.cols=this.rows=this.n=0,this.xs=this.ys=new Uint8Array,this.resize(t,n)}transition(e=this.random){for(let t=0;t<this.n;t++)this.xs[t]=(this.xs[t]+ +(e()<=this.right))%this.cols,this.ys[t]=(this.ys[t]+ +(e()<=this.down))%this.rows}populateFrom(e,t=this.cols,n=this.rows,r=this.random){for(let i=e;i<this.n;i++){let e=Math.floor(r()*t),a=Math.floor(r()*n);this.xs[i]=e,this.ys[i]=a}}resize(e,t,n=this.random){let r=this.n,i=this.cols,a=this.rows,o=D(e,t,this.density),s=new Uint8Array(o),c=new Uint8Array(o),l=0;for(let n=0;n<r&&l<o;n++)this.xs[n]<e&&this.ys[n]<t&&(s[l]=this.xs[n],c[l]=this.ys[n],l++);if(this.xs=s,this.ys=c,this.cols=e,this.rows=t,this.n=o,l>=o)return;let u=Math.min(i,e),d=Math.min(a,t);if(e<i||t<a){this.populateFrom(l,e,t,n);return}let f=e-u,p=t-d,m=f*t,h=m+u*p;for(let e=l;e<o;e++)m>0&&n()*h<m?(s[e]=u+Math.floor(n()*f),c[e]=Math.floor(n()*t)):(s[e]=Math.floor(n()*u),c[e]=d+Math.floor(n()*p))}draw(e){e??=new b(this.cols,this.rows);for(let t=0;t<this.n;t++)e.set(this.xs[t],this.ys[t],this.char)}},k=`
                jL
               ,@@,
              _@@@@,
             ,@@@@@@,
            J@@@@@@@@L
             ,@@@@@@.
           _g@@@@@@@@g_
           "f@@@@@@@@@f"\`
          _g@@@@@@@@@@@,
        _g@@@@@@@@@@@@@@g,
       ^"\`,@@@@@@@@@@@@g'T^
         g@@@@@@@@@@@@@@g
       ,@@@@@@@@@@@@@@@@@@.
         .@@@@@@@@@@@@@@.
      .g@@@@@@@@@@@@@@@@@@g.
     '""""TTTTT||||TTTTT""""\`
               ||||
               ||||
               ||||
               'TT'
`,A=l(`<main class="svelte-1uha8ag"><h1>Happy holidays from Philadelphia, PA!</h1> <figure style="max-width:80vw; max-height: 80vh;"><pre role="img" aria-label="ASCII art of a pine tree amid falling snow." class="svelte-1uha8ag"></pre></figure></main>`);function j(l,x){a(x,!0);let S=e=>Math.max(1,Math.floor(e*.8)),C=k.replaceAll(`\r
`,`
`).split(`
`);for(;C.length>0&&C[0].trim()===``;)C.shift();for(;C.length>0&&C[C.length-1].trim()===``;)C.pop();let w=Math.max(...C.map(e=>e.length)),T=e(80),D=e(t(40)),j=t(new O(`.`,80,S(40),.05,.3,.7)),M=t(new O(`*`,80,40,.01,.1,.3)),N=d(()=>new b(v(T),v(D))),P,F=()=>{let e=Math.max(0,Math.floor((v(T)-w)/2)),t=Math.floor(v(D)*.1),n=Math.max(0,v(D)-C.length-t);for(let t=0;t<C.length;t++){let r=C[t];for(let i=0;i<r.length;i++)r[i]!==` `&&v(N).set(e+i,n+t,r[i])}},I=()=>(v(N).clear(),j.draw(v(N)),F(),M.draw(v(N)),E(v(N).toString())),L=e(t(I()));c(()=>{let e=()=>{let e=document.documentElement,t=getComputedStyle(e),n=parseFloat(t.fontSize)||16,r=e.clientWidth,i=e.clientHeight,a=Math.max(1,Math.floor(i*.8/n)),o=Math.max(1,Math.floor(r*.8*2/n));if(o===v(T)&&a===v(D))return;let s=S(a);j.resize(o,s),M.resize(o,a),f(T,o,!0),f(D,a,!0),f(L,I(),!0)},t=new ResizeObserver(e);t.observe(P),e();let n=setInterval(()=>{j.transition(),M.transition(),f(L,I(),!0)},300);return()=>{t.disconnect(),clearInterval(n)}});var R=A();u(`1uha8ag`,e=>{n(()=>{_.title=`Happy Holidays!`})});var z=s(y(R),2),B=y(z);h(B,()=>v(L),!0),r(B),r(z),m(z,e=>P=e,()=>P),r(R),o(()=>g(B,`data-w`,j.cols)),p(l,R),i()}export{j as component};