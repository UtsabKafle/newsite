// The Academy: two bags of things to learn with, and one object for every module.
(({InkPress:P})=>{
  const {clamp,mix,step,rnd,noise,fbm,curve,tube,lathe,grid,join,ball,slab,box,rod,move,rx,ry,rz,size,place,at,TAU,PI}=P.K,{sin,cos,abs,floor,hypot,pow,max,min}=Math;
  const {quad}=P.parts,{cyl,cone,m,sign,hoop}=P.solids,still=P.still;
  const steel=m(0,.82,{shine:.6,spec:.7,tight:28}),dark=m(0,.22,{shine:.25,spec:.4}),brass=m(3,.86,{shine:.45,spec:.7}),shell=m(0,1.0,{spec:.2}),grey=m(0,.7,{spec:.3});
  const lcd=(q,ink=3)=>({ink,flat:1,tone:1.1,edge:0,hole:(u,v)=>q(u,v)<.5});

  still('backpack',{to:[0,1.3,0],lens:2.35,turn:-.42},(S,add)=>{
    const a=m(3,.78,{spec:.12}),b=m(1,.62,{spec:.15}),puff=(w,h,d,r)=>grid(48,24,(u,v)=>{const th=u*TAU,ph=(v-.5)*PI,s=(x,e)=>Math.sign(x)*pow(abs(x),e);return[w/2*s(cos(ph),.35)*s(cos(th),.45),h/2*s(sin(ph),.55),-d/2*s(cos(ph),.35)*s(sin(th),.45)];},{loopU:true});
    add(puff(1.75,2.2,1.0),a,move(0,1.12,0));add(puff(1.3,.95,.5),b,move(0,.66,.55));for(const x of[-1,1])add(puff(.4,.86,.66),b,move(x*.9,.6,.05));
    add(tube(curve([[-.62,1.9,.42],[-.4,2.12,.44],[0,2.18,.44],[.4,2.12,.44],[.62,1.9,.42]],6),.02,6),dark);add(rod([-.5,.98,.79],[.5,.98,.79],.018,5),dark);add(rod([.36,.98,.81],[.36,.78,.84],.03,6),brass);
    add(tube(curve([[-.22,2.18,-.05],[-.2,2.45,-.05],[.2,2.45,-.05],[.22,2.18,-.05]],6),.05,8),dark);
    for(const[x,i,h,t]of[[-.42,1,.95,.12],[-.12,0,1.12,-.04],[.2,2,.85,-.16]]){add(rod([x,1.7,-.12],[x-t,2.1+h*.62,-.12],.075,6),m(i,.62,{spec:.3,edge:1}));add(cone(.075,.012,.2,8),m(3,1.0),rz(t*.9),move(x-t,2.1+h*.62,-.12));}
    const q=sign(S,'</>',240,160,110);add(quad(.7,.46),lcd(q,0),move(0,.62,.815));
  });

  still('toolbox',{to:[0,1.05,0],lens:2.5,turn:-.4,eye:[-3,4.2,10]},(S,add)=>{
    const red=m(0,.5,{shine:.2,spec:.5}),wall=(w,h,d,x,y,z)=>add(box(w,h,d,.03),red,move(x,y,z));wall(2.5,.08,1.2,0,.06,0);wall(2.5,.72,.07,0,.38,.58);wall(2.5,.72,.07,0,.38,-.58);wall(.07,.95,1.2,-1.24,.48,0);wall(.07,.95,1.2,1.24,.48,0);
    for(const x of[-1.24,1.24])add(slab([[-.3,0],[.3,0],[.1,.62],[-.1,.62]],.07,.02),red,ry(PI/2),move(x,.92,0));add(rod([-1.24,1.44,0],[1.24,1.44,0],.06,14),m(3,.6));for(const x of[-.8,.8])add(box(.2,.26,.05,.02),brass,move(x,.62,.63));
    add(rod([-.95,.3,.2],[-1.0,1.75,.32],.06,10),m(1,.6,{spec:.5}));add(rod([-1.0,1.7,.32],[-1.02,2.2,.36],.022,8),steel);
    add(rod([-.45,.3,-.2],[-.52,1.7,-.25],.06,10),m(3,.6));add(box(.5,.2,.2,.04),steel,rz(.05),move(-.53,1.78,-.25));
    add(box(.7,1.1,.05,.02),m(2,.62,{tex:(t,u,v,X,Y)=>t*((X*7%1+1)%1<.16&&(Y*5%1)<.6?1.5:1)}),rz(-.12),move(.2,.92,.12));add(box(.26,.26,.07,.02),dark,rz(-.12),move(.22,1.1,.14));
    add(cyl(.26,1.0,24),m(1,.6),move(.86,.3,-.1));add(tube([...Array(70)].map((_,i)=>[.86+.29*cos(i*.6),1.05+i*.006,-.1+.29*sin(i*.6)]),.02,5),m(3,.8));
    add(tube(curve([[.86,1.3,.2],[1.1,1.7,.5],[1.5,1.2,.7],[1.42,.3,.8],[1.7,.05,1.0]],8),.03,7),m(3,.8));add(box(.2,.12,.14,.02),dark,move(1.74,.07,1.02));
  });

  // 1. The internet: a globe tied up in cables.
  const ends=[...Array(16)].map((_,i)=>{const a=rnd(i,3)*TAU,b=(rnd(i,5)-.5)*2.2;return[cos(b)*cos(a),sin(b),cos(b)*sin(a)];});
  still('globe',{to:[0,1.34,0],lens:2.3,turn:0},(S,add)=>{
    add(lathe(curve([[0,.02],[.66,.02],[.7,.1],[.4,.18],[.12,.28],[.09,.42]],5),44),dark);add(tube([...Array(30)].map((_,i)=>{const a=-PI/2-.3+i/29*(PI+.2);return[1.22*cos(a),1.5+1.22*sin(a),0];}),.045,8),brass);
  },t=>{const o=[ry(t*.22),rz(-.36),move(0,1.5,0)],out=[[ball(1.02,44),{ink:(u,v)=>noise(sin(u*TAU)*1.6+2,v*5+cos(u*TAU)*1.6,7)>.06?2:0,tone:.8,spec:.3,rim:.2,edge:.6,tex:(T,u,v)=>((u*24)%1<.04||(v*12)%1<.05)?T*1.35:T},...o]];
    ends.forEach((p,i)=>{out.push([ball(.05,8),m(1,.7,{flat:1}),move(p[0]*1.03,p[1]*1.03,p[2]*1.03),...o]);if(i%2)return;const q=ends[(i+5)%16],pts=[...Array(12)].map((_,j)=>{const k=j/11,v=[0,1,2].map(n=>mix(p[n],q[n],k)),l=hypot(...v)||1,r=1.03+.3*sin(k*PI);return v.map(n=>n/l*r);});out.push([tube(pts,.016,5),m(i%4?1:3,.75,{flat:1}),...o]);});return out;});

  // 2. A computer.
  still('computer',{to:[.1,1.18,0],lens:2.35,turn:-.35},(S,add)=>{
    add(box(1.9,1.5,1.0,.12),shell,move(-.1,1.5,-.15));add(box(1.3,1.1,.5,.1),shell,move(-.1,1.5,-.75));add(box(1.56,1.12,.06,.05),dark,move(-.1,1.56,.36));
    const q=sign(S,'>_ hello',420,280,74);add(quad(1.4,.94),lcd(q,2),move(-.1,1.56,.395));add(cyl(.045,.03,14),m(1,.7,{flat:1}),rx(PI/2),move(.72,.88,.35));
    add(cyl(.34,.24,30),grey,move(-.1,.52,-.15));add(box(2.0,.46,1.3,.06),shell,move(-.1,.26,-.15));add(box(.7,.05,.03),dark,move(.3,.32,.5));add(box(.14,.05,.03),m(1,.6),move(-.86,.32,.5));
    add(box(1.7,.1,.62,.03),shell,rx(.08),move(-.25,.08,1.02));for(let r=0;r<4;r++)for(let c=0;c<12;c++)add(box(.105,.06,.1,.015),r===3&&c>3&&c<8?m(0,.8):grey,move(-1.0+c*.136,.16-r*.011,.82+r*.135));
    add(box(.3,.12,.44,.06),shell,move(1.0,.07,1.05));add(tube(curve([[1.0,.1,.84],[1.05,.06,.6],[1.25,.04,.4],[1.0,.04,.1]],6),.018,5),dark);
  });

  // 3. The board everything plugs into.
  still('board',{to:[0,.42,0],lens:2.6,turn:-.42,eye:[-1.4,6.2,8.2],reach:4.4},(S,add)=>{
    const c=cos(.42),s=sin(.42);add(box(3.1,.1,2.4,.02),{ink:2,tone:.62,spec:.15,tex:(t,u,v,X,Y,Z)=>{const x=X*c-Z*s,z=X*s+Z*c,f=n=>((n%1)+1)%1;return Y>.08&&(f(x*6+floor(z*5)*.5)<.1&&noise(x*3,z*3,4)>.0||f(z*7)<.1&&noise(x*2,z*2,9)>.05)?t*1.7:t;}},move(0,.06,0));
    add(box(.9,.1,.9,.02),shell,move(-.5,.16,-.35));add(box(.62,.12,.62,.02),steel,move(-.5,.24,-.35));add(box(.8,.42,.8,.03),grey,move(-.5,.5,-.35));for(let i=0;i<8;i++)add(box(.03,.4,.82),steel,move(-.85+i*.1,.62,-.35));
    for(let i=0;i<4;i++){add(box(.1,.12,1.5,.01),i%2?m(1,.6):dark,move(.45+i*.2,.17,-.3));if(i%2)add(box(.05,.42,1.4,.01),m(2,.5),move(.45+i*.2,.36,-.3));}
    for(let i=0;i<3;i++)add(box(1.6-.4*(i===2),.12,.1,.01),i?dark:m(0,.6),move(-.5,.17,.45+i*.24));add(box(.5,.12,.5,.02),steel,move(.85,.16,.8));for(let i=0;i<7;i++)add(cyl(.075,.24,16),i%3?m(0,.5,{spec:.4}):m(3,.7),move(-1.35+(i%2)*.18,.1,-1.0+i*.17));
    for(let i=0;i<4;i++)add(box(.32,.3,.34,.02),i%2?steel:m(0,.4),move(-.9+i*.42,.24,-1.06));add(cyl(.14,.06,24),steel,move(.3,.1,.95));
  });

  // 4. One chip, up close.
  still('chip',{to:[0,.36,0],lens:2.75,turn:-.62,eye:[-1.4,6,8.4]},(S,add)=>{
    add(box(2.0,.2,2.0,.03),m(2,.55,{spec:.2}),move(0,.24,0));add(box(1.5,.18,1.5,.05),steel,move(0,.42,0));add(box(.9,.03,.9,.01),dark,move(0,.52,0));
    const q=sign(S,'01',220,220,130);add(quad(.7,.7),lcd(q),rx(-PI/2),move(0,.542,0));
    for(let i=0;i<9;i++)for(let s=0;s<4;s++){const x=-.84+i*.21,p=curve([[x,.24,1.0],[x,.24,1.2],[x,.06,1.26],[x,.04,1.5]],4,false,.3);add(tube(p,.035,6),brass,ry(s*PI/2));}
  },null,(S,g,t,k,pr)=>{for(let i=0;i<36;i++){const s=i%4,x=-.84+(i%9)*.21,q=(t*.5+rnd(i,2))%1,a=s*PI/2,z=1.5+q*1.3,p=pr([x*cos(a)+z*sin(a),.03,-x*sin(a)+z*cos(a)]);k.dotAt(p[0],p[1],4*(1-q)+1,{ink:i%3?'amber':'red',level:S.dark?4:2,alpha:1-q});}});

  // 5. An app is layers.
  still('phone',{to:[0,1.34,0],lens:2.2,turn:.42,light:[.35,1,1],eye:[-3,3.4,10.4]},(S,add)=>{
    const pane=(z,mt,...kids)=>{add(slab(curve([[-.66,.06],[-.5,-.04],[.5,-.04],[.66,.06],[.66,2.44],[.5,2.56],[-.5,2.56],[-.66,2.44]],4,true,.35),.07,.02),mt,move(0,.06,z));kids.forEach(([w,h,x,y,i,t=.7])=>add(box(w,h,.06,.02),m(i,t,{spec:.3}),move(x,y,z+.07)));};
    pane(-1.1,m(0,.5,{spec:.4}),[.9,.24,0,2.1,3],[.9,.24,0,1.72,3],[.9,.24,0,1.34,3]);pane(-.45,m(2,.7),[.4,.4,-.24,1.9,0],[.4,.4,.24,1.4,0],[.4,.4,-.24,.9,0]);pane(.25,m(0,1.02,{spec:.3}),[1.08,.62,0,2.12,0,.55],[.5,.44,-.29,1.5,1],[.5,.44,.29,1.5,3],[1.08,.2,0,1.08,0,.8],[1.08,.2,0,.8,0,.8],[.5,.2,0,.38,2]);
  },null,(S,g,t,k,pr)=>{for(let i=0;i<5;i++){const x=[-.4,.4,0,-.2,.3][i],y=[2,1.5,1,.6,2.2][i];for(let j=0;j<9;j++){const q=((j/9+t*.22+i*.2)%1),p=pr([x*1.9,y,mix(-1.1,.3,q)]);if(abs(x)>.25)k.dotAt(p[0],p[1],3,{ink:'red',level:S.dark?4:2,alpha:.8*sin(q*PI)});}}});

  // 6. A web page, taken apart.
  still('browser',{to:[0,1.12,0],lens:2.3,turn:.3,light:[.35,1,1],eye:[-3,3.8,10.2]},(S,add)=>{
    const f=(w,h,x,y,z,mt,d=.07)=>add(box(w,h,d,.03),mt,move(x,y,z));f(2.6,1.95,0,1.06,-.5,shell,.1);f(2.6,.28,0,1.9,-.42,m(0,.5));for(let i=0;i<3;i++)add(cyl(.05,.05,14),m([1,3,2][i],.8,{flat:1}),rx(PI/2),move(-1.14+i*.16,1.9,-.38));f(1.5,.13,.15,1.9,-.36,shell,.03);
    f(2.3,.16,0,1.55,-.05,m(0,.55));f(1.05,.86,-.6,.92,.22,m(3,.78));f(1.0,.12,.62,1.26,.35,dark);f(1.0,.09,.62,1.05,.35,grey);f(.8,.09,.52,.9,.35,grey);f(.52,.2,.38,.62,.55,m(1,.64));for(let i=0;i<3;i++)f(.7,.3,-.8+i*.8,.24,.1,m([0,2,4][i],.66));
    const s=slab([[-.42,0],[.42,0],[.05,.5]],.04,.01);add(s,m(2,.6),move(-.62,.56,.29));add(cyl(.1,.05,18),m(1,.7,{flat:1}),rx(PI/2),move(-.92,1.14,.27));
    add(slab([[0,0],[.09,-.3],[.15,-.17],[.3,-.2]],.05,.01),dark,size(1.2),move(.6,.62,.75));
  });

  // 7. An arm that does as it is told.
  still('arm',{to:[.1,1.3,0],lens:2.25,turn:-.2},(S,add)=>{
    add(cyl(.74,.22,50),dark);add(cyl(.5,.34,44),m(3,.7,{spec:.4}),move(0,.22,0));add(box(.6,.02,.6),m(0,1.0),move(1.25,.02,.4));
  },t=>{const y=.45*sin(t*.55),a=.38+.16*sin(t*.55+.8),b=-1.55-.22*sin(t*.55+.2),am=m(3,.84,{shine:.2,spec:.5}),gr=.1+.05*sin(t*1.1),base=[ry(y),move(0,.56,0)],up=[rz(a),move(0,.36,0),...base],el=[rz(b),move(0,1.36,0),...up],w=[move(0,1.12,0),...el];
    return[[box(.56,.56,.5,.06),am,move(0,.2,0),...base],[cyl(.24,.62,30),dark,rx(PI/2),move(0,.36,-.31),...base],[slab(curve([[-.22,0],[-.13,1.36],[.13,1.36],[.22,0],[0,-.22]],4,true,.4),.3,.04),am,...up],[cyl(.2,.5,28),dark,rx(PI/2),move(0,0,-.25),...el],[slab(curve([[-.15,-.1],[-.1,1.0],[.1,1.0],[.15,-.1]],4,true,.4),.24,.03),am,...el],[cyl(.12,.34,20),dark,rx(PI/2),move(0,1.05,-.17),...el],[box(.36,.1,.2,.02),dark,move(0,.1,0),...w],[box(.05,.34,.16,.01),m(0,.82,{shine:.5}),move(gr,.3,0),...w],[box(.05,.34,.16,.01),m(0,.82,{shine:.5}),move(-gr,.3,0),...w],[box(.2,.2,.2,.03),m(1,.64,{spec:.4}),move(0,.42,0),...w]];});

  // 8. Blocks that click together.
  const blk=(w,h=.5)=>slab([[0,0],[.16,0],[.24,-.1],[.44,-.1],[.52,0],[w,0],[w,h],[.52,h],[.44,h-.1],[.24,h-.1],[.16,h],[0,h]],.42,.03);
  still('blocks',{to:[.05,1.24,0],lens:2.35,turn:-.32},(S,add)=>{
    const put=(w,y,x,i,t=.72)=>add(blk(w),m(i,t,{spec:.35}),move(x-1.1,y,0));put(2.0,2.12,0,3);put(2.3,1.6,0,0,.6);put(1.7,1.08,.28,1);put(1.9,.56,.28,2);add(box(.28,1.6,.42,.02),m(0,.6,{spec:.3}),move(-.96,1.02,0));put(2.3,.04,0,0,.6);
    add(slab(curve([[0,0],[.3,.14],[.62,0],[.62,-.02],[0,-.02]],4,true,.4),.42,.03),m(3,.72,{spec:.35}),move(-1.1,2.61,0));
    for(const[x,y,w]of[[-.7,2.34,.6],[-.1,2.34,.3],[-.7,1.82,.9],[-.45,1.3,.5],[-.45,.78,.8]])add(box(w,.13,.05,.05),m(0,1.08,{flat:1}),move(x+w/2,y,.22));
    add(blk(1.0),m(4,.7,{spec:.35}),rz(-.24),move(1.25,1.3,.2));
  });

  // 9. A chain of blocks.
  still('chain',{to:[0,1.12,0],lens:2.3,turn:-.5,eye:[-3,4.2,10]},(S,add)=>{
    const p=[[-1.5,.46,.5],[-.42,1.12,.1],[.62,.78,.35],[1.5,1.56,-.2]],i=[0,2,3,1];
    p.forEach((q,n)=>{add(box(.82,.82,.82,.07),m(i[n],.68,{spec:.4}),ry(n*.25),move(...q));add(box(.5,.5,.84,.02),m(i[n],.42),ry(n*.25),move(...q));add(box(.84,.5,.5,.02),m(i[n],.42),ry(n*.25),move(...q));const t=sign(S,['क','ख','ग','घ'][n],140,140,96);add(quad(.42,.42),{ink:0,flat:1,tone:1.1,edge:0,hole:(u,v)=>t(u,v)<.5},move(0,0,.428),ry(n*.25),move(...q));});
    for(let n=0;n<3;n++){const a=p[n],b=p[n+1];for(let k=0;k<3;k++){const q=.36+k*.14,c=[0,1,2].map(j=>mix(a[j],b[j],q)),L=tube([...Array(20)].map((_,j)=>[.17*cos(j/20*TAU),.09*sin(j/20*TAU),0]),.032,7,{closed:true});add(L,steel,rx(k%2?PI/2:0),rz(Math.atan2(b[1]-a[1],b[0]-a[0])),move(...c));}}
  });

  // Python.
  still('snake',{to:[0,1.0,0],lens:2.45,turn:-.2,eye:[-2.4,3.8,10.2]},(S,add)=>{
    const pts=[];for(let i=0;i<=120;i++){const q=i/120,a=q*TAU*2.6;pts.push([mix(1.5,.62,q)*cos(a),.2+q*.95,mix(1.15,.5,q)*sin(a)]);}const e=pts[pts.length-1];
    const neck=curve([e,[e[0]*.4,1.5,.55],[.1,2.0,.42],[.35,2.2,.75],[.62,2.12,1.02]],10),body=[...pts.slice(0,-1),...neck],R=q=>q<.12?mix(.04,.21,q/.12):.21;
    add(tube(body,(k)=>typeof k==='number'?R(k>1?k/(body.length-1):k):.21,20),{ink:(u,v)=>(floor(v*46)+floor(u*4))%3===0?3:2,tone:.72,spec:.4,rim:.15,edge:.6,tex:(t,u,v)=>t*(.86+.24*abs(sin(v*420)*cos(u*40)))});
    const h=[ry(.9),move(.68,2.14,1.06)];add(ball(.3,24),m(2,.72,{spec:.4}),size(1.1,.72,1.35),...h);for(const x of[-1,1]){add(ball(.075,12),m(0,1.1,{flat:1}),move(x*.2,.13,.18),...h);add(ball(.042,10),dark,move(x*.235,.15,.225),...h);}
    add(tube([[0,-.04,.36],[0,-.04,.6]],.016,5),m(1,.65),...h);for(const x of[-1,1])add(tube([[0,-.04,.6],[x*.07,-.02,.7]],.013,5),m(1,.65),...h);
  });
})(globalThis);
