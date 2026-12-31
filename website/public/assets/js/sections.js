// One scene per route. All keyframes, including the reversible page turns,
// use the player's 12-second clock. No clocks or timers inside the objects.
import * as T from '../vendor/three-0.180.0/three.module.min.js';

const {sin,cos,PI}=Math, tau=2*PI;
const lime='#c8ff3d', ink='#0b0f0c', paper='#f8f6eb';
const ease=(x,a,b)=>T.MathUtils.smoothstep(x,a,b);
const flash=(x,center,width)=>Math.exp(-(((x-center)/width)**2));
const mesh=(parent,geometry,material,x=0,y=0,z=0)=>{
  const o=new T.Mesh(geometry,material);
  o.position.set(x,y,z);
  parent.add(o);
  return o;
};
function group(parent,x=0,y=0,z=0) {
  const o=new T.Group();
  o.position.set(x,y,z);
  parent.add(o);
  return o;
}
function shape(w,h,r){
  const a=w/2,b=h/2;
  const s=new T.Shape();
  s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);
  s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);
  s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r);
  s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b);
  return s;
}
function flat(color){return new T.MeshBasicMaterial({color})}
function metal(color){
  return new T.MeshPhongMaterial({color,specular:0xc9d5bf,shininess:48});
}
function slab(parent,w,h,r,d,mat,x=0,y=0,z=0,bevel=2){
  const geo=new T.ExtrudeGeometry(shape(w,h,r),{
    depth:d,curveSegments:5,bevelSegments:3,bevelSize:bevel,bevelThickness:bevel
  });
  geo.translate(0,0,-d/2);
  return mesh(parent,geo,mat,x,y,z);
}
function paint(w,h,draw){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  const g=c.getContext('2d');
  draw(g,w,h);
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}
function rect(g,col,x,y,w,h,r=0){
  g.fillStyle=col;
  g.beginPath();g.roundRect(x,y,w,h,r);g.fill();
}
function label(g,text,x,y,size,color,weight=650,family='Inter'){
  g.font=weight+' '+size+'px '+family+', sans-serif';
  g.fillStyle=color;g.fillText(text,x,y);
}
function photo(g,atlas,index,x,y,w,h,r=0){
  const a=atlas.width/2,b=atlas.height/3;
  const dw=Math.min(a,b*w/h),dh=Math.min(b,a*h/w);
  g.save();g.beginPath();g.roundRect(x,y,w,h,r);g.clip();
  g.drawImage(atlas,(index%2)*a+(a-dw)/2,Math.floor(index/2)*b+(b-dh)/2,dw,dh,x,y,w,h);
  g.restore();
}
function skin(parent,w,h,r,map,z,x=0,y=0){
  const geo=new T.ShapeGeometry(shape(w,h,r),8);
  const {position,uv}=geo.attributes;
  for(let i=0;i<uv.count;i++)uv.setXY(i,position.getX(i)/w+.5,position.getY(i)/h+.5);
  return mesh(parent,geo,new T.MeshBasicMaterial({map}),x,y,z);
}
function gradient(g,x,y,colors){
  const a=g.createLinearGradient(0,0,x,y);
  colors.forEach((col,i)=>a.addColorStop(i/(colors.length-1),col));return a;
}
function shine(parent,w,h,r,z){
  const map=paint(256,4,g=>rect(g,gradient(g,256,0,['#fff0','#fff0','#fff2','#fff','#fff2','#fff0','#fff0']),0,0,256,4));
  const film=skin(parent,w,h,r,map,z);
  film.material.transparent=true;
  film.material.depthWrite=false;
  film.material.blending=T.AdditiveBlending;
  film.material.opacity=.24;
  map.repeat.x=1.8;map.rotation=.25;
  return t=>{map.offset.x=-.35+1.54*sin(t)};
}
function bolt(parent,x,y,z){
  const pin=mesh(parent,new T.CylinderGeometry(7,8,5,24),metal('#bac0ab'),x,y,z);
  pin.rotation.x=PI/2;
  mesh(parent,new T.BoxGeometry(10,1.7,1),flat(ink),x,y,z+2.6).rotation.z=.75;
}
// Exploded timeline. Each layer is a real panel with its own depth, easing,
// track marks and moving playhead. Frames come from the home page film.
function layers(root,atlas){
  const stack=group(root);
  const decks=[];
  for(let i=0;i<3;i++){
    const o=group(stack);
    const h=[118,134,265][i],w=[568,550,505][i];
    slab(o,w,h,13,13,metal('#24282a'));
    slab(o,w-3,h-3,12,2,flat(i===2?'#e3e9dc':lime),0,0,8,1);
    decks.push(o);
  }
  skin(decks[0],562,112,11,paint(1124,224,g=>{
    rect(g,gradient(g,880,300,['#20370e','#0b1009','#1a280d']),0,0,1124,224);
    for(let i=0;i<151;i++){
      const h=8+(70+54*cos(i*.275))*(.6+.4*sin(i*.99));
      rect(g,i%13===0?paper:lime,38+i*7,111-h*.5,4.3,h,2);
    }
    for(let i=0;i<61;i++)rect(g,'#adc889',36+17.5*i,10,2,i%5===0?11:5);
  }),11);
  const strip=paint(1088,256,(g,w,h)=>{
    rect(g,'#101212',0,0,w,h);
    for(let i=0;i<5;i++)photo(g,atlas,[0,1,2,4,5][i],9+215*i,27,210,202,5);
    for(let i=0;i<31;i++)for(const y of [7,237])rect(g,'#90948a',10+i*35,y,17,11,2);
  });
  skin(decks[1],544,128,11,strip,11);
  const head=group(decks[1],0,-56,16);
  slab(head,3,252,1,2,flat(lime),0,-1,0,.2);
  slab(head,18,18,3,3,flat(lime),0,126,0,.6).rotation.z=PI/4;
  const slides=[2,0,4].map(i=>{
    const tex=paint(1000,520,(g,w,h)=>{
      photo(g,atlas,i,0,0,w,h);
      for(const x of [32,w-32])for(const y of [32,h-32]){
        rect(g,lime,x,y,x===32?58:-58,5);rect(g,lime,x,y,5,y===32?51:-51);
      }
      rect(g,'#0a1009ba',422,403,156,54,8);
      label(g,'16 : 9',455,441,32,paper,500,'monospace');
    });
    return skin(decks[2],500,260,11,tex,11);
  });
  const gloss=shine(decks[2],500,260,11,12);
  return (t,u)=>{
    const phase=(u*3)%1,cut=Math.floor(u*3)%3;
    const open=1-ease(phase,.40,.75)+ease(phase,.82,1);
    stack.rotation.set(.22+.14*cos(t*3),-.42+.23*sin(t),-.105+.11*sin(2*t));
    stack.position.set(3,-6+10*sin(2*t),0);
    decks[0].position.set(-32*open,-173-32*open,65*open);
    decks[1].position.set(18*open,-66-6*open,4);
    decks[2].position.set(25*open,118+26*open,-68*open);
    slides.forEach((m,i)=>m.visible=i===cut);
    head.position.x=-247+494*ease(phase,.02,.98);
    decks[2].rotation.y=-.11*open;
    gloss(3*t+.45);
  };
}

// The license floats between two etched metal faces. The reverse has its
// own correctly oriented artwork, so the lettering never appears mirrored.
function license(root,wordmark){
  const card=group(root);
  slab(card,584,358,26,14,metal('#adb2a4'));
  slab(card,586,360,27,6,flat('#536620'),0,0,2);
  const face=paint(1170,718,(g,w,h)=>{
    rect(g,gradient(g,w,h,['#eaff96','#d4ff4c','#aeec2a','#d2ff54']),0,0,w,h);
    g.lineWidth=1.6;
    for(let i=0;i<92;i++){
      g.strokeStyle='rgba(32,71,1,.32)';g.beginPath();
      g.ellipse(1030,420,145+4.2*i,270+i*2.5,-.48+i*.009,0,tau);g.stroke();
    }
    // Use the official paths as a one-color print mask.
    const stamp=paint(986,149,ctx=>{
      ctx.drawImage(wordmark,0,0,986,149);
      ctx.globalCompositeOperation='source-in';rect(ctx,ink,0,0,986,149);
    });
    g.drawImage(stamp.image,58,55,493,74.52);stamp.dispose();
    rect(g,ink,63,256,152,115,19);
    rect(g,gradient(g,340,450,['#373936','#858e85','#f4f7eb','#555b51']),68,261,142,105,15);
    for(const x of [102,174])rect(g,ink,x,258,4,110);
    for(const y of [294,332])rect(g,ink,65,y,146,4);
    rect(g,ink,116,283,47,63,9);rect(g,'#d5dccc',120,287,39,55,6);
    label(g,'LISENSI',62,561,82,ink,750);
    label(g,'01   /   WINDOWS',67,646,33,ink,500,'monospace');
    for(let i=0;i<34;i++)rect(g,ink,863+7*i,580,i%3===1?5:2,66);
  });
  skin(card,585,359,27,face,9.8);
  const reverse=paint(1170,718,(g,w,h)=>{
    rect(g,gradient(g,w,h,['#454940','#0e110e','#232721']),0,0,w,h);
    for(let i=-h;i<w;i+=35){
      g.strokeStyle='#c8ff3d26';g.beginPath();g.moveTo(i,0);g.lineTo(i+h,h);g.stroke();
    }
    g.drawImage(wordmark,0,0,146,146,394,168,382,382);
  });
  skin(card,585,359,27,reverse,-9.8).rotation.y=PI;
  const gloss=shine(card,585,359,27,10.2);
  const ring=group(root);
  ring.rotation.set(1.22,-.12,.1,'ZXY');
  mesh(ring,new T.TorusGeometry(360,1.15,5,128),flat('#a7cf4c'));
  const dot=mesh(ring,new T.SphereGeometry(6,16,10),flat('#edffbc'));
  return (t,u)=>{
    const spin=ease(u,.31,.455)+ease(u,.52,.68);
    card.rotation.set(.25+.13*sin(2*t),-.53+.35*sin(t)+PI*spin,.165+.13*cos(t));
    card.position.y=14+19*sin(2*t);
    ring.rotation.z=.21+.18*sin(t);
    ring.rotation.x=1.27+.14*cos(2*t);
    ring.position.y=-59+21*cos(2*t);
    dot.position.set(360*cos(2*t),360*sin(2*t),0);
    gloss(t*2-.1);
  };
}

// The magazine turns around the sewn edge. Each strip bends by a slightly
// different amount. Integrating the tangent keeps each page the same length.
function journal(root,atlas){
  const book=group(root);
  const cover=metal('#33392b');
  for(const side of [-1,1]){
    const half=group(book);
    half.rotation.y=-side*.115;
    slab(half,306,408,11,14,cover,153*side,0,-15);
    slab(half,306,408,10,4,flat(lime),153*side,0,-5);
    slab(half,289,393,6,18,metal('#deded2'),147*side,0,9);
    for(let i=0;i<3;i++)slab(half,291,394,4,1,flat(i===1?'#949585':paper),147*side,0,4+i*5,.5);
  }
  const topics=['Cerita','Suara','Potret','Cahaya','Gerak','Warna'];
  const sheets=topics.map((title,i)=>paint(576,784,(g,w,h)=>{
    rect(g,i%2?paper:'#151714',0,0,w,h);
    const color=i%2?ink:paper;
    label(g,'EXPERTMOTION',42,59,20,color,600,'monospace');
    label(g,'0'+(i+1),495,59,20,color,600,'monospace');
    rect(g,color,42,82,492,2);
    if(i%2){
      label(g,title,36,207,108,ink,750);
      rect(g,lime,41,232,320,16);
      for(let row=0;row<4;row++)rect(g,ink,42,285+row*19,row===3?265:481,6);
      photo(g,atlas,i,42,389,492,346);
    }else{
      photo(g,atlas,i,0,107,576,448);
      label(g,title,36,669,98,lime,700);
      for(let row=0;row<3;row++)rect(g,paper,42,694+row*17,row===2?204:464,5);
    }
    const spine=i%2?0:w;
    const shade=g.createLinearGradient(spine,0,i%2?100:w-100,0);
    shade.addColorStop(0,'#06070999');shade.addColorStop(1,'#06070900');
    rect(g,shade,0,0,w,h);
  }));
  const cols=36;
  function leaf(back){
    const geo=new T.PlaneGeometry(288,392,cols,1);
    const {position,uv}=geo.attributes;
    if(back)for(let i=0;i<uv.count;i++)uv.setX(i,1-uv.getX(i));
    const obj=mesh(book,geo,new T.MeshBasicMaterial({map:sheets[0],side:back?T.BackSide:T.FrontSide}));
    obj.frustumCulled=false;
    return (amount,texture,height)=>{
      obj.material.map=texture;
      let x=0,z=26+height;
      for(let i=0;i<=cols;i++){
        const q=i/cols;
        const a=.11+(PI-.22)*amount+(.48*cos(PI*amount)+.39*sin(PI*amount))*cos(PI*q);
        if(i){x+=8*cos(a);z+=8*sin(a)}
        position.setXYZ(i,x,196,z);
        position.setXYZ(i+cols+1,x,-196,z);
      }
      position.needsUpdate=true;
    };
  }
  const left=leaf(true),right=leaf(false),front=leaf(false),back=leaf(true);
  return (t,u)=>{
    const v=u*3,i=Math.floor(v)*2,p=ease(v%1,.37,.97);
    book.rotation.set(-.47+.14*sin(t),.18*sin(2*t-.3),.14+.07*sin(t));
    book.position.set(-7,17*sin(2*t)-15,-32-90*sin(p*PI));
    left(1,sheets[i%6],0);right(0,sheets[(i+3)%6],0);
    front(p,sheets[(i+1)%6],1.3);back(p,sheets[(i+2)%6],1.3);
  };
}

function slate(root,wordmark){
  const board=group(root),hinge=group(board,-240,128,0);
  const shell=metal('#292c2b');
  slab(board,558,323,19,33,shell,0,-72,0,4);
  const panel=paint(1116,646,(g,w,h)=>{
    rect(g,gradient(g,w,h,['#4a5049','#181a19','#080a08']),0,0,w,h);
    g.drawImage(wordmark,61,97,436,65.9);
    label(g,'01 / 01',801,146,45,paper,500,'monospace');
    for(const y of [193,458])rect(g,'#a2a898',54,y,1008,3);
    for(let i=0;i<=56;i++)rect(g,paper,54+18*i,502,3,i%4?14:33);
    rect(g,'#64675f',54,571,1008,5);
    for(let i=0;i<3;i++)rect(g,paper,760+i*99,296,75,27,12);
    label(g,'TAKE',58,275,36,'#c1c7b8',500,'monospace');
    label(g,'01',53,410,144,paper,700);
  });
  skin(board,558,323,18,panel,21.3,0,-72);
  const arrow=new T.Shape();
  arrow.moveTo(-29,-48);arrow.lineTo(50,-4);arrow.quadraticCurveTo(57,0,50,5);
  arrow.lineTo(-29,50);arrow.quadraticCurveTo(-39,56,-39,43);
  arrow.lineTo(-39,-43);arrow.quadraticCurveTo(-39,-54,-29,-48);
  const play=mesh(board,new T.ExtrudeGeometry(arrow,{depth:10,bevelSegments:4,bevelSize:5,bevelThickness:4}),metal(lime),0,-73,23);
  const progress=mesh(board,new T.BoxGeometry(1,5,2),flat(lime),0,-197,23);
  const cursor=mesh(board,new T.SphereGeometry(9,18,10),flat(lime),0,-197,25);
  for(const upper of [false,true]){
    const bar=group(upper?hinge:board,upper?240:0,upper?8:79,0);
    slab(bar,564,49,6,39,shell);
    const stripe=paint(1128,98,(g,w,h)=>{
      rect(g,'#151714',0,0,w,h);
      for(let i=-90;i<w;i+=188){
        const dx=upper?-66:66;
        g.beginPath();g.moveTo(i,0);g.lineTo(i+93,0);g.lineTo(i+93+dx,h);g.lineTo(i+dx,h);g.closePath();
        g.fillStyle=gradient(g,0,98,['#edffb0',lime,'#9ad421']);g.fill();
      }
    });
    skin(bar,564,49,6,stripe,22);
  }
  slab(board,79,114,12,8,metal('#42483d'),-240,96,29);
  bolt(board,-240,128,37);bolt(board,-260,64,37);bolt(board,-220,64,37);
  const sparks=group(board,269,105,2);
  for(let i=0;i<5;i++){
    const a=-.34+i*.41;
    mesh(sparks,new T.BoxGeometry(49,5,4),flat(lime),68*cos(a),68*sin(a),24).rotation.z=a;
  }
  return(t,u)=>{
    const q=u*3%1;
    const open=1-ease(q,.22,.35)+ease(q,.68,.97);
    const clap=flash(q,.35,.045);
    hinge.rotation.z=.49*open+.07*flash(q,.40,.022);
    sparks.scale.setScalar(.001+flash(q,.365,.043));
    play.position.z=25+18*(1-open);
    play.scale.setScalar(1+.21*clap);
    board.rotation.set(.2+.09*sin(3*t),.35*sin(t+.95),.095+.055*cos(2*t)-.044*clap);
    board.position.set(-3,-57-33*open+14*sin(t)-12*clap,-34);
    progress.scale.x=504*ease(q,.02,.97);
    progress.position.x=-252+progress.scale.x/2;
    cursor.position.x=-252+progress.scale.x;
  };
}

// Wide article vignettes share one camera and use only the active factory.
// Fixed camera bounds keep the controls and reading column stable.
function stories(root,atlas,topic){
  const dark=metal('#242923'),green=flat(lime),light=flat(paper);
  const rig=group(root);
  function frame(i,w=230,h=174){
    const f=group(rig);
    slab(f,w,h,12,11,dark,0,0,0,3);
    skin(f,w-5,h-5,9,paint(w*2,h*2,(g,width,height)=>photo(g,atlas,i,0,0,width,height)),9.6);
    return f;
  }
  if(topic==='frames'||topic==='repeat'){
    const repeat=topic==='repeat';
    const cards=Array.from({length:repeat?3:6},(_,i)=>frame(repeat?0:i,repeat?208:237,repeat?165:183));
    return t=>{
      cards.forEach((obj,i)=>{
        if(repeat){
          const v=1-ease(t,2.2,3.3)+ease(t,4.1,5.7);
          obj.position.set((i-1)*(45+187*v),14*sin(2*t+i),i===1?52:-48);
          obj.rotation.set(.13,-.29+.3*sin(t+i),(.075+.1*cos(t))*(i-1));
        }else{
          const angle=t+i*PI/3;
          obj.position.set(325*sin(angle),18*cos(2*angle),272*cos(angle)-235);
          obj.rotation.set(-.12,.65*sin(angle),-.08*cos(t+i));
        }
      });
      rig.rotation.z=.045*cos(t);
    };
  }
  if(topic==='cut'){
    const portrait=frame(2,181,245);
    portrait.position.z=24;
    const waves=new T.InstancedMesh(new T.BoxGeometry(5,1,8),green,58);
    const dummy=new T.Object3D();
    rig.add(waves);
    const cursor=mesh(rig,new T.BoxGeometry(2,243,2),light,0,0,77);
    return t=>{
      portrait.rotation.set(-.09,.32*sin(t),-.095*cos(t));
      for(let i=0;i<58;i++){
        const side=i<29?-1:1,n=i%29;
        dummy.position.set(side*(116+8*n),0,-22);
        dummy.scale.y=11+Math.abs(sin(n*.43+side*3*t)*cos(n*1.8+t))*(129+22*sin(t*2));
        dummy.updateMatrix();
        waves.setMatrixAt(i,dummy.matrix);
      }
      waves.instanceMatrix.needsUpdate=true;
      cursor.position.x=300*cos(t);
    };
  }
  if(topic==='bridge'){
    const a=group(rig,-218),b=group(rig,218);
    for(const node of [a,b]){
      slab(node,161,161,25,84,dark,0,0,0,8);
      slab(node,164,164,25,6,green);
      slab(node,155,155,19,4,flat(ink),0,0,51);
    }
    for(const [i,s] of [-1,1].entries()){
      for(const dir of [-1,1])slab(a,40,9,4,4,green,33*s,12*dir,56,1).rotation.z=-s*dir*.74;
      slab(b,15,48,7,5,green,(i-.5)*40,0,56,1);
    }
    slab(b,87,87,14,3,flat('#39482a'),0,0,54,.5).rotation.z=PI/4;
    const packets=[];
    for(let i=-1;i<=1;i++){
      mesh(rig,new T.CylinderGeometry(1,1,340,6),flat('#708657'),0,i*40).rotation.z=PI/2;
      packets.push(mesh(rig,new T.OctahedronGeometry(12),green,0,i*40));
    }
    return t=>{
      a.rotation.set(.2,.41+.23*sin(t),.08*cos(t));
      b.rotation.set(.2,-.41+.23*sin(t),-.08*cos(t));
      packets.forEach((o,i)=>{o.position.x=155*sin(2*t+i*.9);o.rotation.y=t*4+i});
    };
  }
  if(topic==='cycle'){
    const hand=group(rig,165);
    const ticket=group(rig,-156);
    slab(ticket,183,214,22,19,metal('#91aa48'));
    skin(ticket,180,211,20,paint(360,422,g=>{
      rect(g,lime,0,0,360,422);
      label(g,'1×',57,282,208,ink,750);
      for(let i=0;i<31;i++)rect(g,ink,41+i*9,342,i%3?3:6,34);
    }),13);
    for(let i=0;i<12;i++){
      const a=tau*i/12;
      const tick=slab(hand,15,30,6,4,i===0?light:green,102*sin(a),102*cos(a),0,1);
      tick.rotation.z=-a;
    }
    const pointer=group(hand);
    slab(pointer,9,80,4,4,light,0,34,0,1);
    mesh(hand,new T.SphereGeometry(13,16,12),green);
    return t=>{
      hand.rotation.set(.28*cos(2*t),-.39+.2*sin(t),0);pointer.rotation.z=-2*t;
      ticket.rotation.set(.2,.22+.4*sin(t),.13*cos(2*t));
      ticket.position.y=16*cos(t*2);
    };
  }
  const bubbles=[-1,0,1].map((s,i)=>{
    const bubble=group(rig,s*216,s===0?38:-16,s===0?30:-30);
    const tint=[light,green,dark][i];
    slab(bubble,183,123,31,24,tint);
    slab(bubble,38,38,3,16,tint,s===1?-50:50,-54,0).rotation.z=PI/4;
    const dots=[-1,0,1].map(k=>mesh(bubble,new T.SphereGeometry(11,20,12),i===2?green:dark,k*38,0,16));
    return {bubble,dots};
  });
  return t=>bubbles.forEach(({bubble,dots},i)=>{
    bubble.rotation.set(.09,.34*cos(t+i),-.075+.19*cos(t*2+i));
    bubble.position.y=(i===1?38:-16)+21*sin(2*t+i*2);
    dots.forEach((d,k)=>d.position.y=22*flash(sin(3*t-i*2-k*.4),1,.23));
  });
}

export async function createStage(canvas,context,sceneName){
  const opener=({layers,license,journal,slate})[sceneName];
  const aspect=opener?1.25:800/360;
  const picture=new Image();
  const needed=[];
  if(opener===license||opener===slate){
    picture.src='/assets/img/brand/expertmotion-lime.svg';
  }else if(opener||['frames','repeat','cut'].includes(sceneName)){
    picture.src='/assets/img/reel.webp';
  }
  if(picture.src)needed.push(picture.decode());
  if(opener||sceneName==='cycle')needed.push(document.fonts.load('700 32px Inter'));
  await Promise.all(needed);
  const renderer=new T.WebGLRenderer({canvas,context,antialias:true,alpha:true});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,aspect,20,3600);
  camera.position.z=(opener?400:180)/Math.tan(35*PI/360);
  const root=group(scene);
  const update=opener?opener(root,picture):stories(root,picture,sceneName);
  scene.add(new T.HemisphereLight(0xfafff7,0x849078,1.58));
  const key=new T.DirectionalLight(0xfffee9,2.1);
  key.position.set(-4,6,4);scene.add(key);
  const rim=new T.DirectionalLight(0xc8ff3d,3.4);
  rim.position.set(2,-2,-1);scene.add(rim);
  const dustGeometry=new T.BufferGeometry(),pos=[];
  for(let i=0;i<295;i++)pos.push(529*sin(i*29.4),417*cos(i*18.27),sin(i*54.71)*200-160);
  dustGeometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  const dust=new T.Points(dustGeometry,new T.PointsMaterial({size:7,color:0xc8ff3d,transparent:true,opacity:.44}));
  scene.add(dust);
  return {
    resize(w){renderer.setSize(w,Math.round(w/aspect),false)},
    draw(phase,x=0,y=0,scroll=0){
      const t=phase*tau;
      root.rotation.set(.12*y+.22*scroll,.18*x+.32*scroll,-.11*scroll);
      root.position.y=(opener?48:12)*scroll;
      dust.rotation.z=.25*sin(t)+.22*scroll;
      dust.position.set(-25*x,18*y,0);
      update(t,phase);
      renderer.render(scene,camera);
    }
  };
}
