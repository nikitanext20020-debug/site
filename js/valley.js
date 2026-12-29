// Pixel-art sky and terrain shaders from Nik’s eStage homepage.
const dither = `precision highp float;
float b2(vec2 a){a=floor(a);return fract(a.x*.5+a.y*a.y*.75);}
float bayer(vec2 a){return b2(.5*a)*.25+b2(a);}
`;
const skyVertex = `attribute vec3 aPos;void main(){gl_Position=vec4(aPos.xy,.9999,1.);}`;
const skyColor = dither + `uniform vec2 uSize;uniform float uShift;
vec3 band(float i){
  return i<.5?vec3(1.,.82,.58):i<1.5?vec3(1.,.63,.47):i<2.5?vec3(.9,.42,.5):i<3.5?vec3(.62,.29,.52):i<4.5?vec3(.35,.19,.42):i<5.5?vec3(.165,.125,.285):vec3(.063,.071,.145);
}
void main(){
  vec2 n=gl_FragCoord.xy/uSize*2.-1.;
  float t=clamp((n.y-uShift)/(1.-uShift),0.,1.);
  vec2 s=vec2((n.x-.1)*uSize.x/uSize.y,n.y-uShift-.2);
  float d=length(s),dot4=bayer(gl_FragCoord.xy);
  float i=pow(t,.62)*7.3-exp(-d*3.2)*1.5;
  vec3 c=band(clamp(floor(i+dot4),0.,6.));
  if(d<.27)c=mix(vec3(1.,.95,.8),vec3(1.,.8,.55),step(dot4,(.12-s.y)*2.2));
  gl_FragColor=vec4(c,1.);
}`;
const terrainVertex = `attribute vec3 aPos,aNor;
uniform vec3 uCam,uMove,uTurn;uniform vec2 uLens;uniform float uShift;
varying vec3 vNor;varying float vFar,vHigh;
void main(){
  vec3 c=cos(uTurn),s=sin(uTurn);
  mat3 m=mat3(c.y,0.,-s.y,0.,1.,0.,s.y,0.,c.y)*mat3(1.,0.,0.,0.,c.x,s.x,0.,-s.x,c.x)*mat3(c.z,s.z,0.,-s.z,c.z,0.,0.,0.,1.);
  vec3 p=m*aPos+uMove-uCam;
  vNor=m*aNor;vFar=-p.z;vHigh=aPos.y;
  gl_Position=vec4(p.x*uLens.x,p.y*uLens.y-p.z*uShift,-1.01117*p.z-1.00559,-p.z);
}`;
const terrainColor = dither + `uniform vec2 uSize;uniform float uJet;uniform vec3 uTint;
varying vec3 vNor;varying float vFar,vHigh;
vec3 rock(float i){
  return i<.5?vec3(.1,.085,.23):i<1.5?vec3(.2,.14,.35):i<2.5?vec3(.42,.21,.46):i<3.5?vec3(.76,.34,.5):i<4.5?vec3(1.,.6,.46):vec3(1.,.86,.68);
}
void main(){
  float dot4=bayer(gl_FragCoord.xy);
  vec3 n=normalize(vNor);
  if(uJet>.5){
    float l=clamp(abs(dot(n,normalize(vec3(-.85,.5,.25))))*1.7-.35,0.,1.);
    gl_FragColor=vec4(uTint*mix(vec3(.6,.45,.72),vec3(1.),floor(l*3.+dot4)/3.),1.);
    return;
  }
  float light=max(0.,dot(n,normalize(vec3(.35,.62,-.7))));
  float i=light*3.1+clamp(vHigh/8.,0.,1.)*1.9-.35;
  vec3 c=rock(clamp(floor(i+dot4),0.,5.));
  float fog=clamp((vFar-16.)/44.,0.,1.);
  c=mix(c,vec3(.96,.55,.5),floor(fog*fog*6.+dot4)/6.*.92);
  float down=gl_FragCoord.y/uSize.y;
  if(1.-down/.24>dot4)c=vec3(.063,.071,.145);
  gl_FragColor=vec4(c,1.);
}`;

const step=1.6, rows=40, cols=70;
const clip=(v,min,max)=>Math.min(max,Math.max(min,v));
const smooth=t=>t*t*(3-2*t);
const mix=(a,b,t)=>a+(b-a)*t;
function hash(x,y,seed){
  const n=Math.sin(x*127.1+y*311.7+seed*74.7)*43758.5453;
  return n-Math.floor(n);
}

// Wrap the noise field so two adjacent tiles form a continuous valley.
function noise(x,z,period){
  const i=Math.floor(x/period),j=Math.floor(z/period);
  const a=smooth(x/period-i), b=smooth(z/period-j);
  function stripe(row){
    const y=row%(rows/period);
    return mix(hash(i,y,period),hash(i+1,y,period),a);
  }
  return mix(stripe(j),stripe(j+1),b);
}
function landscape(){
  const grid=Array.from({length:rows+1},(_,z)=>Array.from({length:cols+1},(_,x)=>{
    const y=z%rows;
    const dx=(x-cols/2+(hash(x,y,1)-.5)*.6)*step;
    const dz=-(z+(hash(x,y,2)-.5)*.6)*step;
    const wall=smooth(clip((Math.abs(dx)-2.5)/12,0,1));
    const ridge=p=>1-Math.abs(2*noise(x,y,p)-1);
    return [dx,wall*(ridge(8)**2*6.4+ridge(4)*2.3)+noise(x,y,2)*.8,dz];
  }));
  const faces=[];
  for(let z=0;z<rows;z++){
    for(let x=0;x<cols;x++){
      const a=grid[z][x],b=grid[z][x+1],c=grid[z+1][x],d=grid[z+1][x+1];
      if((x+z)%2)faces.push([a,b,c],[b,d,c]);
      else faces.push([a,b,d],[a,d,c]);
    }
  }
  return faces;
}
function mesh(gl,faces){
  const data=[];
  for(const [a,b,c] of faces){
    const [x,y,z]=b.map((v,i)=>v-a[i]),[u,v,w]=c.map((n,i)=>n-a[i]);
    const normal=[y*w-z*v,z*u-x*w,x*v-y*u];
    for(const point of [a,b,c])data.push(...point,...normal);
  }
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
  return ()=>{
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);
    gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);
    gl.drawArrays(gl.TRIANGLES,0,data.length/6);
  };
}
function program(gl,vertex,fragment){
  const id=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    gl.attachShader(id,shader);
    gl.deleteShader(shader);
  }
  gl.bindAttribLocation(id,0,'aPos');
  gl.bindAttribLocation(id,1,'aNor');
  gl.linkProgram(id);
  if(!gl.getProgramParameter(id,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(id));
  const uniform={};
  for(let i=0;i<gl.getProgramParameter(id,gl.ACTIVE_UNIFORMS);i++){
    const {name}=gl.getActiveUniform(id,i);
    uniform[name]=gl.getUniformLocation(id,name);
  }
  return {id,...uniform};
}
function renderer(gl){
  const sky=program(gl,skyVertex,skyColor);
  const scene=program(gl,terrainVertex,terrainColor);
  const backdrop=mesh(gl,[[[-1,-1,0],[3,-1,0],[-1,3,0]]]);
  const terrain=mesh(gl,landscape());
  const tip=[0,0,-1.6],left=[-.17,.08,1],right=[.17,.08,1],fold=[0,-.5,1];
  const wings=mesh(gl,[[tip,[-1.25,.24,1],left],[tip,right,[1.25,.24,1]]]);
  const keel=mesh(gl,[[tip,left,fold],[tip,fold,right]]);
  gl.enableVertexAttribArray(0);
  gl.enableVertexAttribArray(1);
  return ({x,y,bank,roll,clock,distance})=>{
    const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
    gl.viewport(0,0,w,h);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(sky.id);
    gl.uniform2f(sky.uSize,w,h);
    gl.uniform1f(sky.uShift,-.26);
    backdrop();
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(scene.id);
    gl.uniform2f(scene.uSize,w,h);
    gl.uniform2f(scene.uLens,1.5*h/w,1.5);
    gl.uniform1f(scene.uShift,-.26);
    gl.uniform3f(scene.uCam,x*.3,4.3,0);
    gl.uniform1f(scene.uJet,0);
    gl.uniform3f(scene.uTurn,0,0,0);
    for(const offset of [0,-rows*step]){
      gl.uniform3f(scene.uMove,0,0,distance+offset);
      terrain();
    }
    gl.uniform1f(scene.uJet,1);
    gl.uniform3f(scene.uMove,x,y,-7);
    gl.uniform3f(scene.uTurn,.5+Math.sin(clock*1.3)*.05,-.18-bank*.09,-.12-bank*.2+roll);
    gl.uniform3f(scene.uTint,1,.965,.88);
    wings();
    gl.uniform3f(scene.uTint,1,.56,.36);
    keel();
  };
}

export function mountValley(canvas){
  const footer=canvas.closest('footer');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const gl=canvas.getContext('webgl',{antialias:false,powerPreference:'low-power'});
  if(!gl){canvas.hidden=true;return}
  let draw=renderer(gl);
  const pose={x:1.2,y:4.2,bank:0,roll:0,clock:0,distance:9};
  let frame=0, last=0, visible=false, pointer=null, span=4, spin=0;

  function tick(now){
    frame=0;
    if(!visible || document.hidden || !draw || reduce.matches)return;
    const dt=Math.min(.05,(now-last)/1000);
    if(dt>=1/32){
      last=now;
      pose.clock+=dt;
      const x=span*(pointer?pointer.x:Math.sin(pose.clock*.42)*.62+.09);
      const y=pointer?4.3+pointer.y*1.3:4.35+Math.sin(pose.clock*.7)*.35;
      const old=pose.x;
      pose.x=mix(old,x,1-Math.exp(-dt*2.4));
      pose.y=mix(pose.y,y,1-Math.exp(-dt*2.4));
      pose.bank=mix(pose.bank,(pose.x-old)/dt,1-Math.exp(-dt*7));
      if(spin>0){spin+=dt/1.1;if(spin>=1)spin=0}
      pose.roll=(1-(1-spin)**3)*Math.PI*2;
      pose.distance=(pose.distance+dt*(spin?9:3.4))%(rows*step);
      draw(pose);
    }
    frame=requestAnimationFrame(tick);
  }
  function sync(){
    if(frame)cancelAnimationFrame(frame);
    frame=0;
    if(!draw || !visible || document.hidden)return;
    if(reduce.matches){pose.roll=pose.bank=spin=0}
    draw(pose);
    last=performance.now();
    if(!reduce.matches)frame=requestAnimationFrame(tick);
  }
  function resize(){
    const pixel=Math.max(innerWidth>740?3:2,canvas.clientWidth/760);
    canvas.width=Math.max(2,Math.round(canvas.clientWidth/pixel));
    canvas.height=Math.max(2,Math.round(canvas.clientHeight/pixel));
    span=Math.min(4.6,canvas.width/canvas.height*2.8);
    pose.x=clip(pose.x,-span,span);
    sync();
  }
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(canvas);
  document.addEventListener('visibilitychange',sync);
  reduce.addEventListener('change',sync);
  footer.addEventListener('pointermove',event=>{
    if(event.pointerType!=='mouse'||reduce.matches||!visible)return;
    const rect=canvas.getBoundingClientRect();
    pointer={x:clip(2*(event.clientX-rect.left)/rect.width-1,-1,1),
             y:clip(1-2*(event.clientY-rect.top)/rect.height,-1,1)};
  },{passive:true});
  footer.addEventListener('pointerleave',()=>{pointer=null});
  for(const name of ['pointerover','focusin']){
    footer.addEventListener(name,event=>{
      if(!spin && !reduce.matches && event.target.closest('.btn'))spin=.001;
    });
  }
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    draw=null;
    canvas.style.opacity='0';
    sync();
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    draw=renderer(gl);
    canvas.style.opacity='';
    resize();
  });
  resize();
}
