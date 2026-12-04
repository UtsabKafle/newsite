const sharp=require('/app/node_modules/sharp');const fs=require('fs');
const W='/tmp/w/newsite/';
const D=fs.readFileSync('/tmp/mark.d','utf8').replace(/\n/g,'');
const S=.235,TX=256-783.5*S,TY=256-784*S;
const tile=(rx,bg,fg,pad=0,sc=1)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="${rx}" fill="${bg}"/><path fill="${fg}" fill-rule="evenodd" transform="translate(256 256) scale(${S*sc}) translate(-783.5 -784)" d="${D}"/></svg>`;
(async()=>{
 await sharp(Buffer.from(tile(120,'#006a60','#fff'))).resize(32).png().toFile(W+'assets/icons/favicon-32.png');
 await sharp(Buffer.from(tile(120,'#006a60','#fff'))).resize(192).png().toFile(W+'assets/icons/icon-192.png');
 await sharp(Buffer.from(tile(120,'#006a60','#fff'))).resize(512).png().toFile(W+'assets/icons/icon-512.png');
 await sharp(Buffer.from(tile(0,'#006a60','#fff',0,.8))).resize(180).png().toFile(W+'assets/icons/apple-touch-icon.png');
 await sharp(Buffer.from(tile(0,'#006a60','#fff',0,.78))).resize(512).png().toFile(W+'assets/icons/icon-maskable-512.png');
 // ico with embedded png
 const p=await sharp(Buffer.from(tile(120,'#006a60','#fff'))).resize(48).png().toBuffer();
 const h=Buffer.alloc(22);h.writeUInt16LE(0,0);h.writeUInt16LE(1,2);h.writeUInt16LE(1,4);h[6]=48;h[7]=48;h.writeUInt16LE(1,10);h.writeUInt16LE(32,12);h.writeUInt32LE(p.length,14);h.writeUInt32LE(22,18);
 fs.writeFileSync(W+'favicon.ico',Buffer.concat([h,p]));
 // team photos
 const t={ceo:'bikram',cto:'utsab',HoO:'nikit',ac:'sujan'};
 for(const k in t){await sharp(W+'assets/images/'+k+'.png').resize(560,560,{fit:'cover',position:'top'}).jpeg({quality:82,mozjpeg:true}).toFile(W+'assets/images/team/'+t[k]+'.jpg');}
 // og cover
 const og=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="#0d1513"/>
 <rect x="640" y="40" width="520" height="550" rx="64" fill="#005048"/>
 <circle cx="1010" cy="170" r="70" fill="#ffb870"/><rect x="700" y="420" width="150" height="150" rx="40" fill="#6bdbc8"/><circle cx="780" cy="130" r="38" fill="#ffb4a6"/>
 <g transform="translate(900 315) scale(.3) translate(-783.5 -784)"><path fill="#e8fffa" fill-rule="evenodd" d="${D}"/></g>
 <rect x="72" y="72" width="64" height="64" rx="18" fill="#6bdbc8"/><g transform="translate(104 104) scale(.0345) translate(-783.5 -784)"><path fill="#00201c" fill-rule="evenodd" d="${D}"/></g>
 <text x="72" y="360" font-family="Poppins, Helvetica, Arial, sans-serif" font-weight="700" font-size="92" fill="#dde5e2">Consica</text>
 <text x="72" y="456" font-family="Poppins, Helvetica, Arial, sans-serif" font-weight="700" font-size="92" fill="#6bdbc8">Labs</text></svg>`;
 fs.writeFileSync(W+'assets/brand/og-cover.svg',og);
 await sharp(Buffer.from(og)).png().toFile(W+'assets/images/og-cover.png');
})().catch(e=>{console.error(e);process.exit(1)});
