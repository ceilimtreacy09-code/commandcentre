/* The painted backdrop, shared by every page: the fjord (Glass) and the four other looks.
   Taken from the Command Centre Athlete OS so both projects show the same scene. Drawn in code, no image files.
   window.CCScene.build(getLook, isQuiet) draws it; look.js decides which look is on. */
window.CCScene=(()=>{
let look='glass',quiet=()=>false;const still=matchMedia('(prefers-reduced-motion:reduce)');
/* ---------- the painted scene: one inline SVG, five looks ---------- */
function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function paintScene(){
  const R=rng(11), W=1440, H=900, f=v=>v.toFixed(1);
  // a ridge line through control points, roughened with layered noise
  function ridge(pts,amp,step=6,seed=1){
    const r=rng(seed), ph=[r()*9,r()*9,r()*9,r()*9], out=[];
    for(let x=pts[0][0];x<=pts[pts.length-1][0];x+=step){
      let i=0;while(i<pts.length-2&&x>pts[i+1][0])i++;
      const a=pts[i],b=pts[i+1];let t=(x-a[0])/(b[0]-a[0]);t=t*t*(3-2*t);
      const n=Math.sin(x/61+ph[0])*.5+Math.sin(x/27+ph[1])*.3+Math.sin(x/11+ph[2])*.16+(r()-.5)*.35;
      out.push([x,a[1]+(b[1]-a[1])*t+n*amp]);
    }
    return out;
  }
  const area=(p,base)=>'M'+p.map(q=>f(q[0])+' '+f(q[1])).join('L')+`L${p[p.length-1][0]} ${base}L${p[0][0]} ${base}Z`;
  // one spruce, drawn as ragged tiers
  function spruce(x,y,h){
    const w=h*(.17+R()*.06), n=h>50?9:h>22?6:4;let L='',Rr='';
    for(let i=1;i<=n;i++){
      const t=i/n, yy=y-h+h*.94*t, ww=w*Math.pow(t,.85)*(.8+R()*.4);
      L+=`L${f(x-ww)} ${f(yy)}L${f(x-ww*.42)} ${f(yy-h*.025)}`;
      Rr=`L${f(x+ww*.42)} ${f(yy-h*.025)}L${f(x+ww*(.85+R()*.3))} ${f(yy)}`+Rr;
    }
    return `M${f(x)} ${f(y-h)}${L}L${f(x-h*.012)} ${f(y)}L${f(x+h*.012)} ${f(y)}${Rr}Z`;
  }
  // trees scattered below a ridge, between two depths
  function wood(line,n,h0,h1,d0,d1){
    let s='';const a=[];
    for(let i=0;i<n;i++){const p=line[R()*line.length|0], d=d0+R()*(d1-d0);a.push([p[0]+R()*6-3,p[1]+d,h0+(h1-h0)*R()])}
    a.sort((p,q)=>p[1]-q[1]).forEach(q=>s+=spruce(...q));return s;
  }
  // topographic rings, shared by Editorial and Night
  function topo(cx,cy,n,gap,seed){
    const r=rng(seed), k=[2,3,5,7].map(m=>[m,r()*6.3,.05+r()*.09/m*2]);let s='';
    for(let i=1;i<=n;i++){
      const p=[];for(let a=0;a<360;a+=5){const t=a*Math.PI/180;let q=i*gap;k.forEach(([m,o,g])=>q*=1+g*Math.sin(m*t+o+i*.07));p.push(f(cx+q*1.5*Math.cos(t))+' '+f(cy+q*Math.sin(t)))}
      s+='M'+p.join('L')+'Z';
    }
    return s;
  }
  const far1=ridge([[0,372],[180,392],[330,356],[520,398],[700,372],[860,392],[1020,360],[1440,340]],9,8,3),
    far2=ridge([[0,392],[210,372],[420,418],[640,430],[760,398],[900,384],[1100,410],[1440,390]],10,7,5),
    far3=ridge([[0,408],[150,392],[330,430],[520,466],[640,480],[780,440],[960,414],[1200,440],[1440,430]],9,6,8),
    big=ridge([[770,532],[860,492],[960,452],[1050,384],[1120,300],[1185,238],[1240,176],[1310,150],[1370,96],[1446,60]],13,4,21),
    slope=ridge([[0,398],[90,436],[190,470],[300,508],[400,560],[500,640],[600,730],[690,800],[790,880],[830,905]],8,4,31),
    fore=ridge([[0,592],[90,640],[180,668],[290,706],[380,768],[470,826],[560,868],[640,905]],6,4,44);
  const shore='M770 534C850 560 930 574 1010 600C1130 634 1290 664 1440 688';
  // the lit rock face: hangs off the ridge, ends in ragged buttresses
  const q=rng(77), top=big.filter(p=>p[0]>1128), low=[];
  for(let x=1446;x>1128;x-=7){const k=(x-1128)/318, y=big[Math.min(big.length-1,Math.round((x-770)/4))][1];low.push([x,y+18+k*150*(.62+.38*Math.sin(x/19)+.2*Math.sin(x/7.3))+q()*22])}
  const cliffs='M'+[...top.map(p=>[p[0],p[1]+3]),...low].map(p=>f(p[0])+' '+f(p[1])).join('L')+'Z';
  let clefts='';for(let i=0;i<46;i++){const x=1140+q()*300,y=big[Math.min(big.length-1,Math.round((x-770)/4))][1]+8+q()*40,h=30+q()*110*(x-1100)/340;clefts+=`M${f(x)} ${f(y)}l${f(q()*8-2)} ${f(h*.4)}l${f(q()*8-6)} ${f(h*.6)}l${f(-3-q()*6)} ${f(-h*.5)}Z`}
  let rim='M'+top.map(p=>f(p[0])+' '+f(p[1]+2)).join('L');
  let grass='';for(let i=0;i<620;i++){const p=fore[R()*fore.length|0],y=p[1]+4+Math.pow(R(),1.3)*220,h=5+(y-590)/34;grass+=`M${f(p[0])} ${f(y)}q${f(R()*4-2)} ${f(-h*.6)} ${f(R()*8-4)} ${f(-h)}`}
  let rocks='';for(let i=0;i<34;i++){const x=R()*150-10+(i%3?0:R()*420),y=770+x*.22+R()*120,s=6+R()*20;rocks+=`M${f(x-s)} ${f(y)}l${f(s*.4)} ${f(-s*.6)}l${f(s*.7)} ${f(-s*.12)}l${f(s*.7)} ${f(s*.4)}l${f(s*.12)} ${f(s*.4)}Z`}
  let stars='';for(let i=0;i<130;i++)stars+=`<circle cx="${f(R()*W)}" cy="${f(R()*620)}" r="${f(.4+R()*.9)}" opacity="${f(.15+R()*.6)}"/>`;
  let lanes='';for(let i=0;i<9;i++)lanes+=`M-60 ${f(980-i*46)}H${860+i*6}A${f(330+i*46)} ${f(330+i*46)} 0 0 0 ${860+i*6} ${f(320-i*46)}H-60`;
  const lg=(id,v,s)=>`<linearGradient id="${id}" x1="0" y1="0" x2="${v?0:1}" y2="${v?1:0}">${s.map(([o,c,a=1])=>`<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
  const rg=(id,s,x='.5',y='.5')=>`<radialGradient id="${id}" cx="${x}" cy="${y}" r=".5">${s.map(([o,c,a=1])=>`<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;
  // lit surface: noise -> light -> multiplied into the shape
  const lit=(id,fx,fy,oct,scale,az,k,seed)=>`<filter id="${id}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${fx} ${fy}" numOctaves="${oct}" seed="${seed}" result="n"/><feDiffuseLighting in="n" surfaceScale="${scale}" diffuseConstant="${k}" lighting-color="#fff" result="l"><feDistantLight azimuth="${az}" elevation="52"/></feDiffuseLighting><feBlend in="SourceGraphic" in2="l" mode="multiply" result="m"/><feComposite in="m" in2="SourceGraphic" operator="in"/></filter>`;
  const cloud=(id,fx,fy,seed,a,b)=>`<filter id="${id}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${fx} ${fy}" numOctaves="4" seed="${seed}"/><feColorMatrix values="0 0 0 0 .93  0 0 0 0 .92  0 0 0 0 .87  ${a} 0 0 0 ${b}"/><feComposite in2="SourceGraphic" operator="in"/><feGaussianBlur stdDeviation="2.2"/></filter>`;
  document.getElementById('fj').innerHTML=`<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>
  ${lg('sky',1,[[0,'#455f60'],[.16,'#6d7b74'],[.3,'#a4978a'],[.4,'#d9ad8a'],[.47,'#efcfa8'],[.52,'#e3d3bb']])}
  ${lg('h1',1,[[0,'#8fa39d'],[1,'#c9cdbf']])}${lg('h2',1,[[0,'#6d8e8b'],[1,'#b4c2b8']])}${lg('h3',1,[[0,'#4a7472'],[1,'#94aea6']])}
  ${lg('wat',1,[[0,'#d9d2c0'],[.1,'#a9bdb5'],[.3,'#4f8885'],[.62,'#17595b'],[1,'#07393d']])}
  ${lg('mtn',1,[[0,'#6b6a48'],[.35,'#3f5f3c'],[.7,'#1f4a38'],[1,'#12382f']])}
  ${lg('clf',1,[[0,'#f0a265'],[.5,'#c06f43'],[1,'#77553f']])}
  ${lg('slp',1,[[0,'#3f6156'],[.4,'#1d4438'],[1,'#0c2a22']])}
  ${lg('gra',1,[[0,'#94934a'],[.3,'#66732f'],[1,'#2c3b1a']])}
  ${lg('pth',1,[[0,'#d9c4a0'],[1,'#8c7a60']])}
  ${lg('shade',1,[[0,'#0d211f',.5],[.24,'#0d211f',.1],[.6,'#0d211f',0],[1,'#071a18',.34]])}
  ${rg('sun',[[0,'#ffe3b5',.95],[.3,'#ffc98f',.5],[1,'#ffb877',0]])}
  ${rg('mist',[[0,'#f0ebdd',.85],[.5,'#e4e4d8',.35],[1,'#e4e4d8',0]])}
  ${rg('ref',[[0,'#e98d4d',.6],[1,'#e98d4d',0]])}
  ${lg('mk',1,[[0,'#fff',0],[.5,'#fff'],[1,'#fff',0]])}
  ${lit('crag','.05','.011',5,9,190,1.42,4)}${lit('rock','.03','.034',5,5,215,1.4,4)}${lit('leaf','.07','.05',4,3.4,225,1.36,9)}${lit('turf','.11','.13',3,2.2,235,1.36,17)}
  ${lit('wave','.004','.09',3,2.6,90,1.28,23)}
  ${cloud('cl1','.0045','.02',7,2.6,-.98)}${cloud('cl2','.006','.028',19,2.4,-.95)}
  <filter id="b3" x="-.3" y="-1" width="1.6" height="3"><feGaussianBlur stdDeviation="3"/></filter><filter id="b14" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="14"/></filter>
  <filter id="grain" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 .1  0 0 0 0 .09  0 0 0 0 .07  0 0 0 .5 -.2"/></filter>
  ${lg('cs',1,[[0,'#e9dfcd'],[.5,'#f3ead9'],[1,'#d9d5bf']])}${lg('cd1',1,[[0,'#cfccb0'],[1,'#bfc0a2']])}${lg('cd2',1,[[0,'#b4bb9d'],[1,'#a2ad8f']])}${lg('cd3',1,[[0,'#d8c6a4'],[1,'#c6b18c']])}${lg('cd4',1,[[0,'#99a688'],[1,'#87977a']])}
  ${rg('blu',[[0,'#1f5bff',.42],[.5,'#1238c8',.14],[1,'#0a1e80',0]])}${rg('acd',[[0,'#d9ff1f',.17],[1,'#d9ff1f',0]])}
  <clipPath id="cw"><path d="M600 472C668 470 745 505 775 534C850 560 930 574 1010 600C1130 634 1290 664 1440 688V900H380V620C450 540 560 520 600 472Z"/></clipPath>
  <clipPath id="cm"><path d="${'M'+big.map(q=>f(q[0])+' '+f(q[1]+14)).join('L')}V688C1290 664 1130 634 1010 600C930 574 850 560 770 534Z"/></clipPath><mask id="m1"><rect y="250" width="${W}" height="150" fill="url(#mk)"/></mask><mask id="m2"><rect y="440" width="${W}" height="190" fill="url(#mk)"/></mask>
  </defs>
  <g class="sc glass">
    <rect width="${W}" height="${H}" fill="url(#sky)"/>
    <g mask="url(#m1)" opacity=".3"><rect y="240" width="${W}" height="170" fill="#fff" filter="url(#cl1)"/></g>
    <ellipse cx="560" cy="396" rx="520" ry="210" fill="url(#sun)"/>
    <path d="${area(far1,520)}" fill="url(#h1)"/><ellipse cx="500" cy="440" rx="620" ry="46" fill="url(#mist)"/>
    <path d="${area(far2,560)}" fill="url(#h2)"/><ellipse cx="760" cy="462" rx="460" ry="40" fill="url(#mist)"/>
    <path d="${area(far3,620)}" fill="url(#h3)"/>
    <path d="${wood(far3,420,5,10,0,46)}" fill="#3e6a66" opacity=".45"/>
    <ellipse cx="620" cy="496" rx="420" ry="34" fill="url(#mist)"/>
    <g clip-path="url(#cw)"><rect x="370" y="466" width="1076" height="430" fill="url(#wat)" filter="url(#wave)"/>
      <path d="M790 540C930 590 1130 640 1460 700V800C1200 742 960 650 790 556Z" fill="#0c3a33" opacity=".55" filter="url(#b14)"/>
      <ellipse cx="1290" cy="800" rx="190" ry="70" fill="url(#ref)" opacity=".7"/>
      <ellipse cx="640" cy="540" rx="120" ry="46" fill="#f1e2c6" opacity=".5" filter="url(#b14)"/>
      <path d="M600 520h150M640 548h190M690 590h150M720 640h210M700 700h120M820 730h190M960 790h230M760 830h160" stroke="#eef0e2" stroke-width="1.4" opacity=".32" filter="url(#b3)"/></g>
    <path d="${'M'+big.map(q=>f(q[0])+' '+f(q[1])).join('L')}V688C1290 664 1130 634 1010 600C930 574 850 560 770 534Z" fill="url(#mtn)" filter="url(#rock)"/>
    <path d="${cliffs}" fill="url(#clf)" filter="url(#crag)"/><path d="${clefts}" fill="#3b2a24" opacity=".5"/><path d="${rim}" fill="none" stroke="#ffd09a" stroke-width="2" opacity=".55"/>
    <path d="${wood(big.filter(p=>p[0]<1130),260,9,17,4,70)}" fill="#2c5442" opacity=".9" clip-path="url(#cm)"/>
    <path d="${wood(big.filter(p=>p[0]>900),620,12,24,190,470).replace(/^$/,'M0 0')}" fill="#1c4636" opacity=".85" clip-path="url(#cm)"/>
    <path d="${shore}" stroke="#d6d8c4" stroke-width="2.4" fill="none" opacity=".35"/>
    <g mask="url(#m2)"><ellipse cx="1190" cy="530" rx="430" ry="130" fill="url(#mist)" filter="url(#cl2)"/></g>
    <ellipse cx="1210" cy="428" rx="330" ry="34" fill="url(#mist)" opacity=".75" transform="rotate(-13 1210 428)"/>
    <path d="${area(slope,900)}" fill="url(#slp)" filter="url(#leaf)"/>
    <path d="M600 474C560 522 450 542 380 622" stroke="#e8e2cc" stroke-width="3" fill="none" opacity=".3" filter="url(#b3)"/><path d="${wood(slope,520,16,34,2,120)}" fill="#1f4a3c"/>
    <g mask="url(#m2)"><ellipse cx="250" cy="530" rx="400" ry="130" fill="url(#mist)" filter="url(#cl1)"/></g>
    <ellipse cx="190" cy="560" rx="300" ry="40" fill="url(#mist)" opacity=".7" transform="rotate(20 190 560)"/>
    <path d="${wood(slope,300,30,60,120,300)}" fill="#12342a"/>
    <path d="${area(fore,900)}" fill="url(#gra)" filter="url(#turf)"/>
    <path d="${grass}" stroke="#b9b45e" stroke-width="1.3" fill="none" opacity=".5"/>
    <path d="M262 712C270 742 316 764 288 796C262 826 210 838 232 905H330C300 850 338 822 342 794C346 758 292 746 276 712Z" fill="url(#pth)" filter="url(#turf)"/>
    <path d="${rocks}" fill="#8b8a7c" filter="url(#rock)"/>
    <path d="${[[18,640,150],[58,662,190],[104,664,118],[468,846,74],[506,868,96],[548,884,70]].map(a=>spruce(...a)).join('')}" fill="#0d271f"/>
    <g transform="translate(268 668)" stroke-linecap="round" stroke-linejoin="round" fill="none"><ellipse cx="6" cy="48" rx="15" ry="3" fill="#1d2410" opacity=".5"/>
      <path d="M0 24L-4 34L-1 46M1 24L7 33L2 40" stroke="#c99a78" stroke-width="3.4"/><path d="M-3 22L-3 27M3 22L5 28" stroke="#15191a" stroke-width="5"/>
      <path d="M0 4V20" stroke="#26383e" stroke-width="9"/><path d="M-5 5L-9 13L-5 18M5 5L10 12L8 17" stroke="#c99a78" stroke-width="2.8"/>
      <circle cx="1" cy="-5" r="4.4" fill="#3a2a20"/><path d="M-2 47h5M1 41h5" stroke="#f47f4c" stroke-width="2.6"/></g>
    <rect width="${W}" height="${H}" fill="url(#shade)"/>
  </g>
  <g class="sc calm"><rect width="${W}" height="${H}" fill="url(#cs)"/><circle cx="1010" cy="250" r="118" fill="#fbf4e6" opacity=".9"/><circle cx="1010" cy="250" r="190" fill="#fbf4e6" opacity=".35"/>
    <path d="M0 430C260 350 480 430 720 400S1200 300 1440 380V900H0Z" fill="url(#cd1)"/><path d="M0 560C200 470 460 540 700 560S1160 430 1440 520V900H0Z" fill="url(#cd2)"/>
    <path d="M0 640C330 620 520 720 800 680S1220 600 1440 650V900H0Z" fill="url(#cd3)"/><path d="M0 800C260 720 560 800 860 810S1280 740 1440 770V900H0Z" fill="url(#cd4)"/>
    <path d="M0 640C330 620 520 720 800 680S1220 600 1440 650M0 660C330 640 520 740 800 700S1220 620 1440 670M0 682C330 662 520 762 800 722S1220 642 1440 692" stroke="#fff6e2" stroke-width="1.4" fill="none" opacity=".45"/></g>
  <g class="sc editorial"><rect width="${W}" height="${H}" fill="#f5f1e8"/><path d="${topo(1090,300,17,38,5)}" fill="none" stroke="#16130f" stroke-width=".8" opacity=".17"/><path d="${topo(120,860,9,34,12)}" fill="none" stroke="#16130f" stroke-width=".8" opacity=".12"/><rect width="${W}" height="${H}" filter="url(#grain)" opacity=".28"/></g>
  <g class="sc night"><rect width="${W}" height="${H}" fill="#000"/><g fill="#fff">${stars}</g><ellipse cx="760" cy="930" rx="980" ry="330" fill="url(#blu)"/><path d="${topo(1130,820,20,32,9)}" fill="none" stroke="#3c78ff" stroke-width=".8" opacity=".26"/></g>
  <g class="sc kinetic"><rect width="${W}" height="${H}" fill="#1a1b1d"/><path d="M900 -20H1180L620 920H340Z" fill="#212326"/><path d="M1240 -20H1330L770 920H680Z" fill="#25282b"/><path d="${lanes}" fill="none" stroke="#33373a" stroke-width="2"/><path d="M-60 750H890A560 560 0 0 0 890 90" fill="none" stroke="#d9ff1f" stroke-width="2.5" opacity=".4"/><ellipse cx="1240" cy="90" rx="620" ry="360" fill="url(#acd)"/></g></svg>`;
}
// split the painted fjord into layers, so near things move more than far ones
function layers(){
 const S=document.getElementById('fj'),svg=S.querySelector('svg'),g=svg.querySelector('g.glass'),kids=[...g.children],vb=svg.getAttribute('viewBox'),wrap=(els,k,c='')=>`<div class="ly g" style="--k:${k}"><svg class="${c}" viewBox="${vb}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${els.map(e=>e.outerHTML).join('')}</svg></div>`;
 const at=f=>kids.findIndex(f),has=(e,s)=>e.outerHTML.includes(s),wat=at(e=>has(e,'url(#cw)')),slope=at(e=>has(e,'url(#slp)')),fore=at(e=>has(e,'url(#gra)')),run=at(e=>(e.getAttribute('transform')||'').startsWith('translate(268')),N=kids.length-1;
 const cl=kids.slice(0,slope).filter(e=>has(e,'url(#cl')),cl2=kids.slice(slope,fore).filter(e=>has(e,'url(#cl')),sun=kids[at(e=>has(e,'url(#sun)'))],no=e=>!has(e,'url(#cl')&&e!=sun;
 const r=kids[run],p=[...r.children];
 // the runner gets hips and shoulders: two legs, two arms, a body that bobs
 const st='stroke-linecap="round" stroke-linejoin="round" fill="none"',man=`<g transform="translate(268 668)" ${st}><ellipse cx="6" cy="48" rx="15" ry="3" fill="#1d2410" opacity=".5"/><g class="bob"><g class="leg"><path d="M0 24L-4 34L-1 46" stroke="#c99a78" stroke-width="3.4"/><path d="M-3 22L-3 27" stroke="#15191a" stroke-width="5"/><path d="M-2 47h5" stroke="#f47f4c" stroke-width="2.6"/></g><g class="leg b"><path d="M1 24L7 33L2 40" stroke="#c99a78" stroke-width="3.4"/><path d="M3 22L5 28" stroke="#15191a" stroke-width="5"/><path d="M1 41h5" stroke="#f47f4c" stroke-width="2.6"/></g><path d="M0 4V20" stroke="#26383e" stroke-width="9"/><path class="arm" d="M-5 5L-9 13L-5 18" stroke="#c99a78" stroke-width="2.8"/><path class="arm b" d="M5 5L10 12L8 17" stroke="#c99a78" stroke-width="2.8"/><circle cx="1" cy="-5" r="4.4" fill="#3a2a20"/></g></g>`;
 const html=wrap(kids.slice(0,wat).filter(no),.25)+wrap([sun],.25,'breathe')+wrap(cl.slice(0,1),.35,'drift')+wrap(kids.slice(wat,slope).filter(no),.55)+wrap(cl.slice(1),.7,'drift b')+wrap(kids.slice(slope,fore).filter(no),.95)+wrap(cl2,1.1,'drift')+wrap(kids.slice(fore,N).filter(e=>e!=r),1.6)+`<div class="ly g rn" style="--k:1.6"><svg viewBox="${vb}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${man}</svg></div>`+wrap([kids[N]],0);
 g.remove();svg.insertAdjacentHTML('afterend',html);S.insertAdjacentHTML('beforeend','<canvas></canvas>')}
/* the air above the scene: birds, glints, fireflies, shooting stars, runners on the track */
const air=(()=>{let cv,cx,W,H,s,ox,oy,P=[],B=[],T=[],shot=null,last=0,tx=0,ty=0,px=0,py=0,cam=0,slow=0,lite=false,rate=33,track,topo;const R=rng(5),rr=(a,b)=>a+(b-a)*R();
 const size=()=>{const b=document.getElementById('fj').getBoundingClientRect();W=cv.width=innerWidth;H=cv.height=innerHeight;s=Math.max(W/1440,H/900);ox=(W-1440*s)/2;oy=(H-900*s)/2},X=x=>ox+x*s,Y=y=>oy+y*s;
 function seed(){P=[];B=[];T=[];
  if(look=='glass'){for(let i=0;i<46;i++)P.push({x:rr(0,1440),y:rr(560,900),v:rr(4,13),p:rr(0,6.3),r:rr(.9,2.4)});for(let i=0;i<70;i++){const y=rr(520,840);T.push({x:rr(640+(y-520)*-.4,820+(y-520)*1.7),y,p:rr(0,6.3),w:rr(8,34),q:rr(.6,1.7)})}for(let i=0;i<9;i++)B.push({o:i*-17-rr(0,9),y:rr(-14,14)+Math.abs(i-4)*7,p:rr(0,6)})}
  if(look=='calm')for(let i=0;i<34;i++)P.push({x:rr(0,1440),y:rr(0,900),v:rr(8,22),p:rr(0,6.3),r:rr(3,7)});
  if(look=='night')for(let i=0;i<120;i++)P.push({x:rr(0,1440),y:rr(0,680),p:rr(0,6.3),r:rr(.5,1.7),q:rr(.5,2.2)});
  if(look=='editorial'){const e=document.querySelector('.editorial path');topo=e.getAttribute('d').split('M').filter(Boolean).filter((_,i)=>i%4==1).map(d=>{const q=document.createElementNS('http://www.w3.org/2000/svg','path');q.setAttribute('d','M'+d);return{q,l:q.getTotalLength(),v:rr(16,34),o:R()}})}
  if(look=='kinetic'){track=[0,1,2,3,4,5].map(i=>({p:new Path2D(`M-60 ${980-i*46}H${860+i*6}A${330+i*46} ${330+i*46} 0 0 0 ${860+i*6} ${320-i*46}H-60`),l:1840+Math.PI*(330+i*46),v:rr(230,430),o:rr(0,2000),c:i==2}))}}
 function frame(now){requestAnimationFrame(frame);if(document.hidden||still.matches||lite||quiet())return;const el=now-last;if(el<rate-3)return;last=now;const t=now/1000,dt=Math.min(.1,el/1000);
  // slower laptop: do less rather than stutter
  if(el>rate*1.9&&el<1500&&!document.documentElement.classList.contains('boot')){if((slow+=el/1000)>2.2){slow=0;if(rate<50)rate=62;else{lite=true;document.documentElement.classList.add('lite');cx.clearRect(0,0,W,H);return}}}else slow=Math.max(0,slow-el/1500);
  const E=1-Math.exp(-dt*3.2);px+=(tx+cam-px)*E;py+=(ty-py)*E;const st=document.getElementById('fj').style;st.setProperty('--px',px.toFixed(2));st.setProperty('--py',py.toFixed(2));if(look=='glass'){st.setProperty('--dr',Math.sin(t*.075).toFixed(4));st.setProperty('--dr2',Math.sin(t*.1+1).toFixed(4));st.setProperty('--br',(.81+.19*Math.sin(t*.35)).toFixed(3))}
  cx.clearRect(0,0,W,H);
  if(look=='glass'){cx.lineCap='round';
   if(W>700)T.forEach(g=>{const a=Math.max(0,Math.sin(t*g.q+g.p));if(a<.35)return;cx.globalAlpha=(a-.35)*.95;cx.strokeStyle='#fff3d6';cx.lineWidth=1.5*s;cx.beginPath();cx.moveTo(X(g.x+px*.55-g.w*a/2),Y(g.y));cx.lineTo(X(g.x+px*.55+g.w*a/2),Y(g.y));cx.stroke()});
   const bx=(t*26)%2100-260,by=250+Math.sin(t*.22)*46;cx.strokeStyle='#22302e';cx.globalAlpha=.75;cx.lineWidth=1.7*s;B.forEach((b,i)=>{const f=Math.sin(t*6.5+b.p)*4.4,x=X(bx+(i-4)*21+b.y*.3),y=Y(by+b.y+Math.sin(t+b.p)*3);cx.beginPath();cx.moveTo(x-7*s,y-f*s);cx.quadraticCurveTo(x-3*s,y-2*s-f*.3*s,x,y);cx.quadraticCurveTo(x+3*s,y-2*s-f*.3*s,x+7*s,y-f*s);cx.stroke()});
   P.forEach(p=>{p.y-=p.v*dt;p.x+=Math.sin(t*.7+p.p)*9*dt;if(p.y<540){p.y=905;p.x=Math.random()*1440}const a=(.5+.5*Math.sin(t*2.1+p.p))*Math.min(1,(p.y-540)/90),x=X(p.x+px*1.5),y=Y(p.y);cx.fillStyle='#ffdc8f';cx.globalAlpha=a*.22;cx.beginPath();cx.arc(x,y,p.r*4.2*s,0,7);cx.fill();cx.globalAlpha=a*.95;cx.beginPath();cx.arc(x,y,p.r*s,0,7);cx.fill()})}
  if(look=='calm')P.forEach((p,i)=>{p.y+=p.v*dt;p.x+=(14+Math.sin(t*.8+p.p)*26)*dt;if(p.y>910||p.x>1450){p.y=rr(-60,300);p.x=rr(-120,1300)}cx.save();cx.translate(X(p.x),Y(p.y));cx.rotate(t*.6+p.p);cx.scale(1,.35+.6*Math.abs(Math.sin(t*.9+p.p)));cx.globalAlpha=.6;cx.fillStyle=['#b0613c','#8d9c79','#c99a5b'][i%3];cx.beginPath();cx.ellipse(0,0,p.r*s,p.r*.5*s,0,0,7);cx.fill();cx.restore()});
  if(look=='night'){cx.fillStyle='#fff';P.forEach(p=>{cx.globalAlpha=.1+.9*Math.pow(.5+.5*Math.sin(t*p.q+p.p),3);cx.beginPath();cx.arc(X(p.x+px*.4),Y(p.y),p.r*s,0,7);cx.fill()});
   if(!shot&&Math.random()<dt*.35)shot={x:rr(500,1400),y:rr(20,260),a:0};if(shot){shot.a+=dt*1.3;const k=shot.a,x=X(shot.x-k*430),y=Y(shot.y+k*190),g=cx.createLinearGradient(x,y,x+150*s,y-66*s);g.addColorStop(0,'#fff');g.addColorStop(1,'rgba(90,140,255,0)');cx.globalAlpha=Math.max(0,1-k);cx.strokeStyle=g;cx.lineWidth=2.2*s;cx.beginPath();cx.moveTo(x,y);cx.lineTo(x+150*s,y-66*s);cx.stroke();if(k>1)shot=null}}
  if(look=='editorial')topo?.forEach(q=>{for(let i=0;i<22;i++){const z=q.q.getPointAtLength((((t*q.v+q.o*q.l-i*5)%q.l)+q.l)%q.l);cx.globalAlpha=(1-i/22)*.8;cx.fillStyle='#cf2a1b';cx.beginPath();cx.arc(X(z.x),Y(z.y),(i?1.3:3.4)*s,0,7);cx.fill()}});
  if(look=='kinetic'){cx.save();cx.translate(ox,oy);cx.scale(s,s);cx.lineCap='round';track.forEach(q=>{for(const[k,a,w]of[[230,.16,7],[120,.4,3.4],[34,1,3.4]]){cx.setLineDash([k,q.l]);cx.lineDashOffset=-((t*q.v+q.o)%q.l)+k-230;cx.globalAlpha=a;cx.lineWidth=w;cx.strokeStyle=q.c?'#d9ff1f':'#8fd6c4';cx.stroke(q.p)}});cx.restore()}
  cx.globalAlpha=1}
 return{start(){cv=document.querySelector('#fj canvas');cx=cv.getContext('2d');size();seed();addEventListener('resize',size);addEventListener('pointermove',e=>{if(e.pointerType!='touch'){tx=(.5-e.clientX/innerWidth)*22;ty=(.5-e.clientY/innerHeight)*12}},{passive:true});requestAnimationFrame(frame)},look(){if(cv)seed()},go(v){cam=v},wipe(){cx&&cx.clearRect(0,0,W,H)}}})();
/* sparks: a burst when something is saved */
const fx=(()=>{let cv,cx,A=[],on=false;function step(){cx.clearRect(0,0,cv.width,cv.height);A=A.filter(p=>p.l>0);A.forEach(p=>{p.x+=p.vx;p.y+=p.vy;p.vy+=.24;p.vx*=.985;p.a+=p.va;p.l-=.0165;cx.save();cx.translate(p.x,p.y);cx.rotate(p.a);cx.globalAlpha=Math.min(1,p.l*2);cx.fillStyle=p.c;p.o?(cx.beginPath(),cx.arc(0,0,p.s/2,0,7),cx.fill()):cx.fillRect(-p.s/2,-p.s/4,p.s,p.s/2);cx.restore()});if(A.length)requestAnimationFrame(step);else{on=false;cx.clearRect(0,0,cv.width,cv.height)}}
 return(x,y,n=40,v=8)=>{if(still.matches)return;if(!cv){cv=document.createElement('canvas');cv.id='fx';document.body.append(cv);cx=cv.getContext('2d')}if(cv.width!=innerWidth||cv.height!=innerHeight){cv.width=innerWidth;cv.height=innerHeight}const c=getComputedStyle(document.documentElement),C=['--acc','--c2','--c3','--fg'].map(k=>c.getPropertyValue(k));for(let i=0;i<n;i++){const a=Math.random()*6.283,q=v*(.35+Math.random());A.push({x,y,vx:Math.cos(a)*q,vy:Math.sin(a)*q-v*.45,a:a,va:(Math.random()-.5)*.4,l:1,s:5+Math.random()*8,c:C[i%4],o:i%3==0})}if(!on){on=true;requestAnimationFrame(step)}}})();

return{build(l,q){look=l;quiet=q;paintScene();layers();air.start()},set(l){look=l;air.look()},cam:v=>air.go(v),wipe:()=>air.wipe(),fx};
})();
