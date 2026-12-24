// The products, each one a thing you could pick up. The same ones stand on the islands of the home page.
(({InkPress:P})=>{
  const {clamp,mix,step,rnd,noise,fbm,curve,tube,lathe,grid,join,bend,ball,slab,box,rod,move,rx,ry,rz,size,place,at,TAU,PI}=P.K,{sin,cos,abs,floor,hypot,pow,max,min}=Math;
  const {quad,person}=P.parts,cyl=(r,h,seg=36,b=.03)=>lathe([[0,h],[r-b,h],[r,h-b],[r,b],[r-b,0],[0,0]],seg);
  const cone=(r0,r1,h,seg=36)=>lathe([[0,h],[r1,h],[r0,0],[0,0]],seg);
  const m=(ink,tone,o={})=>({ink,tone,spec:.18,tight:12,rim:.12,...o});
  // A line of type on a flat plate facing +z.
  const sign=(S,text,w,h,px,weight=600)=>{const q=P.setType(S,w,h,g=>{g.font=weight+' '+P.NEPALI.slice(4).replace('SIZE',px);g.fillText(text,w/2,h/2+px*.04);});return q;};
  const O={};

  // Academy: a small robot in a graduation cap, pencil in hand.
  O.academy=(S,add,{still=true}={})=>{
    const body=m(3,.84,{shine:.18,spec:.4}),dark=m(0,.24,{shine:.3,spec:.4}),steel=m(0,.8,{shine:.5,spec:.5}),red=m(1,.68,{shine:.2,spec:.4}),blue=m(0,.5,{shine:.25,spec:.4});
    for(const x of[-.62,.62]){add(lathe([[0,.17],[.36,.17],[.44,.1],[.44,-.1],[.36,-.17],[0,-.17]],44),{...dark,tex:(t,u,v)=>t*(v>.3&&v<.7&&sin(u*TAU*22)>0?.45:1.15)},rz(PI/2),move(x,.44,0));add(cyl(.2,.4,28),steel,rz(PI/2),move(x+.2,.44,0));}
    add(rod([-.6,.44,0],[.6,.44,0],.09,12),steel);
    add(box(1.02,.92,.8,.14),body,move(0,1.06,0));
    const q=sign(S,'</>',300,180,128);add(box(.72,.46,.06,.03),dark,move(0,1.1,.41));add(quad(.66,.4),{ink:3,flat:1,tone:1.1,edge:0,hole:(u,v)=>q(u,v)<.5},move(0,1.1,.448));
    add(cyl(.13,.22,20),steel,move(0,1.48,0));add(box(.98,.66,.74,.16),body,move(0,1.98,0));
    add(box(.78,.36,.05,.08),dark,move(0,1.98,.365));for(const x of[-.18,.18])add(lathe([[0,.03],[.1,.03],[.1,0]],24),{ink:3,flat:1,tone:1.12,edge:.4},rx(PI/2),move(x,1.99,.39));
    for(const x of[-1,1])add(cyl(.12,.1,20),red,rz(-PI/2*x),move(x*.48,1.98,0));
    add(cone(.4,.36,.2),dark,move(0,2.28,0));add(box(1.24,.07,1.24,.02),dark,ry(.62),move(0,2.51,0));add(ball(.05,10),red,move(0,2.56,0));
    add(tube(curve([[0,2.56,0],[.4,2.57,.36],[.68,2.52,.56],[.72,2.2,.6]],6),.022,6),red);add(cone(.08,.04,.22,14),red,move(.72,2.0,.6));
    add(tube(curve([[.5,1.32,0],[.86,1.2,.16],[1.08,1.46,.4]],7),.085,12),steel);add(ball(.13,14),blue,move(1.08,1.48,.42));
    add(tube(curve([[-.5,1.32,0],[-.86,1.1,.1],[-.92,.82,.4]],7),.085,12),steel);add(ball(.13,14),blue,move(-.92,.8,.42));
    const pen=[size(1.05),rz(-.42),rx(.12),move(1.08,1.5,.46)];
    add(lathe([[.1,.8],[.1,-.62]],6),{...red,edge:1},...pen);add(lathe([[.1,-.62],[.025,-.88]],6),m(3,1.0),...pen);add(lathe([[.028,-.86],[0,-.95]],6),dark,...pen);add(cyl(.105,.12,16),steel,move(0,.8,0),...pen);add(lathe([[0,.14],[.08,.12],[.1,.02],[.1,0]],16),m(4,.8),move(0,.92,0),...pen);
  };

  // AI Systems: an armillary sphere, the old machine for working out what comes next.
  const hoop=(R,r,seg=8)=>tube([...Array(72)].map((_,i)=>[R*cos(i/72*TAU),0,-R*sin(i/72*TAU)]),r,seg,{closed:true}),band=(R,h,t=.03)=>lathe([[R-t,-h],[R+t,-h],[R+t,h],[R-t,h],[R-t,-h]],96);
  const brass=m(0,.82,{shine:.6,spec:.7,tight:28}),deep=m(0,.36,{shine:.35,spec:.5}),core=m(1,.68,{shine:.25,spec:.6});
  const ticks=n=>(t,u,v)=>t*(v>.27&&v<.48&&((u*n)%1)<.28?.25:1);
  O.mind=(S,add)=>{
    add(lathe(curve([[0,.02],[.78,.02],[.82,.08],[.74,.15],[.5,.2],[.3,.28],[.16,.42],[.12,.62],[.2,.7],[.12,.78],[.1,.92]],5),56),deep);
    add(tube([...Array(30)].map((_,i)=>{const a=PI+i/29*PI;return[1.2*cos(a),1.98+1.2*sin(a)*.94,0];}),.055,10),brass);for(const x of[-1.2,1.2])add(ball(.09,12),brass,move(x,2.0,0));
    add(band(1.2,.07,.05),{...brass,tex:ticks(72)},move(0,1.98,0));add(hoop(1.09,.034),deep,rx(PI/2),move(0,1.98,0));
    add(rod([-.5,.86,0],[.5,3.1,0],.026,8),deep);add(ball(.06,10),core,move(.51,3.12,0));
  };
  O.mind.moving=(t)=>{const c=[0,1.98,0],tip=rz(-.42),a=t*.42;return[[band(.99,.05,.02),{...brass,ink:0,tex:ticks(48)},rx(.41),ry(a),tip,move(...c)],[hoop(.99,.026,6),brass,rx(PI/2),ry(a),tip,move(...c)],[hoop(.99,.026,6),brass,rx(PI/2),ry(a+PI/2),tip,move(...c)],[band(.7,.04,.02),core,rx(1.15),ry(-a*1.7),tip,move(...c)],[ball(.3,24),core,move(...c)],[ball(.1,12),deep,move(.7,0,0),ry(-a*1.7),rx(.2),tip,move(...c)]];};

  // NEBians: a street library with its badge on the roof, and someone asking a question beside it.
  const petal=(R,n,d,k=.07)=>slab([...Array(n*10)].map((_,i)=>{const a=i/(n*10)*TAU,r=R*(1+k*cos(a*n));return[r*cos(a),r*sin(a)];}),d,.02);
  O.nebians=(S,add)=>{
    const frame=m(0,.5,{shine:.2,spec:.35}),inside=m(0,.2),step=m(0,.72),W=2.5,shelf=[.3,1.02,1.74];
    add(box(3.1,.12,1.6,.03),step,move(0,.06,.1));add(box(2.8,.12,1.2,.03),m(0,.82),move(0,.18,0));
    add(box(W,2.2,.06,.01),inside,move(0,1.36,-.34));for(const x of[-W/2,0,W/2])add(box(.12,2.26,.8,.02),frame,move(x,1.36,0));
    for(const y of[...shelf,2.46])add(box(W+.12,.1,.8,.02),frame,move(0,y-.04,0));
    shelf.forEach((y,r)=>{for(const side of[0,1]){let x=(side?0:-W/2)+.11;const end=(side?W/2:0)-.09;for(let i=0;x<end-.09;i++){const w=.1+.07*rnd(i,r,side),h=.42+.17*rnd(i,r,side+4);if(x+w>end)break;if(rnd(i,r,side+7)>.1)add(box(w-.012,h,.5,.012),m([0,1,3,2,1,3][floor(6*rnd(i,r,side+9))],.62+.3*rnd(i,r,3),{spec:.2,tex:(t,u,v,X,Y)=>t*(abs(Y-y-h*.72)<.022?1.6:1)}),rz(rnd(i,r,side+2)>.86?-.1:0),move(x+w/2,y+.01+h/2,.08));x+=w;}}});
    add(slab([[-1.5,0],[1.5,0],[1.28,.24],[-1.28,.24]],1.06,.03),m(0,.38,{shine:.2,spec:.3}),move(0,2.5,0));add(rod([0,2.7,0],[0,3.0,0],.05,8),step);
    add(petal(.62,12,.2),m(0,.56,{shine:.25,spec:.45}),move(0,3.36,0));const q=sign(S,'N',200,200,170,600);add(quad(.86,.86),{ink:0,flat:1,tone:1.12,edge:0,hole:(u,v)=>q(u,v)<.5},move(0,3.36,.115));
    const b=[move(1.92,2.0,.35)];add(slab(curve([[-.52,-.24],[-.3,-.36],[-.36,-.62],[-.02,-.38],[.36,-.36],[.54,-.18],[.54,.2],[.36,.36],[-.36,.36],[-.54,.18]],4,true,.4),.16,.03),m(1,.7,{shine:.2,spec:.4}),...b);
    for(const x of[-.24,0,.24])add(ball(.07,12),m(0,1.1),move(x,0,.09),...b);
  };

  // LMS Platforms: a stack of books, and progress growing out of the open one.
  const book=(add,w,h,d,ink,y,turn,x=0)=>{const o=[ry(turn),move(x,y,0)],c=m(ink,.62,{spec:.25}),pg=m(0,1.0,{tex:(t,u,v,X,Y)=>t*(.82+.2*(sin(Y*190)>0?1:0))});
    add(box(w,.045,d,.012),c,move(0,.022,0),...o);add(box(w,.045,d,.012),c,move(0,h-.022,0),...o);add(box(w-.12,h-.09,d-.1,.005),pg,move(.02,h/2,0),...o);
    add(lathe([[.0,d/2],[h/2,d/2],[h/2,-d/2],[0,-d/2]],20,{from:PI/2,to:PI*1.5}),{...c,tex:(t,u,v)=>t*(abs(v-.3)<.03||abs(v-.7)<.03?1.5:1)},rx(PI/2),move(-w/2,h/2,0),...o);};
  O.books=(S,add)=>{
    book(add,2.3,.34,1.6,0,0,.06);book(add,2.1,.28,1.5,1,.34,-.16,.05);book(add,2.16,.36,1.48,2,.62,.12,-.04);book(add,1.96,.26,1.4,3,.98,-.05,.03);
    const pageY=1.28,leaf=s=>grid(20,6,(u,v)=>[s*u*1.16,.02+.2*sin(PI*pow(u,.62))*(1-u*.4),(v-.5)*1.5]),ink=m(0,1.08,{edge:.9,tex:(t,u,v)=>u>.14&&u<.86&&v>.12&&v<.88&&((v*9)%1)<.34&&(u<.62+.24*rnd(floor(v*9),3))?.32:t});
    const o=[ry(.04),move(0,pageY,0)];for(const s of[-1,1]){add(leaf(s),ink,...o);add(leaf(s),m(0,.8),move(0,-.05,0),...o);}add(box(2.4,.05,1.6,.02),m(2,.5),move(0,-.03,0),...o);
    [[-.72,.34,0],[-.32,.62,2],[.36,.95,3],[.78,1.36,1]].forEach(([x,h,i])=>add(box(.27,h,.27,.03),m(i,.72,{spec:.3,rim:.2}),move(x,h/2+.17,-.12),...o));
    add(tube(curve([[-.72,.66,-.12],[-.32,.95,-.12],[.36,1.28,-.12],[.78,1.72,-.12]],8),.03,8),m(0,.3),...o);add(ball(.09,12),m(1,.75,{spec:.5}),move(.78,1.74,-.12),...o);
    add(grid(2,10,(u,v)=>[.1+(u-.5)*.13,.2-(v>.4?pow((v-.4)/.6,1.3)*.75:0),.1+v*1.1-(v>.6?(v-.6)*.55:0)]),m(1,.72,{edge:.8}),...o);
  };

  // School Systems: a schoolhouse with its bell.
  O.school=(S,add)=>{
    const wall=m(0,1.02,{tex:(t,u,v,X,Y,Z)=>t*(((Y*9)%1)<.1||(((X+Z)*4.5+(floor(Y*9)&1)*.5)%1+1)%1<.05?.8:1)}),roof=m(1,.62,{tex:(t,u,v,X,Y,Z)=>t*(.82+.3*((((Y*8)%1)+1)%1))}),dark=m(0,.18,{flat:1,edge:.4}),trim=m(0,.7),base=m(0,.55);
    add(box(3.0,.14,1.7,.03),base,move(0,.07,0));add(box(2.76,1.02,1.4,.02),wall,move(0,.65,0));
    const gable=slab([[-.86,0],[.86,0],[0,.62]],2.96,.02);add(gable,roof,ry(PI/2),move(0,1.14,0));
    add(box(.92,1.8,.5,.02),wall,move(0,1.04,.62));for(const x of[-.36,.36])for(const z of[.44,.8])add(box(.12,.62,.12,.02),trim,move(x,2.22,z));add(box(.96,.1,.54,.02),trim,move(0,1.95,.62));add(box(.98,.1,.58,.02),trim,move(0,2.55,.62));
    add(lathe([[0,.72],[.74,0],[0,0]],4),roof,ry(PI/4),move(0,2.6,.62));add(ball(.06,10),m(3,.95,{spec:.5}),move(0,3.34,.62));
    add(box(.44,.72,.05,.02),dark,move(0,.52,.88));add(rod([0,.18,.92],[0,.86,.92],.012,5),trim);
    const c=lathe([[0,.05],[.17,.05],[.2,0]],32);add(c,m(0,1.1),rx(PI/2),move(0,1.4,.86));add(rod([0,1.4,.93],[0,1.53,.93],.014,5),dark);add(rod([0,1.4,.93],[.09,1.36,.93],.014,5),dark);
    for(const x of[-1.12,-.72,.72,1.12]){add(box(.25,.48,.04,.01),dark,move(x,.7,.71));add(box(.3,.05,.08,.01),trim,move(x,.43,.73));add(box(.02,.46,.03),m(0,1.0),move(x,.7,.74));add(box(.24,.02,.03),m(0,1.0),move(x,.72,.74));}
    for(const z of[-.35,.35])add(box(.04,.48,.26,.01),dark,move(-1.39,.7,z));for(let i=0;i<3;i++)add(box(.8+.16*i,.06,.18,.01),base,move(0,.13-.045*i,.96+.13*i));
  };
  const bell=lathe(curve([[0,0],[.07,-.01],[.12,-.08],[.14,-.24],[.2,-.34],[.19,-.36],[0,-.34]],4),26);
  O.school.moving=t=>{const a=.42*sin(t*2.6);return[[bell,m(3,.86,{shine:.4,spec:.7}),rz(a),move(0,2.48,.62)],[ball(.05,8),m(0,.3),move(0,-.38,0),rz(a*1.5),move(0,2.48,.62)]];};

  // SaaS Tools: a shop till. Someone comes back every month and it rings.
  const crank=join(rod([0,0,0],[.2,0,0],.05,10),rod([.2,0,0],[.2,-.36,.1],.04,8),rod([.2,-.36,.1],[.42,-.36,.1],.07,12));
  O.till=(S,add)=>{
    const shell=m(4,.66,{shine:.3,spec:.45}),steel=m(0,.86,{shine:.6,spec:.6}),dark=m(0,.2,{shine:.2}),wood=m(0,.42,{tex:(t,u,v,X,Y,Z)=>t*(.85+.25*noise(X*3,Y*22+Z*2,3))});
    add(box(2.3,.5,1.7,.05),wood,move(0,.25,0));add(box(2.0,.32,.5,.04),steel,move(0,.27,.8));add(box(1.86,.2,.46),dark,move(0,.34,.82));add(ball(.07,12),m(3,.95,{spec:.6}),move(0,.26,1.07));
    for(let i=0;i<5;i++)add(cyl(.13,.05+.04*(i%3),18,.01),m(3,.92,{shine:.4,spec:.6}),move(-.72+i*.36,.3,.86));
    const prof=[[-.74,0],[.7,0],[.74,.2],[.52,.5],[.1,.92],[-.02,1.1],[-.16,1.46],[-.62,1.5],[-.74,1.2]];add(slab(curve(prof,4,true,.5),2.06,.06),shell,ry(-PI/2),move(0,.5,0));
    for(const x of[-1.04,1.04])add(slab(curve(prof.map(([a,b])=>[a*1.05,b*1.04-.01]),4,true,.5),.07,.02),steel,ry(-PI/2),move(x,.5,0));
    for(let r=0;r<4;r++)for(let c=0;c<6;c++){const z=.62-r*.17,y=.92+r*.165,k=c===5;add(lathe([[0,.13],[.066,.13],[.075,.1],[.05,.07],[.03,0]],16),k?m(1,.72,{spec:.5}):m(0,1.05,{spec:.4}),rx(.76),move(-.74+c*.29,y,z));}
    const q=sign(S,'रु ३६५',420,130,96);add(box(1.5,.52,.4,.05),shell,move(0,2.14,-.34));add(box(1.3,.36,.03),dark,move(0,2.14,-.13));add(quad(1.24,.36),{ink:3,flat:1,tone:1.1,edge:0,hole:(u,v)=>q(u,v)<.5},move(0,2.14,-.105));
    add(slab(curve([[-.76,0],[.76,0],[.6,.16],[.24,.2],[0,.34],[-.24,.2],[-.6,.16]],5,true,.3),.12,.03),steel,move(0,2.4,-.34));
  };
  O.till.moving=t=>{const c=t%5,a=c<1.2?-TAU*step(0,1.2,c):0;return[[crank,m(0,.8,{shine:.6,spec:.6}),rx(a),move(1.08,1.12,.1)]];};

  // Enterprise Software: a lighthouse. The light does not go out.
  O.lighthouse=(S,add)=>{
    const wall={...m(0,1.05,{spec:.12}),ink:(u,v,X,Y)=>1,tex:(t,u,v)=>t};
    const r=y=>mix(.66,.4,pow(y/2.4,.85));for(let i=0;i<6;i++){const a=i*.4,b=a+.4;add(lathe([[r(a),a],[r(b),b]],52),i%2?m(0,1.08,{spec:.1}):m(1,.64,{spec:.15}),move(0,.12,0));}
    add(cone(.92,.8,.14,52),m(0,.6));add(lathe([[.4,0],[.62,.04],[.62,.12],[.4,.12]],44),m(0,.45),move(0,2.5,0));
    for(let i=0;i<14;i++){const a=i/14*TAU;add(rod([.58*cos(a),2.6,.58*sin(a)],[.58*cos(a),2.82,.58*sin(a)],.014,4),m(0,.4));}add(hoop(.58,.018,5),m(0,.4),move(0,2.82,0));
    add(cyl(.3,.1,28),m(0,.5),move(0,2.6,0));add(lathe([[0,.22],[.13,.18],[.17,0],[.13,-.18],[0,-.22]],22),{ink:3,flat:1,tone:1.12,edge:.4,cast:false},move(0,2.94,0));
    for(let i=0;i<8;i++){const a=i/8*TAU;add(rod([.31*cos(a),2.7,.31*sin(a)],[.31*cos(a),3.2,.31*sin(a)],.018,5),m(0,.3));}
    add(lathe(curve([[.4,0],[.34,.1],[.2,.26],[.05,.34],[0,.36]],5),36),m(1,.58,{shine:.2,spec:.4}),move(0,3.18,0));add(rod([0,3.5,0],[0,3.8,0],.02,6),m(0,.4));add(ball(.05,8),m(0,.5),move(0,3.58,0));
    add(box(.3,.52,.12,.03),m(0,.22),move(0,.4,.6));for(const[y,a]of[[1.1,.25],[1.7,-.3]])add(box(.16,.26,.1,.03),m(0,.2),move(0,y,r(y)-.0),ry(a));
    add(box(1.0,.62,.8,.02),m(0,1.0),move(1.1,.42,-.1));add(slab([[-.52,0],[.52,0],[0,.38]],1.12,.02),m(1,.58),ry(PI/2),move(1.1,.73,-.1));add(box(.2,.26,.04),m(0,.2),move(1.0,.44,.31));
  };
  // The beam, in loose dots, sweeping round.
  O.lighthouse.live=(S,g,t,k,p,r)=>{const a=t*.7,c=cos(a),d=sin(a);for(let i=0;i<150;i++){const q=rnd(i,1),s=i%2?1:-1,l=pow(q,.8)*r,w=(rnd(i,2)-.5)*l*.24;if(rnd(i,floor(t*7),3)<.35)continue;const f=.35+.65*abs(c);k.dotAt(p[0]+s*c*l,p[1]+w+d*l*.1,2+3*q,{ink:'amber',level:S.dark?4:2,alpha:(1-q)*f*1.1});}};

  const list=['academy','mind','nebians','books','school','till','lighthouse'],lamp=[0,2.94,0];

  // A plate of one object: camera, ground, light, and marks rising either side.
  const still=(name,o,draw,moving,live)=>P.define(name,{h:o.h||750,faces:[500,600],build(S){
    S.cam={eye:o.eye||[-3,3.6,10.4],to:o.to||[0,1.3,0],lens:(o.lens||2.4)*1.1,shift:[0,0]};S.light=o.light||[-.6,1,.7];S.reach=o.reach||4;S.ground=0;S.ao=.5;S.shadow=1100;const t=ry(o.turn??-.3);
    draw(S,(a,b,...q)=>S.add(a,b,...q,t));if(moving)S.moving=T=>moving(T).map(([a,b,...q])=>[a,b,...q,t]);if(live)S.live=(g,T,k)=>live(S,g,T,k,p=>S.project(at(place(t),p)));
  }});
  P.still=still;
  P.objects=O;P.objectNames=list;P.solids={cyl,cone,m,sign,hoop,band};

  // One product on its own, for its card and its page.
  const views={academy:{to:[.1,1.3,0],lens:2.7,turn:-.28},mind:{to:[0,1.62,0],lens:2.5,turn:.2},nebians:{to:[.3,1.8,0],lens:2.05,turn:-.02},books:{to:[0,1.42,0],lens:2.45,turn:-.3},school:{to:[0,1.58,0],lens:2.3,turn:-.42},till:{to:[.05,1.18,0],lens:2.75,turn:-.5},lighthouse:{to:[.3,1.86,0],lens:2.05,turn:-.35}};
  const words={academy:['if','for','+','=',':)','*'],mind:['+','·','*','अ','=','~'],nebians:['?','·','+','क','?','·'],books:['अ','+','क','·','*','ख'],school:['·','+','*','·'],till:['रु','+','·','रु','*'],lighthouse:['·','+','·','*']};
  for(const n of list)P.define(n,{h:750,faces:[500,600],build(S){
    const v=views[n];S.cam={eye:[-3.0,3.6,10.4],to:v.to,lens:v.lens,shift:[0,0]};S.light=[-.6,1,.7];S.reach=4;S.ground=0;S.ao=.5;S.shadow=1100;
    const turn=ry(v.turn),add=(mesh,mat,...o)=>S.add(mesh,mat,...o,turn);O[n](S,add);
    if(O[n].moving)S.moving=t=>O[n].moving(t).map(([a,b,...o])=>[a,b,...o,turn]);
    S.live=(g,t,k)=>{if(O[n].live)O[n].live(S,g,t,k,S.project(lamp),620);
      const w=words[n];for(let i=0;i<20;i++){const ph=(t*.045+rnd(i,7))%1,s=i%2?1:-1,x=600+s*(250+rnd(i,8)*230)+18*sin(t*.4+i),y=600-ph*470,c=w[i%w.length];const nep=/[ऀ-ॿ]/.test(c);k.type(c,x,y,{ink:i%3?'blue':'red',size:14+9*rnd(i,9),alpha:min(1,ph*4)*(1-ph)*.7,...(nep?{font:P.NEPALI}:{})});}};
  }});

  // ---- Islands: the same six, each on its own rock. Seen from far away so that they can slide past each other.
  const rock=(R,seed)=>grid(72,16,(u,v)=>{const a=u*TAU,k=1+.13*noise(cos(a)*1.4+seed,sin(a)*1.4,5)+.05*noise(cos(a)*5+seed,sin(a)*5,6);let r,y;if(v<.5){const q=v*2;r=R*k*q;y=.03*noise(cos(a)*q*3+seed,sin(a)*q*3,8)*q-.1*pow(q,8);}else{const q=(v-.5)*2,j=1+.06*noise(a*7,q*6+seed,9);r=R*k*(1+.05*sin(q*9)-.12*q)*j;y=-.1-.72*q;}return[r*cos(a),y,-r*sin(a)];},{loopU:true});
  const tree=(add,x,z,h,seed)=>{add(tube([[x,0,z],[x+.03,h*.5,z]],.04,6),m(0,.35));for(let i=0;i<4;i++)add(ball(h*(.24-.03*i),12),m(2,.6,{tex:(t,u,v)=>t*(.75+.5*rnd(floor(u*14),floor(v*9),seed+i))}),move(x+.12*h*(rnd(i,seed)-.5),h*(.52+.17*i),z+.12*h*(rnd(i,seed,2)-.5)));};
  const land=(S,add,R,seed)=>{add(rock(R,seed),{ink:(u,v,X,Y)=>v<.47?2:0,tone:.92,spec:.05,edge:.8,tex:(t,u,v,X,Y,Z)=>v<.47?t*(.86+.2*noise(X*5,Z*5,seed)):t*(.5+.4*fbm(X*2.4+Z*2,Y*7,seed,4))});};
  const isle={academy:[.86,1],mind:[.8,2],nebians:[.72,7],books:[.84,3],school:[.82,4],till:[.86,5],lighthouse:[.84,6]};
  const spots=[[-1.5,.5],[1.52,-.5],[-1.2,-1.0],[1.3,.95]];
  function isleOn(S,n,i,...ops){
    const[s,seed]=isle[n],add=(mesh,mat,...o)=>S.add(mesh,mat,...o,...ops),up=(mesh,mat,...o)=>S.add(mesh,mat,...o,size(s),ry(-.3),move(0,.02,0),...ops);
    land(S,add,1.95,seed);O[n](S,up);
    spots.forEach(([x,z],q)=>{if(rnd(seed,q)<.62)tree(add,x,z,.5+.36*rnd(seed,q,4),seed*7+q);});
    [[.5,1.42],[-.7,1.5]].forEach(([x,z],q)=>{if(rnd(seed,q,9)<.75)add(person({armL:.4+2*rnd(seed,q,3)*(q?1:0),armR:.3}),m(q?0:1,q?.3:.6),size(.36),ry(rnd(seed,q,5)*2-1),move(x+.3*rnd(seed,q,6),.01,z));});
  }
  // Water lies around the rock in broken strokes.
  const shore=(S,y0,R,q)=>({W,H,k,ox,oy,tone,ink,gloss,id})=>{const c=S.project([0,y0,0]),rx0=S.project([R,y0,0])[0]-c[0],ry0=rx0*q;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;if(id[i])continue;const X=(x-ox)/k,Y=(y-oy)/k,dx=(X-c[0])/rx0,dy=(Y-c[1])/ry0,e=hypot(dx,dy);if(e>1.62||Y<c[1]-ry0*.55)continue;
    const n=noise(X*.012+3,Y*.2,31)+.45*noise(X*.05,Y*.33,7),d=n-.12-1.15*max(0,e-1)-(dy<0?.35*-dy:0);if(d>0){tone[i]=S.dark?.34+.3*d:.42-.32*d;ink[i]=0;gloss[i]=0;}}};
  const far={eye:[0,30,52],lens:9.2};
  for(const n of list)P.define('isle:'+n,{w:600,h:600,faces:[500,600],build(S){
    S.cam={eye:far.eye,to:[0,1.12,0],lens:far.lens*1.86,shift:[0,26]};S.light=[-.6,1,.62];S.reach=3.6;S.ao=.45;S.shadow=1000;S.sweep=.2;S.grain=.07;isleOn(S,n,0);
    S.after=shore(S,-.62,2,.52);
    const s=isle[n][0],turn=[size(s),ry(-.3),move(0,.02,0)];if(O[n].moving)S.moving=t=>O[n].moving(t).map(([a,b,...o])=>[a,b,...o,...turn]);
    if(O[n].live)S.live=(g,t,k)=>O[n].live(S,g,t,k,S.project(at(place(...turn),lamp)),300);
  }});
  // A plank bridge from one shore to the next: one rising to the right, one falling.
  for(const[d,s]of[['up',1],['down',-1]])P.define('span:'+d,{w:300,h:300,build(S){
    S.cam={eye:far.eye,to:[0,.1,0],lens:far.lens*1.86*2,shift:[0,0]};S.light=[-.6,1,.62];S.reach=2.4;S.ao=.35;S.sweep=0;S.grain=.07;
    const L=(q)=>[mix(-1.18,1.18,q),.05+.42*sin(q*PI),mix(1.18,-1.18,q)*s],yaw=PI/4*s,side=[sin(yaw)*.2,0,cos(yaw)*.2],wood=m(0,.72),rail=m(1,.6),n=20;
    for(let i=0;i<n;i++){const q=(i+.5)/n;S.add(box(.15,.045,.44,.01),{...wood,tone:.66+.24*rnd(i,s)},rz(.4*cos(q*PI)),ry(yaw),move(...L(q)));}
    for(const e of[-1,1]){const pts=[...Array(7)].map((_,i)=>{const p=L(i/6);return[p[0]+side[0]*e,p[1]+.26,p[2]+side[2]*e];});S.add(tube(curve(pts,4),.024,6),rail);for(let i=0;i<7;i++)S.add(rod([pts[i][0],pts[i][1]-.28,pts[i][2]],pts[i],.02,5),rail);}
    const w=person({armL:.5,armR:-.4,hip:.25,knee:.2}),mat=m(1,.6);S.movingKey=t=>floor(t*8)/8;S.moving=t=>{const f=floor(t*8)/8,q=(f*.07+(s>0?.3:.7))%1,p=L(q);return[[w,mat,size(.36),ry(yaw+PI/2),move(p[0],p[1]+.03+.02*abs(sin(f*6)),p[2])]];};
  }});
  // Everything on one shore: the about page and the share card.
  P.define('village',{faces:[500,600],build(S){
    S.cam={eye:[-2,26,46],to:[0,.7,.2],lens:5.9,shift:[0,-14]};S.light=[-.6,1,.62];S.reach=7;S.ao=.4;S.shadow=1500;S.sweep=.2;S.grain=.07;
    const pts=[[-4.7,.7],[-3.2,-1.4],[-1.6,.95],[-.1,-1.4],[1.55,1.0],[3.1,-1.3],[4.7,.75]],base=grid(120,16,(u,v)=>{const a=u*TAU,k=1+.1*noise(cos(a)*2+3,sin(a)*2,5)+.04*noise(cos(a)*8,sin(a)*8,6);let r,y;if(v<.5){r=v*2;y=-.1*pow(r,10);}else{const q=(v-.5)*2;r=1.0-.05*q+.02*noise(a*20,q*5,3);y=-.1-.8*q;}return[6.5*k*r*cos(a),y,-3.1*k*r*sin(a)];},{loopU:true});
    const way=curve(pts,10),near=(X,Z)=>way.reduce((b,p)=>min(b,hypot(p[0]-X,p[1]-Z)),9);
    S.add(base,{ink:(u,v,X,Y,Z)=>v<.47?near(X,Z-.45)<.24+.05*noise(X*4,Z*4,2)?3:2:0,tone:.92,spec:.05,edge:.8,tex:(t,u,v,X,Y,Z)=>v<.47?t*(.88+.2*noise(X*4,Z*4,5)):t*(.5+.4*fbm(X*2+Z*2,Y*6,5,4))});
    const T=n=>[size(.56),ry(-.3),move(pts[list.indexOf(n)][0],0,pts[list.indexOf(n)][1]-.35)];for(const n of list)O[n](S,(mesh,mat,...o)=>S.add(mesh,mat,...o,...T(n)));
    for(let i=0;i<26;i++){const a=rnd(i,1)*TAU,q=.72+.2*rnd(i,2),x=6.2*q*cos(a),z=2.9*q*sin(a);if(pts.some(p=>hypot(p[0]-x,p[1]-.35-z)<1.05)||near(x,z-.45)<.45)continue;tree((a,b,...o)=>S.add(a,b,...o),x,z,.45+.3*rnd(i,3),i);}
    for(let i=0;i<9;i++){const p=way[floor(rnd(i,11)*(way.length-1))];S.add(person({armL:.4,armR:.5+rnd(i,3)}),m(i%2?0:1,i%2?.28:.6),size(.27),ry(rnd(i,4)*3),move(p[0]+.1,.0,p[1]+.45));}
    S.after=shore(S,-.7,6.4,.3);
    S.moving=t=>list.flatMap(n=>O[n].moving?O[n].moving(t).map(([a,b,...o])=>[a,b,...o,...T(n)]):[]);S.live=(g,t,k)=>O.lighthouse.live(S,g,t,k,S.project(at(place(...T('lighthouse')),lamp)),330);
  }});
})(globalThis);
