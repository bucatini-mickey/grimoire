// Two dials over the app's own screen, for choosing between.
window.dial = (style, o) => {
  const {R, seats, counted, passed, at, a, tally, need, dark, W, H, cx, cy} = o, T = 2*Math.PI, k = 2;
  const cv = document.createElement('canvas'); cv.width = 2*R*k; cv.height = 2*R*k; cv.className='mockdial';
  Object.assign(cv.style,{position:'absolute',left:cx-R+'px',top:cy-R+'px',width:2*R+'px',height:2*R+'px',zIndex:0,pointerEvents:'none'});
  const g = cv.getContext('2d'); g.scale(k,k); g.translate(R,R);
  const C = dark ? {gold:'#d9a94a',lite:'#f3d58a',deep:'#7a5722',face:'#1d1712',field:'#2a2018',red:'#c2412f',ink:'#f3ead6'} : {gold:'#9a6f24',lite:'#c79a45',deep:'#6b4b1c',face:'#efe3c4',field:'#e4d4ac',red:'#a8392c',ink:'#241c17'};
  const pol=(r,t)=>[r*Math.sin(t),-r*Math.cos(t)], circ=(r)=>{g.beginPath();g.arc(0,0,r,0,T)};
  const hand=(L,fill,line)=>{ g.save(); g.rotate(a); g.scale(.78,1); g.fillStyle=fill;
    g.beginPath();g.moveTo(-2,0);g.lineTo(-2,-L*.5);g.lineTo(2,-L*.5);g.lineTo(2,0);g.fill();
    const q=L*.06,y=-L*.53;g.beginPath();for(const [x,z] of [[0,-1],[1,0],[0,1],[-1,0]]){g.moveTo(x*q+q,y+z*q);g.arc(x*q,y+z*q,q,0,T)}g.fill();
    g.beginPath();g.moveTo(0,-L);g.bezierCurveTo(L*.02,-L*.9,L*.075,-L*.83,L*.075,-L*.77);g.quadraticCurveTo(L*.05,-L*.7,0,-L*.64);g.quadraticCurveTo(-L*.05,-L*.7,-L*.075,-L*.77);g.bezierCurveTo(-L*.075,-L*.83,-L*.02,-L*.9,0,-L);g.fill();
    g.beginPath();g.moveTo(-L*.13,-L*.68);g.quadraticCurveTo(-L*.07,-L*.63,-L*.02,-L*.655);g.lineTo(L*.02,-L*.655);g.quadraticCurveTo(L*.07,-L*.63,L*.13,-L*.68);g.quadraticCurveTo(L*.08,-L*.59,0,-L*.61);g.quadraticCurveTo(-L*.08,-L*.59,-L*.13,-L*.68);g.fill();
    g.fillStyle=C.face;g.beginPath();g.arc(0,y,q*.62,0,T);g.fill(); g.restore(); };
  if (style==='gothic') {
    circ(R-1);g.fillStyle=C.deep;g.fill();circ(R-3);g.fillStyle=C.gold;g.fill();circ(R-7);g.fillStyle=C.face;g.fill();
    // the chapter ring: one pointed niche for each seat, gilt once their hand is taken
    const r0=R*.72,r1=R-9;
    circ(r0);g.fillStyle=C.field;g.fill();
    seats.forEach((t,i)=>{ const w=Math.min(.2,T/seats.length*.27), up=counted.includes(i), now=i===at;
      g.save();g.rotate(t);g.beginPath();const b=-(r0+2),h=-(r1-2),x=(r0+8)*Math.sin(w)*.62;
      const y1=b-(r1-r0)*.42;g.moveTo(-x,b);g.lineTo(-x,y1);g.bezierCurveTo(-x,y1-6,-x*.35,h+4,0,h);g.bezierCurveTo(x*.35,h+4,x,y1-6,x,y1);g.lineTo(x,b);g.closePath();
      g.fillStyle=now?C.red:up?C.gold:C.field;g.fill();g.lineWidth=1.2;g.strokeStyle=now?C.red:C.gold;g.stroke();
      g.restore(); });
    for(let i=0;i<seats.length;i++){const m=seats[i]+(((seats[(i+1)%seats.length]-seats[i])%T+T)%T)/2;const [x,y]=pol((r0+r1)/2,m);g.fillStyle=C.gold;g.save();g.translate(x,y);g.rotate(m);g.beginPath();g.moveTo(0,-4);g.lineTo(2.6,0);g.lineTo(0,4);g.lineTo(-2.6,0);g.fill();g.restore()}
    circ(r0);g.lineWidth=1.5;g.strokeStyle=C.gold;g.stroke();
    // the rose: twelve cusped lights, and a small one within
    const n=12,rr=r0-4;g.lineWidth=1.1;g.strokeStyle=C.gold;g.globalAlpha=dark?.75:.8;
    for(let i=0;i<n;i++){g.save();g.rotate(i*T/n);const s=Math.sin(T/n/2);g.beginPath();g.moveTo(0,-rr*.42);g.moveTo(-rr*.42*s,-rr*.42);g.lineTo(-rr*.78*s,-rr*.78);g.arc(0,-rr*.8,rr*.8*s,Math.PI,0);g.lineTo(rr*.42*s,-rr*.42);g.stroke();
      g.beginPath();g.arc(0,-rr*.8,rr*.085,0,T);g.stroke();g.restore()}
    g.globalAlpha=1;
    hand(r0-2,C.red);
  } else {
    const put=(ch,r,t,size,ink)=>{const [x,y]=pol(r,t);g.font='700 '+size+'px "Grimoire Mono","Recursive",monospace';g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';g.fillText(ch,x,y+.5)};
    const n=seats.length*6,r=R-9;seats.forEach((t,i)=>{const nx=t+((seats[(i+1)%seats.length]-t)%T+T)%T,up=counted.includes(i),now=i===at;
      for(let m=1;m<7;m++)put(m===3.5?'+':':',r,t+(nx-t)*m/7,13,dark?'#8a6a34':'#a5884e');
      put(up||now?'#':'o',r,t,20,now?C.red:up?C.gold:(dark?'#8a6a34':'#a5884e'))});
    const L=R-26;let d=30;for(;d<L-6;d+=8)put('*',d,a,16,C.red);{const [x,y]=pol(L+1,a);g.save();g.translate(x,y);g.rotate(a);g.font='700 20px "Grimoire Mono","Recursive",monospace';g.fillStyle=C.red;g.textAlign='center';g.textBaseline='middle';g.fillText('^',0,4);g.restore()}
  }
  g.textAlign='center';g.textBaseline='middle';
  if(style==='gothic'){circ(R*.23);g.fillStyle=C.gold;g.fill();circ(R*.23-2.5);g.fillStyle=C.face;g.fill();g.font='700 '+R*.3+'px "Grimoire Title",Georgia,serif';g.fillStyle=C.ink;g.fillText(tally,0,R*.02)}
  else{g.font='700 17px "Grimoire Mono","Recursive",monospace';g.fillStyle=C.ink;g.fillText('['+tally+']',0,1)}
  return cv;
};
