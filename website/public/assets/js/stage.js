// Original scene in the coordinate system of the Expertmotion emblem.
// The custom materials calculate studio reflections directly in display space.
import * as T from '../vendor/three-0.180.0/three.module.min.js';

function rounded(cx, cy, side, height, r, angle = 0) {
  const shape = new T.Shape();
  const co = Math.cos(angle), si = Math.sin(angle);
  const pt = (x, y) => [cx + x * co - y * si, cy + x * si + y * co];
  const a = side / 2, b = height / 2, k = .55228475 * r;
  shape.moveTo(...pt(a-r,b));
  shape.lineTo(...pt(-a+r,b));
  shape.bezierCurveTo(...pt(-a+r-k,b),...pt(-a,b-r+k),...pt(-a,b-r));
  shape.lineTo(...pt(-a,-b+r));
  shape.bezierCurveTo(...pt(-a,-b+r-k),...pt(-a+r-k,-b),...pt(-a+r,-b));
  shape.lineTo(...pt(a-r,-b));
  shape.bezierCurveTo(...pt(a-r+k,-b),...pt(a,-b+r-k),...pt(a,-b+r));
  shape.lineTo(...pt(a,b-r));
  shape.bezierCurveTo(...pt(a,b-r+k),...pt(a-r+k,b),...pt(a-r,b));
  return shape;
}

const vertex = `
  varying vec3 n, p, eye;
  varying vec2 st;
  void main(){
    n = normalMatrix * normal;
    p = position;
    st = uv;
    vec4 v = modelViewMatrix * vec4(position,1.);
    eye = -v.xyz;
    gl_Position = projectionMatrix * v;
  }
`;
const surface = `
  varying vec3 n,p,eye;
  uniform mat3 normalMatrix;
  uniform float part,t;
  float soft(float x,float r){ return exp(-x*x/r); }
  void main(){
    vec3 N=normalize(n), V=normalize(eye);
    vec3 R=reflect(-V,N);
    float rim=pow(max(0.,1.-abs(dot(N,V))),2.);
    float h=R.y+.32*R.x+.0015*p.x;
    float streak=soft(h-.52,.005)+.75*soft(h+.68,.008);
    float white=soft(R.x-.42,.018)*soft(h-.32,.38)+.58*soft(R.x+.65,.026);
    float key=clamp(.72+.35*N.y-.13*N.x+.0029*p.y-.0014*p.x,0.,1.);
    float sheen=soft(.011*p.x-.007*p.y-2.8*sin(t+1.15),.052);
    float facing=smoothstep(.90,.997,abs(dot(N,normalize(normalMatrix[2]))));
    vec3 col;
    if (part==0. || part==3.) {
      vec3 mid=mix(vec3(.20,.50,.004),vec3(.81,1.,.18),key);
      mid=mix(mid,vec3(.83,1.,.32),.48*smoothstep(0.,85.,p.y));
      float u=abs(p.x+.045*(p.y+74.));
      float fold=smoothstep(0.,.9, -p.y-50.-.67*u-.03*u*u);
      mid*=mix(vec3(1.),vec3(.68,.83,.21),fold);
      mid+=vec3(.13,.13,.035)*soft(u-11.,74.)*fold;
      float shine=.145*sheen+.08*white+.07*streak;
      col=mix(mid,vec3(1.),shine);
      if (part==3.) col=vec3(.81,1.,.29)+.15*sheen;
      vec3 edge=vec3(.065,.12,.018)+vec3(.42,.67,.055)*key;
      edge+=vec3(.68,.9,.25)*(.2+streak*.7+rim*.6);
      edge+=vec3(1.,1.,.8)*(white*.65+soft(h-.05,.002)*.7+streak*.4);
      col=mix(edge,col,facing);
    } else if (part==2.) {
      col=vec3(.69,1.,.105)*(.84+streak*.5+white*.25);
    } else {
      float ref=.012+.054*key+streak*.29+white*.095+.13*rim;
      col=vec3(.90,.98,.88)*ref;
      col+=vec3(.39,.6,.03)*soft(h+.21,.008)*(.1+.6*rim);
      col+=vec3(.38,.47,.32)*pow(max(0.,N.y),4.);
      col+=vec3(.07,.12,.001)*soft(R.x-.84,.1);
      if(part==4.) {
        float d=max(0.,(abs(p.x)+abs(p.y)-28.)/27.);
        col=vec3(.014,.022,.012)+vec3(.12,.17,.025)*pow(d,3.);
        col+=vec3(.11,.14,.019)*soft(abs(p.x)-14.,54.)*soft(p.y,290.);
      }
    }
    gl_FragColor=vec4(col,1.);
  }
`;
function emblem(clock) {
  const group = new T.Group();
  const frame = rounded(0,0,146,146,22.7,Math.PI/4);
  frame.holes.push(rounded(0,0,78.5,78.5,9,Math.PI/4));
  for(const [x,y] of [[-60.28,-19.22],[-43.23,-35.71],[-26.08,-52.5]]) {
    frame.holes.push(rounded(x,y,14.5,14.5,2,Math.PI/4));
  }
  const eyes = [-13.9,13.9].map(x => rounded(x,.88,8.7,30.3,4.34));
  function layer(shape,part,z,depth,bevel,scale=1) {
    const geo=new T.ExtrudeGeometry(shape,{depth,curveSegments:10,bevelSegments:5,bevelThickness:bevel,bevelSize:bevel});
    const mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:surface,uniforms:{part:{value:part},t:clock}});
    const mesh=new T.Mesh(geo,mat);
    mesh.position.z=mesh.userData.restZ=z;
    mesh.scale.set(scale,scale,1);
    group.add(mesh);
  }
  layer(frame,2,-29,10,1.6,.985);
  layer(frame,2,-16.8,1.45,.48,.994);
  layer(frame,1,-12.8,10,2);
  layer(frame,0,.15,5,1.7);
  layer(rounded(0,0,88,88,11,Math.PI/4),4,-10,2,.65);
  layer(eyes,3,-4,11,1.16);
  // The reverse carries a separate play symbol, recessed inside the frame.
  const play=new T.Shape();
  play.moveTo(-18,-16);
  play.quadraticCurveTo(-22,-18,-22,-13);
  play.lineTo(-22,13);
  play.quadraticCurveTo(-22,18,-18,16);
  play.lineTo(13,2);
  play.quadraticCurveTo(17,0,13,-2);
  play.closePath();
  layer(play,3,-18,4,1);
  group.children[6].position.x=4;
  group.children[6].rotation.y=Math.PI;
  group.scale.setScalar(2.59);
  return group;
}

// A continuous 35 mm ribbon. Arc-length UVs keep every frame the same
// width as the film travels through the bend. The sprockets cut real holes.
function ribbon(map, clock) {
  const points=[
    [-795,-50,-100],[-565,-90,-65],[-385,-181,25],[-242,-203,97],
    [-122,-252,169],[80,-310,211],[260,-267,220],[350,-138,96],
    [323,-16,-125],[185,63,-260],[-128,67,-247],[-299,156,-145],
    [-282,265,-70],[-100,325,-65],[141,219,-55],[335,159,20],
    [472,179,95],[650,303,136],[894,291,49]
  ].map(p=>new T.Vector3(...p));
  const path=new T.CatmullRomCurve3(points);
  const v=[],uv=[],idx=[],len=path.getLength(),count=420;
  for(let i=0; i<=count; i++){
    const u=i/count, point=path.getPointAt(u), tangent=path.getTangentAt(u);
    const normal=new T.Vector3(-tangent.y,tangent.x,0).normalize();
    normal.applyAxisAngle(tangent,.42*Math.sin(u*18-1.7)+.22);
    for (const offset of [-1,1]){
      const pin=point.clone().addScaledVector(normal,offset*68);
      v.push(...pin.toArray()); uv.push(u*len/173,(offset+1)/2);
    }
    const j=i*2;
    if(i<count)idx.push(j,j+2,j+1,j+1,j+2,j+3);
  }
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(v,3));
  geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geom.setIndex(idx);
  geom.computeVertexNormals();
  return new T.Mesh(geom,new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{atlas:{value:map},t:clock},
    vertexShader:vertex,fragmentShader:`
    uniform sampler2D atlas;
    uniform float t;
    varying vec2 st;
    varying vec3 n,eye,p;
    void main(){
      float x=st.x-t*0.95492966;
      float y=st.y;
      float a=abs(y-.5);
      float v=fract(x);
      float side=abs(fract(x*8.)-.5);
      if(a>.404 && a<.464 && side<.255 && length(max(vec2(side,abs(a-.434)*8.)-.17,0.))<.085) discard;
      vec3 R=reflect(-normalize(eye),normalize(n));
      float light=pow(max(0.,1.-abs(dot(normalize(n),normalize(eye)))),2.);
      float spec=exp(-pow(abs(R.x+.48*R.y-.22)*6.,2.));
      float depth=smoothstep(-290.,125.,p.z);
      float border=smoothstep(.48,.498,a);
      vec3 col=vec3(.044,.049,.047)+.085*spec;
      if (a<.367 && v>.023 && v<.977) {
        float cell=mod(floor(x),6.);
        vec2 q=vec2(mod(cell,2.),2.-floor(cell/2.));
        vec2 pos=(q+vec2(.016+.968*v,.5+(y-.5)*1.28))/vec2(2.,3.);
        vec3 img=texture2D(atlas,pos).rgb;
        col=img*(.85+.19*depth);
      }
      col+=vec3(.36,.40,.31)*(.56*light+.23*spec);
      col+=vec3(.73,.84,.54)*border*(.5+.5*spec);
      col+=vec3(.6,.74,.3)*.24*step(.375,a)*step(a,.382);
      col*=.18+.82*depth;
      gl_FragColor=vec4(col,1.);
    }`
  }));
}


export async function createStage(canvas, context) {
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(36,1.25,10,3000);
  camera.position.z=1410;
  const t={value:0};
  const logo=emblem(t);
  const separation=[-24,-14,-5,6,0,19,-6];
  const ease=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
  const map=await new T.TextureLoader().loadAsync('/assets/img/reel.webp');
  map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  const strip=ribbon(map,t);
  scene.add(strip,logo);
  // Deterministic motes in three planes. No animation or polling while idle.
  const positions=[];
  for(let i=1;i<420;i++){
    positions.push(Math.sin(i*45.09)*610,Math.cos(i*199.3)*399,Math.sin(i*3.92)*260-165);
  }
  const clouds=new T.BufferGeometry();
  clouds.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  const dust=new T.Points(clouds,new T.PointsMaterial({color:0xc6ff4a,size:7,transparent:true,opacity:.39}));
  scene.add(dust);
  return {
    resize(w) {
      renderer.setSize(w,Math.round(w*.8),false);
    },
    draw(phase,x=0,y=0,scroll=0) {
      const tick=t.value=phase*2*Math.PI;
      // The entire choreography follows the scrubber, including reverse seeks.
      const layers=ease(.16,.26,phase)-ease(.30,.39,phase);
      const turn=ease(.535,.715,phase);
      logo.children.forEach((mesh,i)=>{
        mesh.position.z=mesh.userData.restZ+separation[i]*layers;
      });
      const eyes=logo.children[5];
      eyes.scale.y=1-.91*Math.exp(-Math.pow((phase-.842)*205,2));
      logo.rotation.set(.24+Math.sin(tick*2)*.067+y*.19+scroll*.45,
        -.485+.19*Math.sin(tick)+x*.28+scroll*1.15-.46*layers+turn*2*Math.PI,
        -.152+.085*Math.cos(tick+.9)-scroll*.37);
      logo.position.set(-12+x*9,17+Math.sin(tick*2)*12+y*6+scroll*112,40+scroll*85-80*layers-85*Math.sin(turn*Math.PI));
      strip.rotation.set(.09*Math.sin(tick),.06*Math.cos(tick),.055*Math.sin(tick+.2)-.32*scroll);
      strip.position.set(-x*16,-y*10+scroll*58,-50);
      dust.rotation.z=.16*Math.sin(tick)+scroll*.38;
      dust.material.opacity=.39+.32*layers+.23*Math.sin(turn*Math.PI);
      dust.position.set(x*20,y*20,0);
      renderer.render(scene,camera);
    }
  };
}
