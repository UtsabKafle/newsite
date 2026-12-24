// The drawings that open the three research articles on ai.consicalabs.com.
// "Who decides how you write Nepali?": one spelling in, several roads out.
(({InkPress:P})=>{
  const {clamp,mix,step,rnd,noise,fbm,curve,tube,lathe,grid,join,bend,ball,slab,box,rod,move,rx,ry,rz,size,place,at,TAU,PI}=P.K,{sin,cos,abs,floor,hypot,pow}=Math;
  P.define('signpost',{faces:[500],w:960,h:600,tint:['#E4F0E3','#162419'],build(S){
    S.cam={eye:[-1.4,1.7,9.6],to:[.05,2.28,0],lens:2.0,shift:[0,0]};S.light=[-.55,.8,.8];S.reach=4.8;S.ground=0;S.groundInk=2;S.ao=.5;
    const grain=(t,u,v,X,Y,Z)=>t*(.72+.4*pow(abs(sin(u*TAU*3+2.2*noise(u*6,Y*1.1,3))),.6))+.08*noise(u*50,Y*3,4);
    const post={ink:0,tone:.62,tex:grain,spec:.1},iron={ink:0,tone:.3,shine:.4,spec:.6};
    S.add(tube(curve([[0,-.1,0,.2],[.02,1,0,.175],[-.02,2.4,0,.165],[0,3.9,0,.155]],8),null,28,{shape:a=>1+.05*sin(a*3)}),post);S.add(lathe([[0,.34],[.08,.3],[.21,.06],[.23,0],[.17,-.03]],28),iron,move(0,3.92,0));
    // Arms: Latin comes in from the left, the possible readings leave to the right.
    const arm=(txt,W,H,dir)=>{const h=H/2,t=dir*W;const poly=[[0,-h],[t-dir*.34,-h],[t,0],[t-dir*.34,h],[0,h],[dir*.06,0]];const m=P.setType(S,512,160,g=>{g.font=(txt.charCodeAt(0)>2000?P.NEPALI.replace('SIZE',104):'500 104px Poppins,sans-serif');g.fillText(txt,dir>0?236:276,88);});return[slab(poly,.13,.02),(t,u,v,X,Y,Z)=>t,m];};
    const put=(txt,W,H,dir,ink,...ops)=>{const[mesh,,m]=arm(txt,W,H,dir);S.add(mesh,{ink,tone:.86,spec:.12,tex:(t,u,v,X,Y,Z)=>t*(.84+.2*abs(sin(v*9+2.4*noise(u*3,v*5,7)))),edge:.9},...ops);const pw=W-.42,ph=pw*160/512;S.add(grid(1,1,(u,v)=>[(dir>0?.14:-W+.28)+u*pw,ph*(.5-v),.069]),{ink:0,flat:1,tone:.02,edge:0,cast:false,glint:0,hole:(u,v)=>m(u,v)<.45},...ops);for(const y of[-.12,.12])S.add(ball(.032,8),iron,move(dir*.13,y,.075),...ops);};
    put('pani',2.35,.72,-1,0,rz(.035),ry(.2),move(.12,3.36,.16));
    put('पनि',2.3,.72,1,2,rz(.05),ry(.32),move(-.12,2.95,.17));
    put('पानी',2.55,.76,1,1,rz(-.045),ry(-.12),move(-.12,2.14,.18));
    put('पाणि',2.0,.66,-1,2,rz(-.06),ry(-.3),move(.12,2.42,.16));
    // A bird who has seen people argue about this before.
    const B=[ry(.25),move(1.3,3.44,-.2)],crow={ink:0,tone:.26,shine:.2,spec:.4,tight:12,rim:.3};
    S.add(tube(curve([[-.62,.02,0,.03],[-.36,.13,0,.11],[-.08,.25,0,.19],[.14,.36,0,.17],[.25,.5,0,.125],[.3,.57,0,.11]],8),null,22),crow,...B);S.add(ball(.14,18),crow,move(.32,.6,0),...B);S.add(tube([[.42,.6,0,.055],[.54,.58,0,.035],[.64,.55,0,.008]],null,10),{ink:3,tone:.6},...B);S.add(ball(.024,8),{ink:0,tone:1.2,flat:1},move(.38,.64,.12),...B);
    S.add(slab(curve([[-.66,-.02],[-.3,.02],[.02,.18],[.06,.32],[-.12,.34],[-.42,.16]],5,true),.04,.012),{...crow,tone:.16},move(0,0,.17),...B);for(const z of[-.05,.05])S.add(rod([0,.1,z],[.02,-.06,z],.014,5),iron,...B);
    // Grass and stones at the foot.
    for(let i=0;i<120;i++){const a=rnd(i,1)*TAU,r=.18+1.15*rnd(i,2)*rnd(i,3),x=r*cos(a)*1.7,z=r*sin(a)*.8,h=.14+.34*rnd(i,4)*(1-r*.4),b=.18*(rnd(i,5)-.5);S.add(tube(curve([[x,0,z,.016],[x+b*.4,h*.6,z,.012],[x+b*1.6,h,z,.003]],3),null,4),{ink:2,tone:.35+.4*rnd(i,6),edge:0});}
    for(const[x,z,r]of[[-.62,.4,.2],[.7,.35,.15],[.35,.62,.1],[-1.1,.1,.12]])S.add(grid(26,14,(u,v)=>{const a=u*TAU,b=(v-.5)*PI,k=r*(1+.2*noise(cos(a)*2+x*9,sin(b)*2+sin(a),3));return[k*1.3*cos(b)*cos(a),k*.8*sin(b),-k*cos(b)*sin(a)];},{loopU:true}),{ink:0,tone:.78,tex:(t,u,v)=>t*(.85+.3*noise(u*12,v*9,5))},move(x,r*.45,z));
    S.live=(g,t,k)=>{const{type,dotAt}=k;const L=['p','a','n','i'],D=['प','नि','पा','नी','पा','णि'];
      for(let i=0;i<12;i++){const ph=(t*.08+i/12)%1,x=20+230*ph,y=170+70*(rnd(i,1)-.5)+8*sin(t+i);type(i%3===2?'·':L[i%4],x,y,{ink:i%4?'blue':'green',level:S.dark?4:1,size:22,alpha:Math.min(1,ph*5)*step(1,.65,ph),font:'500 SIZEpx Poppins,sans-serif'});}
      for(let i=0;i<14;i++){const ph=(t*.075+i/14)%1,lane=i%3,y0=lane?330:200,x=(lane===2?300:730)+(lane===2?-1:1)*220*ph,y=(lane===0?205:lane===1?350:310)+50*(rnd(i,2)-.5)+8*sin(t*1.2+i)-20*ph;type(i%5===4?'+':D[lane*2+i%2],x,y,{ink:lane===1?'red':'green',level:S.dark?4:1,size:19+9*ph,alpha:Math.min(1,ph*5)*(1-ph),font:P.NEPALI});}
      [[80,70,'+'],[190,60,'·'],[860,80,'*'],[900,470,'+'],[90,470,'·'],[700,520,'·']].forEach(([x,y,c],i)=>type(c,x,y+3*sin(t*.6+i),{ink:i%3?'green':'blue',level:S.dark?3:2,size:17,alpha:.3+.5*(.5+.5*sin(t*1.3+i*1.9))}));};
  }});
})(globalThis);
// "What do we mean by a small voice model?": one tune, four sizes of bell, one for each release.
(({InkPress:P})=>{
  const {clamp,mix,step,rnd,noise,fbm,curve,tube,lathe,grid,join,bend,ball,slab,box,rod,move,rx,ry,rz,size,place,at,TAU,PI}=P.K,{sin,cos,abs,floor,hypot,pow}=Math;
  P.define('bells',{w:960,h:600,tint:['#FBE5E6','#2D1A20'],build(S){
    S.cam={eye:[-2.6,1.5,9.8],to:[.1,2.02,0],lens:2.0,shift:[0,0]};S.light=[-.5,.9,.8];S.reach=4.8;S.ground=0;S.groundInk=4;S.ao=.55;S.sweep=.42;
    const wood={ink:0,tone:.46,shine:.22,spec:.4,tight:16,rim:.15,tex:(t,u,v,X,Y,Z)=>t*(.84+.2*noise(X*1.4+Y*9,Y*2+Z*12,3))},iron={ink:0,tone:.6,shine:.65,spec:.6};
    for(const x of[-2.62,2.62]){S.add(lathe([[0,0],[.52,0],[.52,.1],[.4,.17],[.2,.24],[.15,.4],[.12,.7],[.17,.82],[.12,.94],[.1,2.2],[.13,3.0],[.17,3.12],[.12,3.24],[.13,3.62]],36),wood,move(x,0,0));S.add(lathe([[.15,0],[.2,.06],[.13,.14],[.16,.26],[.1,.42],[0,.47]],28),wood,move(x,3.72,0));}
    S.add(tube([[-3.0,3.66,0,.12],[3.0,3.66,0,.12]],null,26),wood);for(const x of[-3.04,3.04])S.add(ball(.17,16),wood,move(x,3.66,0));
    // Bell profile, thick at the lip; every one is the same drawing at another scale.
    const prof=curve([[.0,1.02],[.2,1.02],[.36,.97],[.46,.84],[.5,.62],[.56,.36],[.68,.12],[.82,-.02],[.86,-.08],[.8,-.1],[.7,-.05],[.56,.12]],6),bell=lathe(prof,48),deco=(t,u,v,X,Y)=>{return t;};
    const band=(t,u,v)=>{const y=v;const line=q=>abs(y-q)<.006;if(line(.36)||line(.4)||line(.60)||line(.645))return .08;if(y>.40&&y<.60){const c=((u*18)%1)-.5,d=(y-.5)*9,r=hypot(c,d*.55);return r<.2?t+.3:r<.32?.12:abs(c)>.46?.2:t*.9;}return t*(1+.05*sin(u*300));};
    const M={ink:4,tone:.68,shine:.58,spec:.8,tight:26,rim:.2,tex:band},R={ink:1,tone:.62,shine:.5,spec:.8,tight:26,rim:.2,tex:band};
    const list=[[-1.62,1.16,M],[-.1,.86,M],[1.06,.61,R],[1.88,.38,M]];
    const crown=join(tube([...Array(22)].map((_,i)=>[.13*cos(i/22*TAU),1.13+.13*sin(i/22*TAU),0]),.045,8,{closed:true})),clap=join(rod([0,.8,0],[0,-.06,0],.03,8),bend(ball(.12,16),move(0,-.14,0)));
    const y0=3.54;for(const[x,s]of list){S.add(tube([...Array(26)].map((_,i)=>[0,.17*sin(i/26*TAU),.17*cos(i/26*TAU)]),.035,8,{closed:true}),iron,move(x,3.62,0));}
    const q=t=>floor(t*14)/14;
    // They ring in turn, biggest to smallest.
    const swing=(i,t)=>{const c=((t*.42-i*.13)%1+1)%1;return .2*sin(c*TAU*2.2+.4)*Math.exp(-c*2.3);};
    S.movingKey=t=>list.map((_,i)=>Math.round(swing(i,q(t))*45)).join();S.moving=t=>{t=q(t);return list.flatMap(([x,s,m],i)=>{const a=swing(i,t),hang=[move(0,-1.24,0),size(s),rz(a),move(x,y0,0)];return[[bell,m,...hang],[crown,iron,...hang],[clap,iron,move(0,-.0,0),rz(0),move(0,-1.24,0),size(s),rz(a*1.7),move(x,y0,0)]];});};
    // Shadows for things that move are laid once, at rest.
    const still=list.map(([x,s])=>bend(bell,place(move(0,-1.24,0),size(s),move(x,y0,0))));S.add(join(still),{ink:4,tone:.2,edge:0,hole:()=>true});
    // Each bell's pull cord ends in the same red bead.
    for(const[x,s]of list){const y=y0-1.4*s;S.add(rod([x,y,0],[x,y-.55,0],.012,5),{ink:0,tone:.3,edge:0});S.add(ball(.07,12),{ink:1,tone:.62,spec:.8},move(x,y-.6,0));}
    S.live=(g,t,k)=>{const{type,dotAt,col}=k;list.forEach(([x,s],i)=>{const c=((t*.42-i*.13)%1+1)%1,p=S.project([x,y0-1.36*s,0]);g.strokeStyle=col('pink',S.dark?3:1);g.lineWidth=2.2;g.setLineDash([3,6]);for(let j=0;j<3;j++){const r=(40+j*20+c*90)*s+12;g.globalAlpha=max0(1-c*1.5)*(.8-.2*j);g.beginPath();g.arc(p[0],p[1],r,.55,PI-.55);g.stroke();}g.setLineDash([]);g.globalAlpha=1;
        const w=['न','म','स्ते','सा','रे'][i];const ph=c;type(w,p[0]+30*s*sin(i*2+t),p[1]+34+150*ph*(.5+s*.5),{ink:i%2?'blue':'pink',level:S.dark?4:1,size:15+26*s,alpha:Math.min(1,ph*8)*max0(1-ph*1.25),font:P.NEPALI});});
      [[70,80,'+'],[900,90,'*'],[880,430,'·'],[60,330,'·'],[480,40,'+'],[930,250,'+']].forEach(([x,y,c],i)=>type(c,x,y+3*sin(t*.6+i),{ink:i%3?'pink':'blue',level:S.dark?3:2,size:17,alpha:.3+.5*(.5+.5*sin(t*1.3+i*1.9))}));};
    function max0(v){return v>0?v:0;}
  }});
})(globalThis);
// "What did the model actually hear?": the recording, the headphones, the marked-up page.
(({InkPress:P})=>{
  const {clamp,mix,step,rnd,noise,fbm,curve,tube,lathe,grid,join,bend,ball,slab,box,rod,move,rx,ry,rz,size,place,at,TAU,PI}=P.K,{sin,cos,abs,floor,hypot,pow}=Math;
  P.define('headphones',{faces:[500],w:960,h:600,tint:['#FCF0D5','#2C2311'],build(S){
    S.cam={eye:[-2.9,4.9,8.2],to:[.05,.98,.1],lens:1.84,shift:[0,-4]};S.light=[-.6,1,.45];S.reach=4.8;S.ground=0;S.groundInk=3;S.ao=.6;S.sweep=.4;
    const shell={ink:3,tone:.66,shine:.5,spec:.7,tight:26,rim:.2},pad={ink:0,tone:.34,spec:.15,tight:6,rim:.25,tex:(t,u,v)=>t*(.9+.16*sin(u*TAU*28))},steel={ink:0,tone:.82,shine:.72,spec:.7,tight:32},navy={ink:0,tone:.36,shine:.3,spec:.5,rim:.15};
    // Sheet with a waveform and what was written down for it, corrected by hand.
    const tw=1500,th=1000,A=(x)=>{const u=x/1300;return(.18+.82*pow(abs(sin(u*17.3)*sin(u*5.1+.6)),.7))*(u<.02||u>.98?.2:1);};
    const inkM=P.setType(S,tw,th,g=>{for(let x=0;x<1300;x+=13){const h=118*A(x)*(.55+.45*rnd(x,3));g.fillRect(100+x,200-h,7,2*h);}g.textAlign='left';g.font=P.NEPALI.replace('SIZE',118);g.fillText('आज मौसम',110,520);g.fillText('राम्रो छ',110,730);g.font='500 66px Poppins,sans-serif';g.fillText('00:04',1130,905);g.fillRect(100,850,820,6);g.fillRect(100,915,560,6);});
    const redM=P.setType(S,tw,th,g=>{g.lineWidth=11;g.lineCap='round';g.beginPath();g.moveTo(745,560);g.bezierCurveTo(800,470,830,600,880,500);g.stroke();g.font=P.NEPALI.replace('SIZE',104);g.save();g.translate(1040,515);g.rotate(-.06);g.fillText('के?',0,0);g.restore();g.beginPath();g.ellipse(330,735,275,92,-.05,0,6.1);g.stroke();});
    const PW=6.2,PD=4.13,lift=(u,v)=>.03+.5*pow(step(.8,1,u)*step(.7,1,v),1.3)+.3*pow(step(.16,0,u)*step(.7,1,v),1.4);
    S.add(grid(60,40,(u,v)=>[mix(-PW/2,PW/2,u),lift(u,v),mix(-PD/2,PD/2,v)]),{ink:(u,v)=>redM(u,v)>.4?1:0,tone:1.1,edge:.7,glint:0,tex:(t,u,v)=>redM(u,v)>.4?.32:inkM(u,v)>.42?.1:t*(.96+.05*fbm(u*8,v*7,2))},ry(.13),move(-.15,0,.25));
    // Headphones standing on their cups, band arched over the page.
    const G=[ry(-.42),move(.95,0,-.35)],sp=1.32;
    const arch=[...Array(49)].map((_,i)=>{const a=mix(-.02,PI+.02,i/48);return[sp*1.02*cos(a),1.42+1.3*sin(a),0];});
    const strap=(pts,w,th2,off)=>grid(pts.length-1,16,(u,v)=>{const i=Math.round(u*(pts.length-1)),p=pts[i],n=P.K.unit([p[0],(p[1]-1.42)*1.02,0]),q=v*TAU,c=cos(q),s=sin(q);return[p[0]+n[0]*(off+th2*s),p[1]+n[1]*(off+th2*s),w*Math.sign(c)*pow(abs(c),.45)];},{loopV:true});
    S.add(strap(arch,.23,.055,.03),{...navy,tex:(t,u,v)=>abs(((u*46)%1)-.5)<.12&&(v<.12||v>.38&&v<.62||v>.88)?t+.35:t},...G);S.add(strap(arch.slice(9,40),.27,.085,-.09),pad,...G);
    for(const s of[-1,1]){const x=s*sp;S.add(box(.07,.62,.3,.02),steel,move(x*1.03,1.18,0),...G);
      S.add(tube([...Array(29)].map((_,i)=>{const a=mix(-.35,PI+.35,i/28);return[x*1.03,.74+.60*sin(a)*.98,.60*cos(a)];}),.045,10),steel,...G);
      const face=[rz(-s*PI/2),move(x,.74,0),...G];S.add(lathe([[0,.36],[.2,.36],[.23,.33],[.34,.33],[.36,.3],[.47,.27],[.53,.18],[.55,.02],[.53,-.06]],56),shell,...face);S.add(lathe([[.24,.335],[.255,.35],[.32,.35],[.335,.335]],56),{ink:1,tone:.62,spec:.6},...face);
      S.add(lathe(curve([[.5,-.04],[.6,-.07],[.63,-.18],[.58,-.29],[.45,-.31],[.33,-.26],[.3,-.16]],6),64),pad,...face);S.add(lathe([[.32,-.14],[0,-.14]],30),{ink:0,tone:.5,tex:(t,u,v)=>((u*30|0)+(v*8|0))%2?t:.1},...face);
      for(const z of[-.6,.6])S.add(ball(.075,12),navy,move(x*1.03,.74,z),...G);}
    S.add(tube(curve([[1.32,.2,.05],[1.36,.05,.3],[1.5,.04,.9],[1.2,.05,1.7],[.3,.06,2.15],[-.8,.06,2.35],[-1.7,.05,2.75],[-2.9,.05,2.55],[-3.9,.05,2.7]].map(([x,y,z])=>[x+.85,y,z]),14),.04,8,{cap:false}),{ink:1,tone:.55,spec:.5},move(.1,0,0));
    const cup=s=>S.project(at(place(...G),[s*sp*.55,.74,0]));
    S.live=(g,t,k)=>{const{type,dotAt}=k,a=cup(-1),b=cup(1);
      // What is being played, passing between the two cups.
      for(let i=0;i<19;i++){const u=i/18,x=mix(a[0],b[0],u),y=mix(a[1],b[1],u),h=(8+54*pow(abs(sin(u*9+t*2.2)*sin(u*4-t*1.1)),.8))*sin(PI*mix(.12,.88,u));for(let j=-4;j<=4;j++)if(abs(j)*9<h)dotAt(x,y+j*9,5.4,{ink:i%5===2?'red':'amber',level:S.dark?4:1,alpha:.95-.12*abs(j)});}
      const D=['आ','ज','मौ','स','म','रा','म्रो','छ','?'];for(let i=0;i<13;i++){const ph=(t*.07+i/13)%1,q=-2.5+1.9*(i*5%13)/13,x=600+(250+130*ph)*cos(q),y=300+(190+110*ph)*sin(q);type(D[i%9],x,y+8*sin(t+i),{ink:i%4?'amber':'blue',level:S.dark?4:1,size:19+8*ph,alpha:Math.min(1,ph*5)*(1-ph),font:P.NEPALI});}
      [[70,80,'+'],[180,150,'·'],[900,500,'+'],[60,300,'*'],[330,50,'·'],[920,330,'·']].forEach(([x,y,c],i)=>type(c,x,y+3*sin(t*.6+i),{ink:i%3?'amber':'blue',level:S.dark?3:2,size:17,alpha:.3+.5*(.5+.5*sin(t*1.3+i*1.9))}));};
  }});
})(globalThis);
