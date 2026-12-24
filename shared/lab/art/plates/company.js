// The company's own pages: a tool with six blades, four glasses of tea, a telescope, an empty chair, a postbox, a padlock, a scale, a paper boat.
(({InkPress:P})=>{
  const {clamp,mix,step,rnd,noise,fbm,curve,tube,lathe,grid,join,ball,slab,box,rod,move,rx,ry,rz,size,place,at,TAU,PI}=P.K,{sin,cos,abs,floor,hypot,pow,max,min}=Math;
  const {quad,person}=P.parts,{cyl,cone,m,sign,hoop}=P.solids;
  const steel=m(0,.82,{shine:.6,spec:.7,tight:28}),dark=m(0,.22,{shine:.25,spec:.4}),brass=m(3,.86,{shine:.45,spec:.7});
  const still=P.still;

  // Services: one handle, six blades, one for each thing they build.
  still('toolkit',{to:[0,1.5,0],lens:2.5,turn:.12,eye:[-1.6,3.2,10.8]},(S,add)=>{
    const c=[0,.92,0],red=m(1,.6,{shine:.25,spec:.6});
    for(const z of[-.3,.3])add(slab(curve([[-1.35,-.1],[-1.2,-.38],[0,-.42],[1.2,-.38],[1.35,-.1],[1.35,.14],[1.2,.4],[0,.4],[-1.2,.4],[-1.35,.14]],5,true,.4),.16,.05),red,move(0,.46,z));
    add(box(2.4,.5,.44,.05),dark,move(0,.44,0));for(const x of[-1.05,1.05])add(cyl(.09,.8,20),brass,rx(PI/2),move(x,.44,-.4));
    const q=sign(S,'consica',360,110,72);add(quad(1.0,.306),{ink:0,flat:1,tone:1.1,edge:0,hole:(u,v)=>q(u,v)<.5},move(0,.46,.402));
    const fan=(a,z,x,...parts)=>parts.forEach(([g,mt])=>add(g,mt,rz(a),move(x,.5,z)));
    fan(1.05,-.2,-1.0,[slab([[-.12,0],[.16,0],[.16,1.25],[.02,1.55],[-.12,1.4]],.05,.02),steel]);
    fan(.5,-.12,-.95,[slab([[-.11,0],[.11,0],[.11,1.2],[-.11,1.2]],.06),steel],[slab([[-.18,1.2],[.18,1.2],[.18,1.42],[-.18,1.42]],.06),steel]);
    fan(.1,-.02,-.5,[slab([[-.1,0],[.1,0],[.1,1.55],[.07,1.7],[-.07,1.7],[-.1,1.55]],.05),steel],[box(.2,.02,.08),dark]);
    fan(-.16,.04,.45,[rod([0,0,0],[0,.5,0],.05,10),steel],[tube([...Array(60)].map((_,i)=>[.11*cos(i*.75),.5+i*.02,.11*sin(i*.75)]),.032,7),steel]);
    fan(-.55,.12,.95,[slab([[-.12,0],[.12,0],[.12,1.1],[.24,1.32],[.12,1.52],[.1,1.34],[-.1,1.34],[-.12,1.52],[-.24,1.32],[-.12,1.1]],.06,.01),steel]);
    fan(-1.08,.2,1.0,[slab([[-.09,0],[.13,0],[.13,1.4],[-.09,1.4]],.05),steel],[slab([[-.09,1.4],[.13,1.4],[.02,1.6]],.05),steel]);
  });

  // Team: four glasses of milk tea on a tray, still steaming.
  const seats=[[-.72,.22],[-.2,-.5],[.42,.36],[.86,-.34]];
  still('tea',{to:[0,.92,0],lens:2.65,turn:-.1,eye:[-2,4.6,9.8]},(S,add)=>{
    add(lathe([[0,.05],[1.72,.05],[1.84,.16],[1.9,.16],[1.78,0],[0,0]],80),m(0,.8,{shine:.45,spec:.5,tex:(t,u,v)=>t*(v<.2&&sin(v*160)>.6?.8:1)}));
    seats.forEach(([x,z],i)=>{const o=move(x,.06,z);
      add(lathe([[0,.04],[.27,.04],[.36,.84],[0,.84]],36),{...m(3,.92,{spec:.5,rim:.3}),tex:(t,u,v)=>v>.7?t*1.12:t*(abs((u*10)%1-.5)<.06?.74:1)},o);
      add(lathe([[.34,.84],[.385,1.02],[.4,1.02],[.355,.82]],36),m(0,1.05,{spec:.8}),o);add(lathe([[0,0],[.29,0],[.29,.05],[0,.05]],30),m(0,.6,{spec:.6}),o);
    });
    add(slab([[-.42,-.28],[.42,-.28],[.42,.28],[-.42,.28]],.07,.02),m(3,.6,{tex:(t,u,v,X,Y,Z)=>t*(.75+.5*noise(X*14,Z*14,3))}),rx(PI/2),ry(.5),move(-.95,.1,.98));
    add(slab([[-.42,-.28],[.42,-.28],[.42,.28],[-.42,.28]],.07,.02),m(3,.66,{tex:(t,u,v,X,Y,Z)=>t*(.75+.5*noise(X*14,Z*14,5))}),rx(PI/2),ry(.2),move(-.86,.17,.92));
  },null,(S,g,t,k,pr)=>{seats.forEach(([x,z],i)=>{const p=pr([x,1.0,z]);for(let j=0;j<46;j++){const q=(j/46+t*.09+i*.21)%1,w=sin(q*7+t*.8+i*2)*(8+22*q);k.dotAt(p[0]+w+(rnd(j,i)-.5)*12*(1+q),p[1]-q*210,2+1.5*rnd(j,i,2),{ink:'blue',level:S.dark?4:2,alpha:.55*(1-q)*min(1,q*6)});}});});

  // Innovation Lab: a telescope, looking at something nobody has named yet.
  still('telescope',{to:[.15,1.62,0],lens:2.1,turn:-.35},(S,add)=>{
    const wood=m(3,.5,{tex:(t,u,v,X,Y,Z)=>t*(.8+.35*noise(X*3+Z*3,Y*16,4))}),hub=[0,1.62,0];
    for(let i=0;i<3;i++){const a=i/3*TAU+.4,f=[.95*cos(a),0,.95*sin(a)];add(rod([.12*cos(a),1.5,.12*sin(a)],f,.055,10),wood);add(ball(.075,12),dark,move(...f));add(rod([.0,.75,0],[.5*cos(a),.75,.5*sin(a)],.02,6),steel);}
    add(cyl(.17,.2,24),dark,move(0,1.44,0));add(ball(.16,18),brass,move(...hub));
    const o=[rz(.62),move(0,1.9,0)],R=rz(-PI/2);
    add(lathe([[0,-1.15],[.2,-1.15],[.22,-1.05],[.22,.55],[.29,.6],[.29,1.35],[.33,1.35],[.33,1.52],[.26,1.52],[.26,1.42],[0,1.42]],44),m(0,.62,{shine:.35,spec:.6}),R,...o);
    for(const y of[-1.0,-.2,.56,1.3])add(lathe([[.2,y],[.34*(y>.5?1:.72),y],[.34*(y>.5?1:.72),y+.09],[.2,y+.09]],44),brass,R,...o);
    add(lathe([[0,-1.55],[.15,-1.55],[.15,-1.42],[.1,-1.38],[.1,-1.12],[0,-1.12]],28),dark,R,...o);add(lathe([[0,1.425],[.25,1.425]],30),m(0,.95,{shine:.8,spec:1}),R,...o);
    add(cyl(.05,.8,14),brass,R,move(-.1,.34,0),...o);
  },null,(S,g,t,k)=>{const star=(x,y,s,i,p)=>{const a=(.35+.65*abs(sin(t*.9+p)));for(let q=-s;q<=s;q++){k.dotAt(x+q*4,y,3*(1-abs(q)/(s+1))+.8,{ink:i,level:S.dark?4:2,alpha:a});if(q)k.dotAt(x,y+q*4,3*(1-abs(q)/(s+1))+.8,{ink:i,level:S.dark?4:2,alpha:a});}};
    const pts=[[846,86],[934,150],[1020,92],[1088,190],[960,262]];pts.forEach(([x,y],i)=>star(x,y,3+i%3,i%2?'red':'amber',i*1.7));for(let i=0;i<pts.length-1;i++){const[a,b]=pts[i],[c,d]=pts[i+1];for(let j=1;j<16;j++)if(j>2&&j<14)k.dotAt(mix(a,c,j/16),mix(b,d,j/16),1.5,{ink:'blue',level:S.dark?4:2,alpha:.5});}
    for(let i=0;i<34;i++)star(60+rnd(i,1)*1080,30+rnd(i,2)*300,rnd(i,3)<.2?1:0,'blue',i);});

  // Careers: a chair pulled out from the desk, for whoever is next.
  still('chair',{to:[0,1.35,0],lens:2.35,turn:-.55},(S,add)=>{
    const wood=m(3,.62,{tex:(t,u,v,X,Y,Z)=>t*(.82+.32*noise(X*3,Y*3+Z*14,5))}),pad=m(2,.6,{spec:.1,tex:(t,u,v,X,Y,Z)=>t*(.92+.12*(((X*9)%1+1)%1<.12))}),d=.52;
    for(const x of[-1,1])for(const z of[-1,1])add(rod([x*d,1.0,z*d*.94],[x*d*1.14,0,z*d*1.12],.052,12),wood);
    add(box(1.22,.1,1.16,.04),wood,move(0,1.03,0));add(box(1.1,.16,1.04,.08),pad,move(0,1.14,.0));
    for(const x of[-1,1])add(tube(curve([[x*d,1.02,-.5],[x*d*1.03,1.6,-.58],[x*d*1.02,2.42,-.78]],8),.052,12),wood);
    for(let i=0;i<4;i++)add(tube(curve([[-.52,1.5+i*.24,-.57-i*.055],[0,1.5+i*.24,-.68-i*.055],[.52,1.5+i*.24,-.57-i*.055]],8),i===3?.09:.04,10),wood);
    for(const z of[-.56,.56])add(rod([-.56,.42,z],[.56,.42,z],.028,8),wood);for(const x of[-.56,.56])add(rod([x,.55,-.55],[x,.55,.55],.028,8),wood);
    add(box(.62,.05,.44,.02),dark,ry(.3),move(-.05,1.25,.12));add(box(.58,.38,.03,.015),dark,rx(-.34),move(0,.2,-.22),ry(.3),move(-.05,1.25,.12));
    const q=sign(S,'</>',220,140,96);add(quad(.5,.31),{ink:3,flat:1,tone:1.1,edge:0,hole:(u,v)=>q(u,v)<.5},move(0,0,.02),rx(-.34),move(0,.2,-.22),ry(.3),move(-.05,1.25,.12));
  });

  // Contact: a pillar box, with a letter on its way in.
  still('postbox',{to:[0,1.42,0],lens:2.2,turn:-.32},(S,add)=>{
    const red=m(1,.6,{shine:.25,spec:.6});add(cyl(.72,.3,60),dark);add(lathe([[0,2.3],[.62,2.3],[.62,.3],[0,.3]],60),red);
    add(lathe(curve([[.62,2.28],[.76,2.3],[.78,2.4],[.7,2.46],[.5,2.62],[.2,2.72],[0,2.74]],5),60),red);for(let i=0;i<30;i++)add(box(.05,.07,.05,.01),red,move(0,2.42,.77),ry(i/30*TAU));
    add(slab([[-.31,-.02],[.31,-.02],[.31,.09],[-.31,.09]],.1,.02),dark,move(0,1.95,.6));add(box(.76,.05,.16,.02),red,move(0,2.07,.62));
    add(box(.72,1.0,.05,.02),red,move(0,1.08,.62));add(cyl(.05,.06,16),brass,rx(PI/2),move(.24,1.1,.64));
    const q=sign(S,'consica',300,90,58);add(quad(.56,.17),{ink:0,flat:1,tone:1.1,edge:0,hole:(u,v)=>q(u,v)<.5},move(0,1.7,.632));
    add(box(.44,.3,.012),m(0,1.08),move(0,1.32,.655));for(let i=0;i<4;i++)add(box(.32-.05*(i%2),.018,.01),m(0,.4,{flat:1,edge:0}),move(0,1.42-i*.065,.664));
  },t=>{const a=.5+.5*sin(t*1.3),L=slab([[-.25,-.17],[.25,-.17],[.25,.17],[-.25,.17]],.02);return[[L,m(0,1.08,{edge:1,tex:(T,u,v,X,Y,Z)=>T}),rx(-1.25),move(0,1.99,.92+.12*a)],[slab([[-.05,-.06],[.05,-.06],[.05,.06],[-.05,.06]],.024),m(1,.65),move(.16,.07,0),rx(-1.25),move(0,1.99,.92+.12*a)]];});

  // Privacy and security: a padlock.
  still('padlock',{to:[0,1.22,0],lens:2.55,turn:-.36},(S,add)=>{
    add(tube(curve([[-.52,1.1,0],[-.52,1.9,0],[-.38,2.24,0],[0,2.4,0],[.38,2.24,0],[.52,1.9,0],[.52,1.1,0]],8),.125,18),steel);
    add(slab(curve([[-.86,.1],[-.7,0],[.7,0],[.86,.1],[.86,1.24],[.7,1.38],[-.7,1.38],[-.86,1.24]],4,true,.3),.62,.07),m(3,.84,{shine:.4,spec:.7}));
    for(const y of[.28,.5,.72,.94,1.16])add(box(1.76,.03,.66),m(3,.55),move(0,y,0));
    add(cyl(.27,.08,40),dark,rx(PI/2),move(0,.72,.3));add(cyl(.085,.04,20),m(3,1.0,{flat:1}),rx(PI/2),move(0,.78,.36));add(slab([[-.04,0],[.04,0],[.065,-.24],[-.065,-.24]],.03),m(3,1.0,{flat:1}),move(0,.76,.385));
    const key=join(rod([0,0,0],[0,.62,0],.035,10));add(hoop(.17,.04,8),brass,rx(PI/2),rz(-1.3),rx(PI/2),move(1.6,.05,.5));add(rod([1.42,.05,.52],[.86,.05,.72],.035,10),brass);add(box(.05,.04,.16),brass,move(.92,.05,.8));add(box(.05,.04,.12),brass,move(1.06,.05,.74));
  });

  // Terms: a pair of scales that settle level.
  const beam=join(rod([-1.18,0,0],[1.18,0,0],.05,10)),pan=lathe(curve([[0,-.12],[.3,-.09],[.46,.02],[.44,.03],[.28,-.06],[0,-.09]],3),40);
  still('scales',{to:[0,1.5,0],lens:2.2,turn:-.2},(S,add)=>{
    add(lathe(curve([[0,.02],[.7,.02],[.74,.1],[.6,.18],[.24,.26],[.1,.4],[.07,.8],[.12,.9],[.07,1.0],[.06,2.3],[.13,2.42],[.05,2.56],[.09,2.68],[0,2.78]],5),44),brass);
  },t=>{const a=.13*sin(t*.9),e=s=>[s*1.18*cos(a),2.4+s*1.18*sin(a),0],out=[[beam,steel,rz(a),move(0,2.4,0)]];for(const s of[-1,1]){const p=e(s);for(let i=0;i<3;i++){const q=i/3*TAU+.5;out.push([rod([0,0,0],[.44*cos(q),-1.05,.44*sin(q)],.012,4),dark,move(...p)]);}out.push([pan,brass,move(p[0],p[1]-1.05,0)]);out.push(s<0?[box(.34,.4,.3,.04),m(0,.5,{spec:.3}),ry(.4),move(p[0],p[1]-.92,0)]:[ball(.22,20),m(1,.62,{spec:.5}),move(p[0],p[1]-.9,0)]);}return out;});

  // Not found: a paper boat, a long way out.
  const boat=(()=>{const f=(...p)=>({grid:0,p});const tri=(a,b,c)=>grid(6,6,(u,v)=>{const q=1-v;return[0,1,2].map(i=>mix(mix(a[i],b[i],u),c[i],v));});
    const A=[-1.5,.62,0],B=[1.5,.62,0],F=[-.78,0,.34],G=[.78,0,.34],Fb=[-.78,0,-.34],Gb=[.78,0,-.34],T=[0,1.62,0],M=[0,.52,.5],Mb=[0,.52,-.5];
    const qd=(a,b,c,d)=>grid(8,8,(u,v)=>[0,1,2].map(i=>mix(mix(a[i],b[i],u),mix(d[i],c[i],u),v)));
    return[qd(F,G,[.9,.6,.52],[-.9,.6,.52]),tri(A,F,[-.9,.6,.52]),tri(G,B,[.9,.6,.52]),qd(Fb,Gb,[.9,.6,-.52],[-.9,.6,-.52]),tri(A,Fb,[-.9,.6,-.52]),tri(Gb,B,[.9,.6,-.52]),tri([-.78,.3,.12],[.78,.3,.12],T),tri([-.78,.3,-.12],[.78,.3,-.12],T)];})();
  P.define('boat',{h:640,faces:[500,600],build(S){
    S.cam={eye:[-3,3.4,11],to:[0,.75,0],lens:2.5,shift:[0,-20]};S.light=[-.6,1,.7];S.reach=4;S.ao=.4;S.shadow=1000;
    const paper=m(0,1.06,{spec:.05,edge:1,rim:.1});S.movingKey=t=>floor(t*12)/12;S.moving=t=>boat.map((g,i)=>[g,i>5?m(1,.62,{spec:.1,edge:1}):paper,rz(.07*sin(t*1.1)),rx(.05*sin(t*.8)),ry(-.35),move(.1*sin(t*.5),.05*sin(t*1.1),0)]);
    S.live=(g,t,k)=>{for(let r=0;r<13;r++){const y=404+r*r*1.15+r*3;for(let i=0;i<64;i++){const x=(i*19+rnd(r,1)*60+t*(6+r*2))%1240-20,n=noise(x*.011+r*3,t*.35+r,5);if(n<.02+abs(x-600)/2600)continue;if(r<4&&abs(x-600)<190-r*14)continue;k.dotAt(x,y+5*sin(x*.02+t+r),1.5+r*.16+n*2,{ink:'blue',level:S.dark?4:2,alpha:.75*(1-abs(x-600)/680)});}}};
  }});

  // Tools: a breadboard whose light answers.
  still('breadboard',{to:[0,.5,0],lens:2.7,turn:-.38,eye:[-1.6,5.6,8.6]},(S,add)=>{
    const top=.34;add(box(3.0,.3,1.9,.05),{ink:0,tone:1.05,spec:.1,edge:.6,tex:(t,u,v,X,Y,Z)=>{const c=cos(.38),s=sin(.38),x=X*c-Z*s,z=X*s+Z*c;if(Y<.29)return t;const gx=((x*9.4)%1+1)%1,gz=((z*9.4)%1+1)%1;if(abs(z)<.05)return t*.6;if(abs(z)>.8)return abs(abs(z)-.88)<.012?t*.4:gx<.3&&gz<.3?t*.3:t;return abs(z)<.68&&abs(z)>.12&&gx<.34&&gz<.34?t*.3:t;}},move(0,.15,0));
    add(box(1.15,.16,.5,.02),dark,move(-.55,top+.02,0));for(let i=0;i<9;i++)for(const z of[-.28,.28])add(box(.04,.16,.04),steel,move(-1.05+i*.125,top-.02,z));add(box(.42,.08,.34,.02),steel,move(-.75,top+.12,0));add(box(.16,.07,.2,.01),steel,move(-1.1,top+.1,0));
    const w=(a,b,h,i)=>add(tube(curve([[a[0],top-.05,a[1]],[a[0],top+.18,a[1]],[mix(a[0],b[0],.5),top+h,mix(a[1],b[1],.5)],[b[0],top+.18,b[1]],[b[0],top-.05,b[1]]],8),.034,8),m(i,.62,{spec:.5}));
    w([-.2,.5],[.75,.35],.62,1);w([-.5,-.5],[1.1,-.86],.75,0);w([.2,.88],[1.05,.3],.45,2);w([-1.1,.5],[-.3,.88],.5,3);
    for(const x of[.98,1.1])add(rod([x,top-.04,.1],[x,top+.45,.1],.014,5),steel);add(tube([[.35,top+.1,-.3],[.45,top+.1,-.3],[.8,top+.1,-.3],[.9,top+.1,-.3]],.016,5),steel);add(cyl(.055,.3,14),m(3,.8),rz(-PI/2),move(.48,top+.1,-.3));
  },t=>{const on=sin(t*2.4)>0;return[[lathe(curve([[.13,0],[.13,.18],[.1,.27],[0,.31]],4),24),on?{ink:1,flat:1,tone:1.0,edge:.4}:m(1,.5,{spec:.6}),move(1.04,.78,.1)]];},
  (S,g,t,k,pr)=>{if(sin(t*2.4)<=0)return;const p=pr([1.04,.95,.1]);for(let i=0;i<14;i++){const a=i/14*TAU;for(let j=0;j<3;j++)k.dotAt(p[0]+cos(a)*(38+j*11),p[1]+sin(a)*(38+j*11),3-j*.7,{ink:'red',level:S.dark?4:2,alpha:.9-.25*j});}});
})(globalThis);
