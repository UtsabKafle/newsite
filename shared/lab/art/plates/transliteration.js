// Transliteration: Latin keys go down, Nepali comes up.
(({InkPress:P})=>{
  const {clamp,mix,step,rnd,noise,fbm,curve,tube,lathe,grid,join,bend,ball,slab,box,rod,move,rx,ry,rz,size,place,at,TAU,PI}=P.K,{sin,cos,abs,floor,hypot,pow}=Math;
  P.define('typewriter',{faces:[500,600],w:960,h:600,tint:['#E4F0E3','#162419'],build(S){
    const {loft}=P.parts;
    S.cam={eye:[-3.3,4.6,9.0],to:[.05,1.5,-.1],lens:1.98,shift:[0,0]};S.light=[-.5,1,.6];S.reach=4.8;S.ground=0;S.groundInk=2;S.ao=.5;S.sweep=.34;
    const shell={ink:2,tone:.56,shine:.34,spec:.55,tight:24,rim:.2},steel={ink:0,tone:.8,shine:.7,spec:.6,tight:34},navy={ink:0,tone:.36,shine:.3,spec:.4,rim:.15};
    // Body: side profile pushed across, so the keyboard slopes to the front.
    const side=[[-1.55,.12],[1.72,.12],[1.8,.24],[1.74,.42],[.62,.86],[.36,1.2],[.1,1.42],[-.5,1.5],[-1.42,1.46],[-1.6,1.3]].map(([z,y])=>[z,y]);
    S.add(slab(curve(side,4,true,.55),3.5,.07),shell,ry(-PI/2));
    for(const x of[-1.4,1.4])for(const z of[-1.2,1.35])S.add(lathe([[0,0],[.16,0],[.14,.14],[0,.14]],20),navy,move(x,0,z));
    // Basket of type bars.
    S.add(slab(curve([[-1.05,.0],[1.05,0],[.92,.5],[.5,.7],[0,.76],[-.5,.7],[-.92,.5]],6,true,.2),.05,.01),{ink:0,tone:.08},rx(-PI/2+.62),move(0,.93,.66));
    for(let i=0;i<27;i++){const a=mix(.16,PI-.16,i/26),q=[1.0*cos(a),.0,.0],p0=[.98*cos(a),.94+.02,.62-.72*sin(a)*.0],e=[.98*cos(a),.98+.42*sin(a),.60-.62*sin(a)],m=[.2*cos(a),1.0,.62];S.add(tube([m,e],.018,5),steel);S.add(box(.06,.1,.05,.01),steel,rx(-.6),move(...e));}
    // Keys.
    const rows=['qwertyuiop','asdfghjkl','zxcvbnm'],caps=[],press='namaste',atlas=P.setType(S,1560,60,g=>{g.font='600 48px Poppins,sans-serif';for(let i=0;i<26;i++)g.fillText(String.fromCharCode(97+i),30+i*60,29);});
    const keyTop=i=>({ink:0,tone:1.08,edge:.8,shine:.08,spec:.2,tex:(t,u,v)=>{const a=u*TAU,x=.5+.82*v*cos(a),y=.5-.82*v*sin(a);return x>0&&x<1&&atlas((i*60+60*x)/1560,y)>.45?.04:v>.93?.3:t;}}),ringM=steel,disc=grid(30,3,(u,v)=>{const a=u*TAU;return[.118*v*cos(a),0,-.118*v*sin(a)];},{loopU:true}),ringG=lathe([[.118,-.01],[.135,.0],[.135,-.06],[.1,-.09],[0,-.09]],28),stem=box(.05,.3,.05);
    const slope=(z)=>.46+(1.74-z)*.40;
    const where=c=>{for(let r=0;r<3;r++){const j=rows[r].indexOf(c);if(j>=0){const z=.98+r*.3;return[(j-4.5)*.305+r*.12+.02,slope(z)+.2,z];}}};
    for(const r of rows)for(const c of r)caps.push([c,where(c),keyTop(c.charCodeAt(0)-97)]);
    const tilt=rx(.28),beat=t=>{const c=(t*1.6)%11,n=floor(c);return n<7?[n,c-n]:[7,0];};
    for(const[c,p,m]of caps)if(!press.includes(c)){S.add(disc,m,tilt,move(...p));S.add(ringG,ringM,tilt,move(...p));S.add(stem,navy,move(p[0],p[1]-.2,p[2]-.03));}
    const hot=caps.filter(k=>press.includes(k[0]));for(const[,p]of hot)S.add(stem,navy,move(p[0],p[1]-.24,p[2]-.03));
    S.add(tube([[-.95,.62,1.86,.07],[.95,.62,1.86,.07]],null,16),{ink:0,tone:.7,shine:.3,spec:.5});for(const x of[-.7,.7])S.add(rod([x,.4,1.6],[x,.58,1.84],.03),steel);
    // Carriage.
    S.add(box(4.5,.2,.5,.05),navy,move(.1,1.6,-.72));S.add(tube([[-2.0,1.92,-.62,.27],[2.2,1.92,-.62,.27]],null,40),{ink:0,tone:.3,spec:.6,tight:20,shine:.15});
    for(const s of[-1,1]){S.add(lathe([[0,0],[.12,0],[.12,.14],[.24,.18],[.27,.24],[.27,.42],[.22,.47],[0,.48]],60,{flute:(a,p)=>p[0]>.23?1+.05*sin(a*18):1}),navy,rz(-s*PI/2),move(s*2.1+.1,1.92,-.62));}
    S.add(tube(curve([[-2.05,1.82,-.3],[-2.3,1.95,-.05],[-2.62,2.2,.12],[-2.85,2.25,.16]],6),.045,10),steel);S.add(ball(.09,14),{ink:1,tone:.65,spec:.7},move(-2.88,2.26,.17));
    S.add(tube([[-1.75,2.28,-.3],[1.95,2.28,-.3]],.03,8),steel);for(const x of[-.95,1.1])S.add(lathe([[.075,-.12],[.075,.12]],20),navy,rz(PI/2),move(x,2.26,-.32));
    for(const x of[-1.3,.0+1.3])S.add(lathe(curve([[0,.1],[.3,.09],[.36,.0],[.3,-.09],[0,-.1]],5),36),shell,rx(PI/2-.1),move(x,1.72,-1.32));
    // Paper, curling over the back.
    const words=['न','म','स्ते'],W=1024,H=1024,full=P.setType(S,W,H,g=>{g.textAlign='left';g.font=P.NEPALI.replace('SIZE',86);const L=['अक्षर','मेरो देश','साथी','माया'];g.globalAlpha=1;g.font='500 60px Poppins,"Noto Sans Devanagari",sans-serif';g.fillText('mero nepal',110,215);g.fillText('मेरो नेपाल',560,215);g.fillText('sathi',110,355);g.fillText('साथी',560,355);g.fillText('maya',110,495);g.fillText('माया',560,495);g.font=P.NEPALI.replace('SIZE',190);g.textAlign='center';g.fillText('नमस्ते',512,740);});
    const wrap=curve([[2.05,.02-.34],[2.3,-.42],[2.75,-.56],[3.3,-.78],[3.75,-1.12],[3.95,-1.52]].map(([y,z])=>[z,y]),10),n=wrap.length;
    S.add(grid(12,60,(u,v)=>{const f=(1-v)*(n-1),i=Math.min(n-2,f|0),q=f-i,a=wrap[i],b=wrap[i+1];return[mix(-1.18,1.38,u),mix(a[1],b[1],q),mix(a[0],b[0],q)+.03*sin(u*PI)*v];}),{ink:0,tone:1.14,glint:0,edge:.8,tex:(t,u,v)=>{const m=full(u,v*1.0);return m>.45?.07:t;}});
    S.movingKey=t=>{const[n,f]=beat(t);return n===7?-1:n+(f<.12?.1:f<.28?.2:f<.5?.3:0);};
    S.moving=t=>{const[n,f]=beat(t),o=[],down=n<7?(f<.12?.05:f<.28?.11:f<.5?.05:0):0;for(const[c,p,m]of hot){const d=n<7&&press[n]===c?down:0;o.push([disc,{...m,ink:1,tone:.86},tilt,move(p[0],p[1]-d,p[2])],[ringG,ringM,tilt,move(p[0],p[1]-d,p[2])]);}
      if(n<7&&f<.5){const p=where(press[n]),k=f<.28?1:.5;o.push([tube([[p[0]*.15,1.0,.62],[mix(p[0]*.4,.08,k),mix(1.4,1.94,k),mix(.0,-.26,k)]],.022,5),steel]);}return o;};
    S.live=(g,t,k)=>{const{type,dotAt}=k;const[n,f]=beat(t);
      const latin='namaste';for(let i=0;i<14;i++){const ph=(t*.09+i/14)%1,p=[70+150*rnd(i,1)+130*ph,470-250*ph-60*rnd(i,2)];type(i%2?latin[i%7]:'+=·:'[i%4],p[0],p[1]+8*sin(t+i),{ink:i%3?'green':'blue',level:S.dark?4:1,size:22,alpha:Math.min(1,ph*5)*(1-ph)*.95,...(i%2?{font:'500 SIZEpx Poppins,sans-serif'}:{})});}
      const dn='नमस्तेकखगअ',D=['न','म','स्ते','क','ख','ग','अ','ई'];for(let i=0;i<14;i++){const ph=(t*.085+i/14)%1,p=[650+240*ph+40*rnd(i,3),200-150*ph+190*(rnd(i,4)-.35)];type(D[i%8],p[0],p[1]+8*sin(t+i),{ink:i%4?'green':'red',level:S.dark?4:1,size:22+12*ph,alpha:Math.min(1,ph*5)*pow(1-ph,.8),font:P.NEPALI});}
      if(n<7&&f>.2&&f<.5){const q=S.project([.08,2.0,-.3]);for(let i=0;i<5;i++)dotAt(q[0]+(i-2)*9,q[1]-6-abs(i-2)*-3-30*(f-.2),3.4,{ink:'red',alpha:.9-(f-.2)*2.4});}
      [[120,80,'+'],[250,150,'·'],[860,470,'+'],[800,540,'·'],[70,250,'*']].forEach(([x,y,c],i)=>type(c,x,y+3*sin(t*.6+i),{ink:i%3?'green':'blue',level:S.dark?3:2,size:17,alpha:.3+.5*(.5+.5*sin(t*1.3+i*1.9))}));};
  }});
})(globalThis);
