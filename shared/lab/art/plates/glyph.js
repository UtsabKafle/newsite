// Glyph: a lens over a page, and the letters under it come up sharp.
(({InkPress:P})=>{
  const {clamp,mix,step,rnd,noise,fbm,curve,tube,lathe,grid,join,bend,ball,slab,box,rod,move,rx,ry,rz,size,place,at,TAU,PI}=P.K,{sin,cos,abs,floor,hypot,pow,sqrt}=Math;
  P.define('lens',{faces:[400],w:960,h:600,tint:['#FCF0D5','#2C2311'],build(S){
    S.cam={eye:[-1.6,5.6,7.6],to:[.16,.3,.18],lens:1.84,shift:[0,0]};S.light=[-.55,1,.3];S.reach=4.8;S.ground=-.02;S.groundInk=3;S.ao=.5;S.sweep=.4;
    const brass={ink:3,tone:.72,shine:.66,spec:.8,tight:30,rim:.15},wood={ink:0,tone:.46,shine:.32,spec:.5,tight:18,rim:.2};
    // Handwritten-looking page: lines wander, ink pools, the paper has lived a little.
    const PW=6.1,PD=4.0,tw=1830,th=1200,lines=['मेरो देश नेपाल हो।','यहाँ खोला र नदी छन्।','आज स्कुल गयौँ, अनि','सँगै किताब पढ्यौँ।','भोलि फेरि जाने।'];
    const ink=P.setType(S,tw,th,g=>{g.textAlign='left';lines.forEach((l,i)=>{let x=250;const f=132;g.font='400 '+P.NEPALI.slice(4).replace('SIZE',f);for(const w of l.split(' ')){g.save();g.translate(x,175+i*212+8*sin(x*.01+i*2));g.rotate(-.018+.03*(rnd(x|0,i)-.5));g.fillText(w,0,0);g.restore();x+=g.measureText(w).width+44;}});});
    const lift=(u,v)=>{const a=pow(step(.76,1,u)*step(.62,1,v),1.4),b=pow(step(.2,0,u)*step(.35,0,v),1.4);return .1+.06*sin(u*4.2+.6)*sin(v*3+.4)+.95*a+.4*b;};
    const paper=(u,v,wob)=>{const m=ink(u+wob*.0016*noise(u*160,v*90,3),v+wob*.0022*noise(u*120,v*160,4)),r=abs(((v*th-226)/212%1+1)%1);const rule=r<.02&&v>.1?.62:1,margin=abs(u-.098)<.0016?.5:1;return[m,rule*margin];};
    const page={ink:(u,v)=>abs(u-.098)<.0022?1:0,tone:1.08,glint:0,edge:.7,tex:(t,u,v)=>{const[m,r]=paper(u,v,1),fade=.62+.7*noise(u*40,v*40,9);if(m>.42+.1*noise(u*300,v*200,5))return .12+.2*(1-fade);return t*r*(.95+.06*fbm(u*9,v*7,2))-(noise(u*7,v*6,8)>.62?.14:0);}};
    S.add(grid(70,46,(u,v)=>[mix(-PW/2,PW/2,u),lift(u,v),mix(-PD/2,PD/2,v)]),page,ry(.16));
    S.add(grid(40,30,(u,v)=>[mix(-PW/2,PW/2,u),.004,mix(-PD/2,PD/2,v)]),{ink:3,tone:.95,glint:0,edge:.7},ry(-.05),move(-.18,0,-.12));
    // A pencil at rest.
    const pen=[rz(PI/2),ry(.24),move(.35,.12,2.72)];S.add(lathe([[.1,-1.2],[.1,1.0]],6,{crease:.1}),{ink:1,tone:.66,spec:.4},...pen);S.add(lathe([[.1,1.0],[.03,1.32]],18),{ink:3,tone:.95},...pen);S.add(lathe([[.03,1.32],[0,1.42]],10),{ink:0,tone:.1},...pen);S.add(lathe([[.105,-1.2],[.105,-1.4]],18),brass,...pen);S.add(lathe([[.1,-1.4],[.1,-1.58],[.07,-1.64],[0,-1.65]],18),{ink:1,tone:.8},...pen);
    // The glass floats a little above the sheet and drifts along a line of text.
    const R=1.02,h=.86,rim=join(lathe(curve([[R-.02,-.09],[R+.08,-.11],[R+.15,-.04],[R+.15,.05],[R+.08,.12],[R-.02,.1],[R-.05,0],[R-.02,-.09]],4),90)),neck=lathe([[.075,0],[.075,.28],[.12,.32],[.12,.44],[.09,.48]],26),grip=lathe(curve([[.1,.46],[.15,.52],[.165,.8],[.13,1.25],[.15,1.7],[.2,2.05],[.17,2.24],[0,2.3]],6),34),bands=join(lathe([[.17,.6],[.182,.625],[.17,.65]],30),lathe([[.17,.7],[.182,.725],[.17,.75]],30));
    const D=[Math.cos(-.62),0,-Math.sin(-.62)],hold=P.K.aim([.80,.18,.62]),inv=place(ry(-.16)),e=S.cam.eye;
    const drift=t=>[-.35+.95*sin(t*.3+.4),-.02+.22*sin(t*.47+1)];
    const key=t=>floor(t*12);S.movingKey=key;
    const glassG=grid(72,14,(u,v)=>{const a=u*TAU,r=v*(R-.03);return[r*cos(a),.05*(1-v*v),-r*sin(a)];},{loopU:true});
    S.moving=t=>{t=key(t)/12;const[cx,cz]=drift(t),base=move(cx,h,cz),tilt=rx(.05);
      const glass={ink:(u,v,X,Y,Z)=>0,flat:1,tone:1,glint:.5,shine:.0,spec:0,tex:(_,u,v,X,Y,Z)=>{
        // Look through to the sheet, then pull the point towards the axis.
        const k=(Y-.05)/(e[1]-Y),gx=X+(X-e[0])*k,gz=Z+(Z-e[2])*k,ax=cx+(cx-e[0])*(h/(e[1]-h)),az=cz+(cz-e[2])*(h/(e[1]-h)),m=mix(.52,.86,pow(v,5)),q=at(inv,[ax+(gx-ax)*m,0,az+(gz-az)*m]),uu=q[0]/PW+.5,vv=q[2]/PD+.5,ink0=ink(uu,vv),r=abs(((vv*th-226)/212%1+1)%1);
        let s=1.12-.16*pow(v,6);if(r<.012)s=.72;if(ink0>.5)s=.02;const sh=X-cx,sv=Z-cz;if(v>.8&&v<.9&&sh<-.2&&sv<-.1)s=max(s,1.2);if(v>.94)s-=.3;return s;}};
      const max=Math.max;
      return[[glassG,glass,tilt,base],[rim,brass,tilt,base],[neck,brass,P.K.move(0,R+.08,0),hold,base],[grip,wood,P.K.move(0,R+.08,0),hold,base],[bands,brass,P.K.move(0,R+.08,0),hold,base]];};
    S.live=(g,t,k)=>{const{type,dotAt,col}=k,[cx,cz]=drift(floor(t*12)/12),c=S.project([cx,h,cz]);
      // What it reads lifts off as clean type.
      const out=['मेरो','देश','नेपाल','खोला','नदी','साथी','आज','किताब'];for(let i=0;i<7;i++){const ph=(t*.075+i/7)%1,a=-2.35+.27*((i*3)%7)+.1*sin(t*.4+i),r=165+190*ph,x=c[0]+r*cos(a)*1.25,y=c[1]+r*sin(a)*.82;type(out[i],x,Math.max(28,y),{ink:i%3?'amber':'blue',level:S.dark?4:0,size:21+7*ph,alpha:Math.min(1,ph*6)*pow(1-ph,.7),font:P.NEPALI});}
      for(let i=0;i<18;i++){const ph=(t*.12+rnd(i,3))%1,a=rnd(i,4)*TAU,r=mix(142,186,ph);dotAt(c[0]+r*cos(a),c[1]+r*.8*sin(a),3,{ink:i%4?'amber':'red',level:S.dark?3:2,alpha:(1-ph)*.9});}
      [[70,90,'+'],[190,50,'·'],[880,120,'*'],[900,520,'+'],[60,420,'·'],[780,60,'·']].forEach(([x,y,ch],i)=>type(ch,x,y+3*sin(t*.6+i),{ink:i%3?'amber':'blue',level:S.dark?3:2,size:17,alpha:.3+.5*(.5+.5*sin(t*1.3+i*1.9))}));};
  }});
})(globalThis);
