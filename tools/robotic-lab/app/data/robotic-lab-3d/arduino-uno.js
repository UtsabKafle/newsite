/* NEXORA · Arduino Uno R3 through-hole 3D model.
 * Mechanical XY reference: Arduino UNO-TH_Rev3e.brd, A000066 CAD archive:
 * https://docs.arduino.cc/static/6bb7a3ca51ebee82a252f60c0b418787/A000066-cad-files.zip
 * Board-derived geometry: Arduino, CC BY-SA 4.0; this adaptation shares that license.
 * See 3D-MODELS-NOTICE.md. Package heights/finishes are visual approximations.
 * This builder owns only 3D geometry. No 2D registry or teaching pins are mutated.
 */
(function () {
  "use strict";
  var K = window.NXLearn && window.NXLearn.models3d;
  if (!K || typeof K.register !== "function") return;

  K.register("arduino-uno", function (c) {
    var m = K.createModel("Uno R3 through-hole edition, rebuilt from Arduino's Rev3e board layout. Board outline, mounting holes, header pitch and major component locations follow the CAD reference; package heights and surface details are illustrative.", [
      { label: "PCB", value: "68.58 × 53.34 mm" },
      { label: "Header pitch", value: "2.54 mm · four blocks" },
      { label: "Mounting holes", value: "4 × Ø3.2 mm" },
      { label: "Processor", value: "Socketed ATmega328P · DIP-28" }
    ]);
    var PCB = [0, 0, -6], PART = [0, 0, 10];
    /* Match the official Uno R3 blue solder mask and the real manufactured
       material stack: dark FR-4 edge, exposed copper, pale solder and the
       warm gold contact plating used by the female headers. */
     var PCB_TOP = "#176fa5", PCB_EDGE = "#0b416c", PCB_BACK = "#105982";
     var COPPER = "#b8743b", SOLDER = "#d8d5c8";
     var METAL = "#b9c4ca", GOLD = "#c4a15f", BLACK = "#20252b", SILK = "#e0eeea";
     var CAD = window.NXLearn && window.NXLearn.unoCadLayer;
     var ref = "PCB", role = "pcb";
    function p(x, y, z) { return [x - 34.29, y - 26.67, z]; }
    function tag(mesh) { mesh.ref = ref; mesh.role = role; return mesh; }
    function box(x, y, z, w, d, h, color, off) {
      var q = p(x, y, z);
      return tag(K.addBox(m, w, d, h, q[0], q[1], q[2], color, { edge: false, explode: off || PART }));
    }
    function softBox(x, y, z, w, d, h, bevel, color, off) {
      var q = p(x, y, z);
      var add = typeof K.addBeveledBox === "function" ? K.addBeveledBox : K.addBox;
      var args = add === K.addBox
        ? [m, w, d, h, q[0], q[1], q[2], color, { edge: false, explode: off || PART }]
        : [m, w, d, h, bevel, q[0], q[1], q[2], color, { edge: false, explode: off || PART }];
      return tag(add.apply(K, args));
    }
    function cyl(x, y, z, radius, height, color, off, axis, segments) {
      var q = p(x, y, z);
      return tag(K.addCylinder(m, radius, height, axis || "z", q[0], q[1], q[2], color, { edge: false, explode: off || PART, segments: segments || 24 }));
    }
    function mesh(vertices, faces, color, off) {
      return tag(K.addMesh(m, vertices.map(function (v) { return p(v[0], v[1], v[2]); }), faces, color, { edge: false, explode: off || PART }));
    }
    function quad(a, b, d, e, color, off) { return mesh([a,b,d,e], [[0,1,2,3]], color, off); }
    function label(name, x, y, z, off, extra) {
      var opts = { explode: off || PART };
      Object.keys(extra || {}).forEach(function (key) { opts[key] = extra[key]; });
      K.addLabel(m, name, p(x,y,z), opts);
    }
     function circle(x,y,r,n) {
       var pts=[];
       for(var i=0;i<n;i++) { var a=i*2*Math.PI/n; pts.push([x+r*Math.cos(a),y+r*Math.sin(a)]); }
       return pts;
     }

     /* The official board file is not a 3D mesh, but its routed copper and
        silkscreen are valuable physical evidence. Keep this layer local and
        bounded: the CAD data file contains only selected nets, pads, vias and
        printing, while this builder gives them conservative manufactured
        elevations instead of pretending the source contains package meshes. */
     function addCadDetails() {
       if (!CAD) return;
       var traceTopVertices = [], traceTopFaces = [];
       var traceBottomVertices = [], traceBottomFaces = [];
       function traceColor(net) {
         var n = String(net || "").toUpperCase();
         if (n === "GND") return "#9d6338";
         if (/^\+?3V3$/.test(n)) return "#d18b4a";
         if (/^\+?5V$/.test(n) || n === "VIN" || n === "PWRIN") return "#c77b3c";
         return COPPER;
       }
       function addTrace(record) {
         var layer = Number(record[1]);
         if (layer !== 1 && layer !== 16) return;
         var x1 = Number(record[2]), y1 = Number(record[3]);
         var x2 = Number(record[4]), y2 = Number(record[5]);
         var width = Math.max(0.09, Math.min(1.5, Number(record[6]) || 0.25));
         var dx = x2 - x1, dy = y2 - y1, length = Math.sqrt(dx * dx + dy * dy);
         if (!isFinite(length) || length < 0.001) return;
         var nx = -dy / length * width * 0.5, ny = dx / length * width * 0.5;
         var z = layer === 1 ? 1.635 : -0.035;
         var vertices = layer === 1 ? traceTopVertices : traceBottomVertices;
         var faces = layer === 1 ? traceTopFaces : traceBottomFaces;
         var base = vertices.length;
         vertices.push(
           p(x1 + nx, y1 + ny, z), p(x2 + nx, y2 + ny, z),
           p(x2 - nx, y2 - ny, z), p(x1 - nx, y1 - ny, z)
         );
         faces.push({
           idx: [base, base + 1, base + 2, base + 3],
           color: traceColor(record[0]),
           material: { roughness: 0.28, metalness: 0.84 }
         });
       }
       (CAD.segments || []).forEach(addTrace);
       function finishTrace(vertices, faces, name) {
         if (!vertices.length) return null;
         var mesh = K.addMesh(m, vertices, faces, COPPER, { edge: false, explode: PCB, alpha: 0.96 });
         mesh.ref = "CAD";
         mesh.role = name;
         return mesh;
       }
       finishTrace(traceTopVertices, traceTopFaces, "cad-trace-top");
       finishTrace(traceBottomVertices, traceBottomFaces, "cad-trace-bottom");

       (CAD.vias || []).forEach(function (via) {
         var q = p(Number(via[1]), Number(via[2]), 0.8);
         var drill = Math.max(0.16, Number(via[3]) || 0.3);
         var mesh = K.addTube(m, q[0], q[1], q[2], drill * 0.5 + 0.22, drill * 0.5,
           1.72, "z", traceColor(via[0]), { edge: false, explode: PCB, segments: 12, alpha: 0.94 });
         mesh.ref = "CAD";
         mesh.role = "cad-via";
       });

       (CAD.pads || []).forEach(function (pad) {
         var q = p(Number(pad[2]), Number(pad[3]), 1.66);
         var diameter = Math.max(0.5, Number(pad[4]) || 1);
         var drill = Math.max(0.16, Number(pad[5]) || diameter * 0.45);
         var mesh = K.addTube(m, q[0], q[1], q[2], diameter * 0.5, Math.min(diameter * 0.46, drill * 0.5),
           0.12, "z", traceColor(pad[6]), { edge: false, explode: PCB, segments: 16, alpha: 0.98 });
         mesh.ref = "CAD";
         mesh.role = "cad-pad";
       });

       var silkVertices = [], silkFaces = [];
       (CAD.silkscreen && CAD.silkscreen.lines || []).forEach(function (line) {
         var x1 = Number(line[1]), y1 = Number(line[2]), x2 = Number(line[3]), y2 = Number(line[4]);
         var width = Math.max(0.07, Math.min(0.7, Number(line[5]) || 0.2));
         var dx = x2 - x1, dy = y2 - y1, length = Math.sqrt(dx * dx + dy * dy);
         if (!isFinite(length) || length < 0.001) return;
         var nx = -dy / length * width * 0.5, ny = dx / length * width * 0.5, base = silkVertices.length;
         silkVertices.push(p(x1 + nx, y1 + ny, 1.705), p(x2 + nx, y2 + ny, 1.705),
           p(x2 - nx, y2 - ny, 1.705), p(x1 - nx, y1 - ny, 1.705));
         silkFaces.push({ idx: [base, base + 1, base + 2, base + 3], color: SILK });
       });
       if (silkVertices.length) {
         var silkMesh = K.addMesh(m, silkVertices, silkFaces, SILK, { edge: false, explode: PCB, alpha: 0.96 });
         silkMesh.ref = "CAD";
         silkMesh.role = "cad-silkscreen";
       }

       (CAD.silkscreen && CAD.silkscreen.text || []).forEach(function (record) {
         var textX = Number(record[1]), textY = Number(record[2]);
         /* Eagle's text origin can sit just beyond the routed board outline
            when a label is intended for a library footprint. Do not turn
            those two source records into geometry floating outside the Uno. */
         if (textX < 0 || textX > 68.58 || textY < 0 || textY > 53.34) return;
         var cadText = String(record[5] || "").toUpperCase();
         /* Header pin names are authored by the model's teaching-aware header
            layout below. Keeping the same CAD strings as a second raised font
            creates the white duplicate clusters visible in the inspection
            screenshot, so only non-header source printing is imported here. */
         if (/^(?:5V|3V3|RESET|VIN|GND|AREF|SCL|SDA|A[0-5])$/.test(cadText)) return;
         var rotation = String(record[4] || "0");
         var angle = rotation === "R90" ? Math.PI / 2 : (rotation === "R180" ? Math.PI : (rotation === "R270" ? -Math.PI / 2 : 0));
         var q = p(textX, textY, 1.725);
         var height = Math.max(0.55, Math.min(3.2, Number(record[3]) || 1));
         var made = K.addText(m, record[5], q[0], q[1], q[2], height, {
           color: SILK, edge: false, explode: PCB, gap: 0.45, thickness: 0.72,
           flip: rotation.charAt(0) === "M"
         });
         (made || []).forEach(function (mesh) {
           mesh.ref = "CAD";
           mesh.role = "cad-silkscreen";
           if (angle) K.rotateMesh(mesh, "z", angle, q[0], q[1], q[2]);
         });
       });
     }
    // A genuine open tube: annuli and inside walls, never capped with a disk.
    function tube(x,y,z,outer,inner,length,axis,color,off,n) {
      n=n||24;
      var vertices=[], faces=[];
      function at(a,r,t) { return axis==='x' ? [x+t,y+r*Math.cos(a),z+r*Math.sin(a)] : [x+r*Math.cos(a),y+r*Math.sin(a),z+t]; }
      for(var i=0;i<n;i++) {
        var a=i*2*Math.PI/n;
        vertices.push(at(a,outer,-length/2),at(a,outer,length/2),at(a,inner,-length/2),at(a,inner,length/2));
      }
      for(i=0;i<n;i++) {
        var j=(i+1)%n, u=i*4, v=j*4;
        faces.push([u,v,v+1,u+1],[u+2,u+3,v+3,v+2],[u+1,v+1,v+3,u+3],[u,v,v+2,u+2]);
      }
      return mesh(vertices,faces,color,off);
    }
    function platedPad(x, y, outer, inner, refRole, off) {
      var previous = role;
      role = refRole || "through-hole-pad";
      tube(x, y, -0.07, outer, inner, 0.12, "z", COPPER, off || PCB, 16);
      role = previous;
    }
    // Contours are in the official CAD's millimetres, with USB on the left.
    // Round only the three 1 mm corner arcs specified in the CAD.
    function arc(cx,cy,start) { var a=[]; for(var i=0;i<=6;i++){var t=(start+i*15)*Math.PI/180;a.push([cx+Math.cos(t),cy+Math.sin(t)]);} return a; }
    var outline=arc(1,1,180).concat([[65.04,0]],arc(65.04,1,270).slice(1),[[66.04,2.54],[68.58,5.08],[68.58,37.846],[66.04,40.386],[66.04,51.816],[64.516,53.34],[1,53.34]],arc(1,52.34,90).slice(1));
    var holes=[[66.04,35.56],[66.04,7.62],[15.24,50.8],[13.97,2.54]];
    var contours=[outline].concat(holes.map(function(h){return circle(h[0],h[1],1.6,24);}));
    // Even/odd scan conversion builds an extruded board with open through-holes.
    // Small faces also avoid large PCB polygons hiding low parts in the painter renderer.
    var edges=[], xs=[];
    contours.forEach(function(contour){ contour.forEach(function(a,i){var b=contour[(i+1)%contour.length]; edges.push([a,b]); xs.push(a[0]);
       quad([a[0],a[1],0],[b[0],b[1],0],[b[0],b[1],1.6],[a[0],a[1],1.6],PCB_EDGE,PCB);
    }); });
    for(var gridX=2;gridX<68.58;gridX+=2)xs.push(gridX);
    xs=xs.sort(function(a,b){return a-b;}).filter(function(x,i,a){return !i || x-a[i-1]>0.00001;});
    function ey(edge,x){var a=edge[0],b=edge[1];return a[1]+(x-a[0])*(b[1]-a[1])/(b[0]-a[0]);}
    for(var s=0;s<xs.length-1;s++) {
      var x0=xs[s],x1=xs[s+1],mid=(x0+x1)/2;
      var crossing=edges.filter(function(e){return mid>Math.min(e[0][0],e[1][0]) && mid<Math.max(e[0][0],e[1][0]);}).sort(function(a,b){return ey(a,mid)-ey(b,mid);});
      for(var e=0;e<crossing.length;e+=2) {
        var lo=crossing[e],hi=crossing[e+1];
        var slices=Math.max(1,Math.ceil((ey(hi,mid)-ey(lo,mid))/2));
        for(var k=0;k<slices;k++) {
          var a0=ey(lo,x0)+(ey(hi,x0)-ey(lo,x0))*k/slices, a1=ey(lo,x1)+(ey(hi,x1)-ey(lo,x1))*k/slices;
          var b0=ey(lo,x0)+(ey(hi,x0)-ey(lo,x0))*(k+1)/slices, b1=ey(lo,x1)+(ey(hi,x1)-ey(lo,x1))*(k+1)/slices;
           mesh([[x0,a0,0],[x1,a1,0],[x1,b1,0],[x0,b0,0],[x0,a0,1.6],[x1,a1,1.6],[x1,b1,1.6],[x0,b0,1.6]],[
             {idx:[0,3,2,1],color:PCB_BACK}, {idx:[4,5,6,7],color:PCB_TOP}
           ],PCB_TOP,PCB);
        }
      }
    }
    role="mounting-ring";
    holes.forEach(function(h){tube(h[0],h[1],1.63,2.05,1.6,0.08,'z',METAL,PCB);tube(h[0],h[1],-0.03,2.05,1.6,0.08,'z',METAL,PCB);});
    // Plated barrel through the board so the holes read as drilled metal, not background.
    holes.forEach(function(h){tube(h[0],h[1],0.8,1.6,1.45,1.5,'z',METAL,PCB,16);});

    // Small raised vector silkscreen; stays attached to its physical surface at all angles.
    var font={
      'A':['010','101','111','101','101'],'B':['110','101','110','101','110'],'C':['011','100','100','100','011'],
      'D':['110','101','101','101','110'],'E':['111','100','110','100','111'],'F':['111','100','110','100','100'],
      'G':['011','100','101','101','011'],'H':['101','101','111','101','101'],'I':['111','010','010','010','111'],
      'J':['001','001','001','101','010'],'K':['101','101','110','101','101'],'L':['100','100','100','100','111'],
      'M':['101','111','111','101','101'],'N':['101','111','111','111','101'],'O':['010','101','101','101','010'],
      'P':['110','101','110','100','100'],'Q':['010','101','101','111','011'],'R':['110','101','110','101','101'],
      'S':['011','100','010','001','110'],'T':['111','010','010','010','010'],'U':['101','101','101','101','111'],
      'V':['101','101','101','101','010'],'W':['101','101','111','111','101'],'X':['101','101','010','101','101'],
      'Y':['101','101','010','010','010'],'Z':['111','001','010','100','111'],
      '0':['111','101','101','101','111'],'1':['010','110','010','010','111'],'2':['110','001','010','100','111'],
      '3':['110','001','010','001','110'],'4':['101','101','111','001','001'],'5':['111','100','110','001','110'],
      '6':['011','100','111','101','111'],'7':['111','001','010','010','010'],'8':['111','101','111','101','111'],
      '9':['111','101','111','001','110'],'-':['000','000','111','000','000'],'.':['000','000','000','000','010'],
      '(':['001','010','010','010','001'],')':['100','010','010','010','100'],'~':['010','101','000','000','000']
    };
    function text(str,x,y,height,z,color,off) {
      var size=height/5, start=x-(str.length*4-1)*size/2, previous=role;
      role='silkscreen';
      str.split('').forEach(function(ch,ci){
        var glyph=font[ch];if(!glyph)return;var vs=[],fs=[];
        glyph.forEach(function(row,ri){for(var col=0;col<3;col++){if(row[col]!=='1')continue;var xx=start+(ci*4+col)*size,yy=y+(2-ri)*size, n=vs.length;
          vs.push([xx,yy,z],[xx+size*.92,yy,z],[xx+size*.92,yy+size*.92,z],[xx,yy+size*.92,z]);fs.push([n,n+1,n+2,n+3]);
        }});mesh(vs,fs,color||SILK,off||PCB);
      });role=previous;
    }
     if (CAD) {
       /* Arduino/UNO/DIGITAL/ANALOG IN are imported from the Rev3e source
          below. Keep only the local R3 and POWER marks that are not present in
          the bounded CAD text selection. The no-CAD branch preserves the
          standalone builder's useful fallback appearance. */
       text('R3',52.5,33.1,1.4,1.66);
       text('POWER',36.8,7.1,1,1.66);
     } else {
       text('ARDUINO',43,39.4,2.25,1.66);text('UNO',44,33.8,4.2,1.66);text('R3',52.5,33.1,1.4,1.66);
       text('DIGITAL (PWM~)',42,46.25,1.05,1.66);text('POWER',36.8,7.1,1,1.66);text('ANALOG IN',57.1,7.1,1,1.66);
     }

    // Capability bucket per header terminal, keyed by the lab pin id. This is
    // a property of the physical pin (which pins carry PWM, which are ground),
    // authored here so the 3D model is self-describing; the viewer prefers the
    // bridged lab kind whenever the component supplies one.
    var PIN_KIND={
      SCL:'digital',SDA:'digital',AREF:'analog',GND:'gnd',
      D13:'digital',D12:'digital',D11:'pwm',D10:'pwm',D9:'pwm',D8:'digital',
      D7:'digital',D6:'pwm',D5:'pwm',D4:'digital',D3:'pwm',D2:'digital',
      D1:'serial',D0:'serial',
      NC:'other',IOREF:'power',RESET:'other','3V3':'power','5V':'power',
      GND1:'gnd',GND2:'gnd',VIN:'power',
      A0:'analog',A1:'analog',A2:'analog',A3:'analog',A4:'analog',A5:'analog'
    };
    // The board prints "GND" three times. The pill keeps the printed name; this
    // is the short disambiguator shown on hover, on selection and to a screen
    // reader, so "which GND?" is answerable.
    var PIN_SUB={
      GND:'digital header',GND1:'power · 1 of 2',GND2:'power · 2 of 2',
      NC:'not connected',IOREF:'5 V logic reference',RESET:'active low',
      AREF:'ADC reference',SCL:'shares A5',SDA:'shares A4',
      D0:'serial RX',D1:'serial TX',D13:'onboard L LED',VIN:'7–12 V in'
    };

    // Four continuous 8.5 mm female housings with recessed wells, contact leaves and solder tails.
    var headerDefs=[
      {ref:'IOH',x:18.796,y:50.8,names:['SCL','SDA','AREF','GND','D13','D12','D11','D10','D9','D8']},
      {ref:'IOL',x:45.72,y:50.8,names:['D7','D6','D5','D4','D3','D2','D1','D0']},
      {ref:'POWER',x:27.94,y:2.54,names:['NC','IOREF','RESET','3V3','5V','GND1','GND2','VIN']},
      {ref:'AD',x:50.8,y:2.54,names:['A0','A1','A2','A3','A4','A5']}
    ];
    var digitalTierIdx = 0, powerTierIdx = 0;

    headerDefs.forEach(function(h){
      ref=h.ref;role='header-housing';var n=h.names.length, center=h.x+(n-1)*1.27, off=[0,h.y>25?6:-6,17];
       softBox(center,h.y,2.2,n*2.54,2.54,1.2,.32,BLACK,off);
       softBox(center,h.y-0.98,6.45,n*2.54,.58,7.3,.12,BLACK,off);softBox(center,h.y+.98,6.45,n*2.54,.58,7.3,.12,BLACK,off);
       for(var i=0;i<=n;i++)softBox(h.x-1.27+i*2.54,h.y,6.45,.66,1.4,7.3,.10,BLACK,off);
       h.names.forEach(function(name,i){var x=h.x+i*2.54;
         role='socket-well';softBox(x,h.y,8.25,1.85,1.35,.12,.08,'#070b10',off);
         role='socket-contact';box(x-.56,h.y,8.75,.16,.95,.5,GOLD,off);box(x+.56,h.y,8.75,.16,.95,.5,GOLD,off);
         role='header-tail';box(x,h.y,.1,.55,.55,3.2,METAL,off);
         platedPad(x,h.y,1.02,.43,'header-pad',PCB);
         role='solder';cyl(x,h.y,-.12,.85,.24,SOLDER,PCB,'z',12);
        var display=name.replace(/^GND[12]$/,'GND');
        // Four staggered tiers: at 2.54 mm pitch the pills are wider than
        // the pin spacing, so neighbours must never share a row.
        // Use continuous tier index across all digital headers (y>25) and all power headers (y<25).
        var tiers=h.y>25?[-26,-46,-66,-86]:[26,46,66,86];
        var tierIdx = h.y>25 ? digitalTierIdx++ : powerTierIdx++;
        // A header socket opens upwards (+z): its name belongs to the
        // component side of the board, and must not read through the PCB.
        label(display,x,h.y,10.2,off,{pin:true,dx:4,dy:tiers[tierIdx%4],
          id:name,kind:PIN_KIND[name]||'other',sub:PIN_SUB[name],normal:[0,0,1]});
        var print=name.replace(/^D(?=\d)/,'').replace(/^GND[12]$/,'GND');
        text(print,x,h.y>25?48:5.05,print.length>3?.58:.72,1.67,SILK,PCB);
      })
    });

    // USB-B shell: bevelled mouth, hollow metal walls and a recessed insulator.
    ref='X2';role='usb-shell';var usbOff=[-7,0,8], cy=38.1;
    var outer=[[-5.9,1.6],[5.9,1.6],[5.9,10.6],[3.9,12.6],[-3.9,12.6],[-5.9,10.6]];
    var inner=[[-5.25,2.3],[5.25,2.3],[5.25,10.25],[3.6,11.9],[-3.6,11.9],[-5.25,10.25]];
    for(var u=0;u<6;u++){var v=(u+1)%6;
      quad([-6.34,cy+outer[u][0],outer[u][1]],[-6.34,cy+outer[v][0],outer[v][1]],[9.41,cy+outer[v][0],outer[v][1]],[9.41,cy+outer[u][0],outer[u][1]],METAL,usbOff);
      quad([-6.34,cy+inner[u][0],inner[u][1]],[8.8,cy+inner[u][0],inner[u][1]],[8.8,cy+inner[v][0],inner[v][1]],[-6.34,cy+inner[v][0],inner[v][1]],'#78868c',usbOff);
      quad([-6.34,cy+outer[u][0],outer[u][1]],[-6.34,cy+inner[u][0],inner[u][1]],[-6.34,cy+inner[v][0],inner[v][1]],[-6.34,cy+outer[v][0],outer[v][1]],'#e1e7e8',usbOff);
    }
    role='usb-insulator';softBox(8.7,cy,6.8,.6,10.4,9,.12,'#273139',usbOff);softBox(2,cy,5.5,10,6.3,3.4,.28,'#e7e1d1',usbOff);
    role='usb-contact';[-2,2].forEach(function(y){[4,7].forEach(function(z){box(-1.9,cy+y,z,4,.75,.25,GOLD,usbOff);});});
    role='usb-shell';[-3,3].forEach(function(y){box(3.8,cy+y,12.62,3,1,.05,'#7c888e',usbOff);});
    [32.1,44.1].forEach(function(y){box(3.81,y,.3,1.8,.6,3.5,METAL,usbOff);platedPad(3.81,y,1.22,.66,'usb-mount-pad',PCB);});
    label('USB-B',2,38.1,12.8,usbOff,{dx:-58,dy:-20,part:'usb',normal:[-0.8,0,0.5]});

    // DC jack: rectangular rear housing, open barrel, recessed metal centre pin.
    ref='X1';role='dc-housing';var dcOff=[-7,0,8];
    softBox(8.2,7.8,6.1,7,9,9,.42,BLACK,dcOff);softBox(1.4,7.8,2.1,6.6,9,1,.25,BLACK,dcOff);
    role='dc-barrel';tube(1.5,7.8,6.1,4.5,3.05,6.6,'x',BLACK,dcOff,28);
    tube(-1.82,7.8,6.1,3.12,2.85,.2,'x','#59656b',dcOff,28);
    role='dc-contact';cyl(2,7.8,6.1,1.05,5.5,METAL,dcOff,'x',18);
    label('DC power',3,7.8,10.8,dcOff,{dx:-78,dy:-65,part:'jack',normal:[-0.8,0,0.5]});

    // Socketed DIP-28, at the real Rev3e location. 14 formed legs per side.
    ref='ZU4';role='dip-socket';var dipOff=[0,0,11];
    softBox(46.355,16.383,2.85,35.8,10.1,2.5,.42,'#171b20',dipOff);
    role='dip-body';softBox(46.355,16.383,5.45,34.9,6.6,3.2,.34,'#292e32',dipOff);
    softBox(46.355,16.383,7.1,33.8,5.9,.18,.09,'#343a3d',dipOff);
    // Pin-1 marker at the left end of the package, where leg 1 sits.
    role='dip-notch';cyl(30.2,16.383,7.23,.9,.08,'#0c1115',dipOff,'z',16);
    text('ATMEGA328P',46.355,16.3,1.15,7.24,'#a5acae',dipOff);
    role='dip-lead';
    for(var pin=0;pin<14;pin++)[-1,1].forEach(function(side){var x=29.845+pin*2.54,y=16.383+side*3.81;
      box(x,y,3.35,.48,.42,4.8,METAL,dipOff);box(x,16.383+side*3.47,5.5,.48,1.1,.3,METAL,dipOff);
      box(x,y,-.1,.48,.42,2.1,METAL,dipOff);
      platedPad(x,y,.96,.42,'dip-pad',PCB);
      role='solder';cyl(x,y,-.12,.65,.24,SOLDER,PCB,'z',10);role='dip-lead';
    });
    label('ATmega328P',46.355,16.383,7.4,dipOff,{dx:20,dy:22,part:'mcu',normal:[0,0,1]});

    // ATmega16U2 QFN package, USB crystal and the main processor's resonator.
    ref='U3';role='usb-mcu';softBox(19.939,34.671,2.15,5,5,1.1,.2,'#24292f');
    for(var q=0;q<8;q++)[-1,1].forEach(function(side){var delta=-1.75+q*.5;
      box(19.939+delta,34.671+side*2.6,1.85,.25,.65,.3,METAL);
      box(19.939+side*2.6,34.671+delta,1.85,.65,.25,.3,METAL);
    });
    text('16U2',19.939,34.671,.65,2.73,'#939ba0',PART);label('ATmega16U2',19.939,34.671,3,PART,{dx:-46,dy:-18,part:'usb-chip',normal:[0,0,1]});
    ref='Y1';role='crystal';box(18.923,26.162,2,10.8,4.5,.6,METAL);box(18.923,26.162,3.1,6.85,3.5,2,METAL);
    [-3.425,3.425].forEach(function(x){cyl(18.923+x,26.162,3.1,1.75,2,METAL);});
    text('16.000',18.923,26.162,.65,4.13,'#4b555b',PART);
    ref='Y2';role='resonator';box(41.275,24.892,2.15,3.2,1.3,1.1,'#a19b88');
    [-1,0,1].forEach(function(x){box(41.275+x,24.892,1.72,.45,1.65,.24,METAL);});
    label('16 MHz resonator',41.275,24.892,2.8,PART,{dx:-32,dy:-26,part:'crystal',normal:[0,0,1]});
    label('USB crystal',18.923,26.162,4.3,PART,{dx:-50,dy:82,normal:[0,0,1]});

    // SOT-223 regulator and two aluminium electrolytic capacitors.
    ref='U1';role='regulator';softBox(7.747,17.399,2.3,3.5,6.5,1.4,.18,BLACK);
    box(4.7,17.399,1.84,3,3.5,.35,METAL);
    [-2.3,0,2.3].forEach(function(d){box(10.5,17.399+d,1.82,2.3,.65,.3,METAL);});
    label('Voltage regulator',7.747,17.399,3.2,PART,{dx:-64,dy:16,part:'regulator',normal:[0,0,1]});
    [[18.415,9.144,'PC2'],[25.527,9.144,'PC1']].forEach(function(a){ref=a[2];role='capacitor';
      box(a[0],a[1],1.9,6.6,6.6,.6,'#303338');cyl(a[0],a[1],4.6,3.15,5,METAL);cyl(a[0],a[1],7.15,2.9,.12,'#dce0dc');
      box(a[0],a[1],7.23,4.3,.12,.03,'#7d8584');box(a[0],a[1],7.23,.12,4.3,.03,'#7d8584');
      box(a[0]-2.5,a[1],7.25,.5,2.5,.04,'#4b5356');
    });

    // The reset switch sits beside USB at the upper-left edge, not at board centre.
    ref='RESET';role='reset-switch';softBox(6.35,49.403,2.25,5.7,4,1.3,.24,BLACK);softBox(6.35,49.403,3.03,5.5,3.8,.26,.08,METAL);
    cyl(6.35,49.403,3.6,1.35,1.1,'#963c35');
     [-1,1].forEach(function(side){[-1,1].forEach(function(s2){var tx=6.35+side*3.5,ty=49.403+s2*2.25;box(tx,ty,1.85,1.6,1,.3,METAL);platedPad(tx,ty,.92,.38,'reset-pad',PCB);});});
    text('RESET',6.35,45.7,.8,1.66);label('Reset button',6.35,49.403,4.3,PART,{dx:-40,dy:-35,part:'reset',normal:[0,0,1]});

    // Both 2×3 ICSP headers on 2.54 mm pitch, including the USB interface header.
    function icsp(name,x,y,vertical){
      ref=name;role='icsp-housing';var off=[name==='ICSP'?5:-3,0,14];
       softBox(x,y,2.85,vertical?5.08:7.62,vertical?7.62:5.08,2.5,.28,BLACK,off);
       for(var a=0;a<3;a++)for(var b=0;b<2;b++){var xx=x+(vertical?(b-.5):(a-1))*2.54, yy=y+(vertical?(a-1):(b-.5))*2.54;
         role='icsp-post';box(xx,yy,4.55,.64,.64,8.2,GOLD,off);platedPad(xx,yy,1.02,.43,'icsp-pad',PCB);role='solder';cyl(xx,yy,-.1,.85,.2,SOLDER,PCB,'z',10);
      }
      label(name==='ICSP'?'ICSP header':'USB ICSP',x,y,8.8,off,{dx:30,dy:12,
        part:name==='ICSP'?'icsp':null,normal:[0,0,1]});
    }
    icsp('ICSP',64.897,27.94,true);icsp('ICSP1',18.288,46.228,false);

    // SMD passives at CAD locations. No invented circuit traces or simulated behavior.
    function smd(name,x,y,w,d,color,turn){ref=name;role='smd';
      box(x,y,1.95,turn?d:w,turn?w:d,.6,color);
      [-1,1].forEach(function(side){box(x+(turn?0:side*w*.43),y+(turn?side*w*.43:0),2,turn?d:.35,turn?.35:d,.65,METAL);});
    }
    [['C2',12.065,29.845],['C4',27.94,44.45],['C7',27.94,31.496],['C5',27.94,29.845],['C6',45.72,22.86],['C8',12.7,41.91],['C9',16.002,29.591],['C11',22.225,29.591],['C10',44.323,10.541]].forEach(function(a){smd(a[0],a[1],a[2],1.6,.8,'#bbab81');});
    smd('C1',18.415,15.367,1.6,.8,'#bbab81',true);smd('C3',25.527,15.367,1.6,.8,'#bbab81',true);
    smd('F1',4.064,26.543,4.6,3.2,'#b99f3f',true);smd('D1',21.59,2.794,4.6,2.7,'#333638');
    smd('L1',7.62,45.085,2,1.25,'#454a4d');smd('R1',19.05,29.591,1.6,.8,'#343b40');smd('R2',41.275,22.733,1.6,.8,'#343b40');
     [[27.94,39.37],[27.94,23.876],[58.42,33.782],[12.827,36.83]].forEach(function(a,i){smd('RN'+(i+1),a[0],a[1],3.2,1.6,'#2a3035',true);});
     smd('U5',19.05,20.32,3,3,'#30363a');smd('U2',21.971,15.24,2.9,1.6,'#30363a');smd('T1',8.128,26.543,2.9,1.6,'#30363a');
     [['ON',58.42,36.576,'#7ba93e'],['RX',27.94,34.29,'#dfb748'],['TX',27.94,36.576,'#dfb748'],['L',27.94,42.164,'#dfb748']].forEach(function(a){
       smd(a[0],a[1],a[2],2,1.25,'#ddd3ad');ref=a[0];role='led-lens';softBox(a[1],a[2],2.37,1.25,1,.18,.08,a[3]);cyl(a[1],a[2],2.49,.32,.12,a[3],PCB,'z',12);text(a[0],a[1]+3,a[2],.8,1.66);
     });
     label('Status LEDs',27.94,36.576,2.7,PART,{dx:36,dy:-8,part:'leds',normal:[0,0,1]});
     ref='PCB';text('UNO R3',34,28,3,-.05,SILK,PCB);
     addCadDetails();
     return m;
   });
 })();
