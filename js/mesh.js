// A continuous tube with a shared topology, so each node keeps its neighbours during a morph.
requestAnimationFrame(() => requestAnimationFrame(() => {
  const canvas = document.querySelector('#mesh');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const lite = innerWidth < 740 || navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 4;
  const rows = lite ? 84 : 128, cols = lite ? 10 : 16;
  const {sin, cos, PI, hypot} = Math;
  const tau = PI * 2;
  const curves = {
    ai: t => [sin(t)+2*sin(2*t),cos(t)-2*cos(2*t),-1.08*sin(3*t)],
    api: t => [2.65*cos(t),1.35*sin(2*t),1.05*sin(t)],
    bots: t => [2.15*cos(t),2.15*sin(t),1.24*sin(4*t)],
    local: t => [2.12*cos(t),1.95*sin(t),.28*sin(2*t)],
    web: t => [2.2*Math.tanh(2*cos(t)),1.6*Math.tanh(2*sin(t)),.6*sin(2*t)],
    flow: t => [2.5*sin(t),1.6*cos(3*t),cos(t)]
  };
  function geometry(id) {
    const curve = curves[id], points = [];
    for (let i=0;i<rows;i++) {
      const t = tau*i/rows, [x,y,z] = curve(t);
      const [a,b,c] = curve(t+.001).map((v,j) => v-curve(t-.001)[j]);
      const len = hypot(a,b,c), flat = hypot(a,b);
      const u = [-b/flat,a/flat,0], v = [-a*c/flat/len,-b*c/flat/len,flat/len];
      for (let j=0;j<cols;j++) {
        const f = tau*j/cols + t*2, r = id==='local' ? 1.22 : .64+.105*sin(t*3);
        points.push([x,y,z].map((p,k) => p + r*(cos(f)*u[k]+sin(f)*v[k])));
      }
    }
    return points;
  }
  let target = geometry('ai'), current = target.map(p => p.slice());
  let active='ai', visible=false, frameId=0, angle=0, last=0;
  let mx=0,my=0,rx=0,ry=0,w,h;
  const screen=current.map(() => [0,0,0]);
  const links=[];
  for(let i=0;i<rows;i++) for(let j=0;j<cols;j++){
    const p=i*cols+j, q=((i+1)%rows)*cols+j;
    links.push([p,q],[p,i*cols+(j+1)%cols]);
    if ((i+j)%3===0) links.push([p,q-j+(j+1)%cols]);
  }
  function draw(delta) {
    const blend = reduced.matches ? 1 : 1-Math.exp(-delta*.006);
    rx+=(mx-rx)*blend; ry+=(my-ry)*blend;
    const ax=-.23+ry+.19*sin(angle), ay=.24+rx+.42*sin(angle*.73), az=-.37+angle*.27;
    const scale=Math.min(w,h)*.126;
    for(let i=0;i<current.length;i++){
      const point=current[i];
      for(let j=0;j<3;j++) point[j]+=(target[i][j]-point[j])*blend;
      const [x,y,z]=point, a=x*cos(ay)+z*sin(ay), b=z*cos(ay)-x*sin(ay);
      const d=y*cos(ax)-b*sin(ax), depth=y*sin(ax)+b*cos(ax);
      const factor=scale*12/(12-depth);
      const s=screen[i];
      s[0]=w*.5+(a*cos(az)-d*sin(az))*factor;
      s[1]=h*.5+(d*cos(az)+a*sin(az))*factor;
      s[2]=Math.max(0,Math.min(1,(depth+2.6)/5.2));
    }
    ctx.clearRect(0,0,w,h);
    ctx.strokeStyle='#c2d2e4';ctx.lineWidth=lite ? .85 : .75;
    for(let band=0;band<6;band++){
      ctx.beginPath();
      for(const [a,b] of links){
        const p=screen[a],q=screen[b];
        if(Math.floor((p[2]+q[2])*2.99)!==band)continue;
        ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);
      }
      ctx.globalAlpha=.07+.019*band*band;ctx.stroke();
    }
    ctx.fillStyle='#f6fbff';
    for(let i=0;i<screen.length;i++){
      const [x,y,d]=screen[i];ctx.globalAlpha=.22+.78*d;
      ctx.beginPath();ctx.arc(x,y,(.46+1.24*d)*(i%19===0?1.8:1),0,tau);ctx.fill();
    }
    ctx.globalAlpha=1;
  }
  function tick(now){
    if (reduced.matches || document.hidden || !visible) return;
    const dt=Math.min(65,now-last);
    if(dt>=32){last=now;angle+=dt*.00016;draw(dt)}
    frameId=requestAnimationFrame(tick);
  }
  function refresh(){
    cancelAnimationFrame(frameId);
    if(!visible || document.hidden)return;
    draw(40);
    if(!reduced.matches)frameId=requestAnimationFrame(tick);
  }
  function size(){
    const dpr=Math.min(devicePixelRatio,1.5);
    w=canvas.clientWidth;h=canvas.clientHeight;
    canvas.width=w*dpr;canvas.height=h*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);refresh();
  }
  function select(e){
    const id=e.target.closest('[data-shape]')?.dataset.shape;
    if(!Object.hasOwn(curves,id)||id===active)return;
    active=id;target=geometry(id);
    document.querySelectorAll('.switch button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.shape===id)));
    refresh();
  }
  for(const name of ['focusin','pointerover','click'])document.addEventListener(name,select);
  canvas.addEventListener('pointermove',e=>{mx=(e.offsetX/w-.5)*.54;my=(e.offsetY/h-.5)*.42});
  canvas.addEventListener('pointerleave',()=>{mx=my=0});
  document.addEventListener('visibilitychange',refresh);
  reduced.addEventListener('change',refresh);
  size();
  new ResizeObserver(size).observe(canvas);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;refresh()}).observe(canvas);
}));
