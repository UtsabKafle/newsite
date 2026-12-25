// Sakhiya: a wind-up songbird that perches on the word and sings it.
(({InkPress:P})=>{
  const {clamp,mix,step,rnd,noise,fbm,curve,tube,lathe,grid,join,bend,ball,slab,box,rod,move,rx,ry,rz,size,aim,place,at,TAU,PI}=P.K,{sin,cos,abs,pow,hypot}=Math;
  P.define('songbird',{faces:[600],w:960,h:600,tint:['#FBE5E6','#2D1A20'],build(S){
    const {word}=P.parts;
    S.cam={eye:[2.6,2.9,9.6],to:[.42,1.92,0],lens:1.98,shift:[0,0]};S.light=[.45,1,.75];S.reach=4.6;S.ao=.5;S.groundInk=4;S.ground=0;
    const shell={ink:4,tone:.72,shine:.4,spec:.55,tight:26,rim:.2},plum={ink:4,tone:.4,shine:.45,spec:.5,tight:30,rim:.25},steel={ink:0,tone:.72,shine:.75,spec:.6,tight:36},navy={ink:0,tone:.4,shine:.45,spec:.5};
    // The word is a solid thing to stand on.
    const mask=P.setType(S,1000,400,g=>{g.font='600 '+P.NEPALI.slice(4).replace('SIZE',300);g.fillText('नमस्ते',500,232);});
    word(S,mask,4.7,1.88,.62,{ink:0,tone:.95,spec:.2},{ink:0,tone:.26},move(-.05,.72,0));
    const up=1.27;
    // Body along a curved spine, head on a collar.
    const spine=curve([[-1.35,.62,0,.13],[-1.0,.78,0,.33],[-.5,.98,0,.6],[.02,1.16,0,.74],[.48,1.42,0,.68],[.8,1.82,0,.5],[.95,2.1,0,.42]],10);
    const skin=(t,u,v)=>{const row=v*17,o=(row|0)%2*.5,q=((u*26+o)%1)-.5,w=(row%1),scale=hypot(q*1.5,w-.25);const seam=abs(v-.33)<.006||abs(v-.78)<.007;if(seam)return .06;const rivet=(abs(v-.355)<.01||abs(v-.755)<.01)&&abs(((u*22)%1)-.5)<.16;if(rivet)return t+.28;if(v>.36&&v<.75)return t*(.84+.26*step(.75,.45,scale))-(scale>.62&&scale<.72?.16:0);return t;};
    S.add(tube(spine,null,60),{...shell,tex:skin},move(0,up-.12,0));
    const H=[1.02,2.24+up-.12,0];
    S.add(lathe([[.4,0],[.45,.04],[.45,.11],[.4,.15]],40),steel,rz(-.42),move(H[0]-.1,H[1]-.25,0));
    S.add(ball(.5,44),{...shell,tex:(t,u,v)=>abs(v-.5)<.008?.08:t},rz(.25),move(...H));
    // Eye: a little lens.
    for(const s of[1,-1]){const e=[rx(s*PI/2),ry(s*.28),move(H[0]+.14,H[1]+.12,s*.44)];S.add(lathe([[.17,0],[.18,.05],[.15,.07],[.13,.03]],30),{...steel,tone:1.1},...e);S.add(lathe([[0,.09],[.07,.08],[.125,.04]],24),{ink:0,tone:.12,shine:.4,spec:1.3,tight:18},...e);}
    // Open beak and tongue.
    const bill=(a,l,r)=>tube(curve([[.36,0,0,r],[.52,.01,0,r*.74],[l*.8,-.02,0,r*.36],[l,-.07,0,.015]],8),null,18,{shape:q=>1+.15*cos(2*q)});
    S.add(bill(0,.92,.2),navy,rz(.36),move(...H));S.add(bill(0,.8,.15),navy,size(1,-1,1),rz(-.28),move(H[0],H[1]-.05,0));
    S.add(tube([[.4,-.02,0,.05],[.72,.04,0,.035]],null,8),{ink:1,tone:.7},move(...H));
    // Crest feathers.
    const quill=(L,w)=>slab(curve([[0,-w*.35],[L*.5,-w*.55],[L*.9,-w*.3],[L,0],[L*.9,w*.3],[L*.5,w*.55],[0,w*.35]],5),.03,.008);
    const vane=(t,u,v)=>abs(v-.5)<.035?.95*t+.2:t*(.72+.36*pow(abs((((u*26+abs(v-.5)*7)%1)-.5)*2),.7));
    for(let i=0;i<3;i++)S.add(quill(.62-.1*i,.17),{...plum,tex:vane},rz(2.45-i*.3),move(H[0]-.12-.05*i,H[1]+.42-.05*i,.02*i));
    // Wing: three tiers of plates, longest underneath.
    const wing=[[9,1.75,.3,-.02,3.36,.075],[8,1.18,.3,.05,3.46,.08],[7,.7,.28,.11,3.6,.09]];
    for(const[n,L,w,z,a0,da]of wing)for(let i=n-1;i>=0;i--)S.add(quill(L*(1-.045*i),w),{...(L>1.5?plum:shell),tex:vane},rz(a0-i*da),ry(.1),rx(-.2),move(.40-.05*i,1.5+up-.12-.06*i,.60+z+.012*(n-i)-.02*i));
    S.add(lathe([[0,.1],[.16,.1],[.2,.05],[.2,0]],30),steel,rx(PI/2-.1),move(.44,1.5+up-.12,.70));
    // Tail.
    for(let i=0;i<6;i++)S.add(quill(1.55-.09*abs(i-2.5),.3),{...(i%2?shell:plum),tex:vane},rx((i-2.5)*.16),rz(3.52+(i-2.5)*.055),move(-1.2,.74+up-.12,(i-2.5)*.055));
    // Feet on the headline.
    for(const z of[.2,-.2]){const y=up-.03,k=[.12+z*1.2,.62+up-.12,z];S.add(tube([[...k,.06],[.2+z*1.6,y+.2,z,.045],[.16+z*1.6,y+.03,z,.05]],null,10),steel);for(const a of[-.5,0,.5,PI])S.add(tube(curve([[0,.03,0,.045],[.16,.07,0,.04],[.3,0,0,.022]],5),null,8),steel,ry(a),move(.16+z*1.6,y,z));}
    // Winding key in the back, always turning.
    const loop=s=>bend(tube([...Array(26)].map((_,i)=>[.2*cos(i/26*TAU)*1.15,.2*sin(i/26*TAU),0]),.055,10,{closed:true}),move(s*.27,.56,0));
    const key=join(rod([0,-.1,0],[0,.52,0],.06,12),loop(1),loop(-1),bend(lathe([[0,.07],[.11,.06],[.11,-.06],[0,-.07]],20),move(0,.4,0)));
    const seat=[rz(.62),move(-.62,1.62+up-.12,0)];S.add(lathe([[.17,-.1],[.17,.04],[.12,.08],[.06,.08]],28),steel,...seat);
    S.movingKey=t=>Math.floor(t*14);S.moving=t=>[[key,steel,ry(Math.floor(t*14)/14*1.25),...seat]];
    const beak=[H[0]+.86,H[1]+.12,0];
    S.live=(g,t,k)=>{const{type,dotAt,col}=k,[bx,by]=S.project(beak),notes=['न','म','स्ते','♪','ऽ','सा','रे','ग','म','प'];
      for(let i=0;i<4;i++){const ph=(t*.32+i/4)%1,r=26+ph*150;g.globalAlpha=(1-ph)*.75*Math.min(1,ph*6);g.strokeStyle=col('pink',S.dark?3:1);g.lineWidth=2.4;g.setLineDash([3,6]);g.beginPath();g.arc(bx-8,by,r,-.72,.42);g.stroke();}g.setLineDash([]);g.globalAlpha=1;
      for(let i=0;i<13;i++){const ph=(t*.11+i/13)%1,a=-.3+1.05*(((i*5)%13)/13-.5),r=48+ph*225,x=bx+r*cos(a),y=by+r*sin(a)*1.05+9*sin(ph*8+i),c=notes[i%10],d=c.charCodeAt(0)>2000&&c!=='♪';if(c==='♪')continue;type(c,x,y,{ink:i%3?'pink':'blue',level:S.dark?4:1,size:19+13*ph,alpha:Math.min(1,ph*7)*pow(1-ph,.7),...(d?{font:P.NEPALI}:{})});}
      [[90,96,'+'],[176,210,'·'],[270,58,'*'],[60,340,'+'],[400,40,'·'],[890,470,'+'],[840,540,'·']].forEach(([x,y,c],i)=>type(c,x,y+3*sin(t*.6+i),{ink:i%3?'pink':'blue',level:S.dark?3:2,size:17,alpha:.3+.5*(.5+.5*sin(t*1.3+i*1.9))}));};
  }});
})(globalThis);
