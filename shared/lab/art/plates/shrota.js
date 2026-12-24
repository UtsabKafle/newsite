// Shrota: a horn that listens. Sound goes in, a line of text comes out.
(({InkPress:P})=>{
  const {clamp,mix,step,rnd,noise,fbm,curve,tube,lathe,grid,join,bend,ball,slab,box,rod,move,rx,ry,rz,size,aim,place,at,TAU,PI}=P.K,{sin,cos,abs,pow,hypot}=Math;
  P.define('horn',{faces:[500],w:960,h:600,tint:['#FCF0D5','#2C2311'],build(S){
    const {quad}=P.parts;
    S.cam={eye:[-2.4,3.4,9.6],to:[.18,1.98,0],lens:2.0,shift:[0,0]};S.light=[-.5,1,.75];S.reach=4.8;S.ground=0;S.groundInk=3;S.ao=.6;S.sweep=.38;
    const brass={ink:3,tone:.74,shine:.62,spec:.6,tight:24,rim:.2},wood={ink:0,tone:.42,shine:.25,spec:.3,tight:20,rim:.12},steel={ink:0,tone:.8,shine:.75,spec:.6},red={ink:1,tone:.62,shine:.35,spec:.5};
    // Cabinet with a stepped plinth.
    const at0=[ry(-.34),move(.95,0,-.1)];
    const plank=(t,u,v)=>t*(.86+.2*noise(u*3+4*noise(v*3,1,2),v*26,7));
    S.add(box(2.7,.2,2.1,.05),{...wood,tone:.34},move(0,.1,0),...at0);S.add(box(2.45,.72,1.86,.04),{...wood,tex:plank},move(0,.55,0),...at0);S.add(box(2.62,.12,2.02,.05),{...wood,tone:.36},move(0,.97,0),...at0);
    S.add(box(1.7,.36,.03,.012),{...wood,tone:.62},move(0,.55,.94),...at0);
    for(const x of[-1,1])for(const z of[-1,1])S.add(lathe([[0,0],[.13,0],[.16,.06],[.1,.13]],20),brass,move(x*1.15,-.02,z*.85),...at0);
    // Wax cylinder, turning under the needle.
    S.add(tube([[-.95,1.42,0],[.95,1.42,0]],.05,12),steel,move(-.05,0,.25),...at0);
    for(const x of[-.92,.82])S.add(slab(curve([[-.16,0],[.16,0],[.11,.3],[.1,.46],[0,.54],[-.1,.46],[-.11,.3]],4,true),.09,.02),steel,ry(PI/2),move(x,1.02,.25),...at0);
    const wax=grid(64,60,(u,v)=>{const a=u*TAU;return[(v-.5)*1.36,.32*cos(a),.32*sin(a)];},{loopU:true}),ends=join(bend(lathe([[0,.68],[.32,.68]],40),rz(PI/2)),bend(lathe([[0,-.68],[.32,-.68]],40),rz(PI/2)));
    const groove=(t,u,v)=>{const w=sin(v*TAU*30);const s=noise(v*60,u*7,3)*step(.05,.12,v)*step(.72,.62,v);return t*(.8+.24*w)-(s>.18?.2:0)+(u%1<.02?-.2:0);};
    const drum=[move(-.05,1.42,.25),...at0];S.movingKey=t=>Math.floor(t*12);
    S.moving=t=>[[join(wax,ends),{ink:1,tone:.78,spec:.45,tight:14,tex:groove},rx(Math.floor(t*12)/12*1.6),...drum]];
    // Crank.
    S.add(tube(curve([[1.0,1.42,.25],[1.42,1.42,.25],[1.47,1.38,.25],[1.47,1.02,.42],[1.5,.98,.44],[1.62,.98,.44]],5),.045,10),steel,...at0);S.add(lathe([[0,.17],[.07,.16],[.09,.06],[.08,-.12],[0,-.15]],18),red,rz(PI/2),move(1.76,.98,.44),...at0);
    // The horn: a throat that climbs, turns and opens towards the speaker.
    const path=curve([[.12,1.78,.25,.055],[.14,2.0,.1,.075],[.3,2.42,-.32,.1],[.34,2.95,-.62,.14],[-.02,3.32,-.62,.2],[-.6,3.38,-.42,.3],[-1.2,3.22,-.1,.47],[-1.72,3.0,.22,.76],[-2.05,2.84,.44,1.12],[-2.24,2.74,.57,1.5]],9);
    const lobes=9,petal=(a,v)=>{const k=step(.55,1,v);return 1+k*(.075*abs(cos(a*lobes/2))-.05)+.012*k*cos(a*lobes);};
    const horn=(t,u,v)=>{const k=step(.4,1,v),s=abs(((u*lobes)%1)-.5)*2;return(s>.965?.3*t:t)*(1-.16*k*pow(s,3))+(v>.985?.25:0)+.05*k*sin(u*TAU*lobes*7);};
    S.add(tube(path,null,144,{cap:false,shape:petal}),{...brass,tex:horn},...at0);
    // Rolled lip.
    const M=place(...at0),e=path[path.length-1],f=path[path.length-2],d=P.K.unit(P.K.sub(e,f));let nn=P.K.unit(P.K.cross(d,[0,1,0])),bb=P.K.cross(d,nn);
    for(const[i,r]of[[14,.03],[30,.03]]){const q=path[i];S.add(tube([...Array(24)].map((_,j)=>{const a=j/24*TAU,D=P.K.unit(P.K.sub(path[i+1],path[i-1])),n=P.K.unit(P.K.cross(D,[.2,1,.1])),b=P.K.cross(D,n);return[0,1,2].map(k=>q[k]+q[3]*1.02*(n[k]*cos(a)+b[k]*sin(a)));}),r,8,{closed:true}),steel,...at0);}
    // Sound box and needle.
    S.add(lathe([[0,.1],[.05,.1],[.06,.06],[.2,.05],[.22,.08],[.25,.04],[.25,-.04],[.2,-.08],[0,-.08]],36),{...steel,tone:.6,shine:.35},rx(PI/2-.5),move(.12,1.86,.34),...at0);S.add(rod([.12,1.82,.4],[.12,1.72,.33],.02),steel,...at0);
    S.add(tube(curve([[.95,1.05,-.72],[.95,2.0,-.8],[.72,2.72,-.74],[.36,2.86,-.64]],8),.045,10),steel,...at0);
    // The transcript: paper tape out of the front.
    const text=P.setType(S,1400,120,g=>{g.font=P.NEPALI.replace('SIZE',84);g.textAlign='left';g.fillText('नमस्ते, के छ खबर?',40,66);});
    const strip=curve([[-.35,.56,.96],[-.36,.52,1.12],[-.42,.24,1.42],[-.62,.05,1.86],[-1.2,.03,2.3],[-2.0,.12,2.34],[-2.7,.04,2.12],[-3.4,.05,2.02]],12),n=strip.length;
    S.add(grid(90,1,(u,v)=>{const i=Math.min(n-2,u*(n-1)|0),q=u*(n-1)-i,a=strip[i],b=strip[i+1],w=mix(.23,-.23,v),k=step(.12,.5,u);const p=[0,1,2].map(j=>mix(a[j],b[j],q)),t=P.K.unit(P.K.sub(b,a)),side=P.K.unit(P.K.cross(t,k>.5?[0,1,0]:[0,mix(.35,1,k),1-k]));return[p[0]+side[0]*w*(k<.5?-1:-1),p[1]+side[1]*w*-1,p[2]+side[2]*w*-1];}),{ink:0,tone:1.12,edge:.7,tex:(t,u,v)=>text((.98-u)*1.12,1-v)>.45?.05:t},...at0);
    const mouth=at(M,[e[0]+d[0]*.15,e[1]+d[1]*.15,e[2]+d[2]*.15]),throat=at(M,path[52]);
    S.live=(g,t,k)=>{const{type,dotAt,col}=k,m=S.project(mouth),h=S.project(throat);
      for(let i=0;i<30;i++){const ph=(t*.13+i/30)%1,a=PI+(rnd(i,1)-.5)*1.7,r0=300+120*rnd(i,2),x0=m[0]+r0*cos(a)*.62-20,y0=m[1]+r0*sin(a)*.92,q=ph*ph,x=mix(x0,mix(m[0],h[0],.35),q),y=mix(y0,mix(m[1],h[1],.35),q)+16*(1-q)*sin(t*2+i),al=Math.min(1,ph*5)*step(1,.72,ph);
        i%3===0?dotAt(x,y,4-2*q,{ink:'amber',level:S.dark?3:1,alpha:al}):type(['(',')','~','((','))','|','·)'][i%7],x,y,{ink:i%4?'amber':'blue',level:S.dark?4:1,size:24-10*q,alpha:al});}
      [[640,60,'+'],[760,110,'·'],[880,70,'*'],[900,260,'+'],[560,40,'·'],[60,500,'+']].forEach(([x,y,c],i)=>type(c,x,y+3*sin(t*.6+i),{ink:i%3?'amber':'blue',level:S.dark?3:2,size:17,alpha:.3+.5*(.5+.5*sin(t*1.3+i*1.9))}));};
  }});
})(globalThis);
