import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createTextureTools } from './textures';
import type { Book, LetteringOptions } from './textures';
interface Leaf {mesh:THREE.Mesh; base:number; phase:number}
export interface DoorModel {root:THREE.Group;pivot:THREE.Group;interior:THREE.Group;leaves:Leaf[];angle:number;target:number;hover:number;index:number;/** Living details that move on their own (the garden's fireflies); returns true if anything changed. */ambient(time:number):boolean;/** Advances the door; returns true if anything visibly moved this frame. */update(dt:number,time:number,reduced:boolean):boolean}
export function createDoorModel(index:number):DoorModel {
const {paintedWood,paper,lettering,sticker,growthMarks,scribbles,books,bookSpine,random}=createTextureTools(9274+index*101);

const shared=new Map<string,THREE.MeshStandardMaterial>();
function mat(color:string,roughness=.8,metalness=0){const k=color+roughness+metalness;if(!shared.has(k))shared.set(k,new THREE.MeshStandardMaterial({color,roughness,metalness}));return shared.get(k)!;}
// The grain doubles as a bump map, so low afternoon light picks out the brush strokes and wood fibres.
function wood(color:string,strength=.13){const grain=paintedWood(color,'#5b432b',strength);return new THREE.MeshStandardMaterial({map:grain,bumpMap:grain,bumpScale:1.2,roughness:.78});}
function mesh(geo:THREE.BufferGeometry,material:THREE.Material,parent:THREE.Object3D,x=0,y=0,z=0){const m=new THREE.Mesh(geo,material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function box(parent:THREE.Object3D,w:number,h:number,d:number,x:number,y:number,z:number,material:THREE.Material,r=.015){return mesh(r?new RoundedBoxGeometry(w,h,d,2,Math.min(r,w/3,h/3,d/3)):new THREE.BoxGeometry(w,h,d),material,parent,x,y,z);}
function orb(parent:THREE.Object3D,x:number,y:number,z:number,sx:number,sy:number,sz:number,material:THREE.Material){const m=mesh(new THREE.SphereGeometry(1,20,12),material,parent,x,y,z);m.scale.set(sx,sy,sz);return m;}
function cyl(parent:THREE.Object3D,rt:number,rb:number,h:number,x:number,y:number,z:number,material:THREE.Material){return mesh(new THREE.CylinderGeometry(rt,rb,h,24),material,parent,x,y,z);}
function decal(parent:THREE.Object3D,map:THREE.Texture,w:number,h:number,x:number,y:number,z:number,angle=0){const m=mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map,transparent:true,roughness:.95,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}),parent,x,y,z);m.rotation.z=angle;m.castShadow=false;return m;}
function label(parent:THREE.Object3D,text:string,w:number,h:number,x:number,y:number,z:number,options:LetteringOptions={}){return decal(parent,lettering(text,options),w,h,x,y,z,options.rotate||0);}
function line(parent:THREE.Object3D,points:number[][],r:number,material:THREE.Material){const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(p[0],p[1],p[2])));return mesh(new THREE.TubeGeometry(curve,Math.max(8,points.length*8),r,5,false),material,parent);}
const brass=mat('#c2a560',.32,.85),darkBrass=mat('#7d6943',.45,.7),ivory=wood('#eee6d7',.06),walnut=wood('#634d3d',.10),sage=wood('#617a65',.07),officeWood=wood('#80644e',.09);
const cream=mat('#eee5d2');

function frame(root:THREE.Object3D,material:THREE.Material,type:number){
  for(const x of [-1.065,1.065]){
    // Garden: rustic round posts rather than square jambs.
    // Work: the jambs run on up around the transom. Garden: slim glasshouse posts. Library: broad pilasters.
    if(type===1)box(root,.17,4.86,.32,x,2.43,0,material,.035);
    else box(root,type===3?.13:type===2?.26:.19,3.94,type===2?.4:.28,x,1.97,0,material,type===0?.07:.03);
    box(root,.25,.21,.39,x,.105,.015,material,.025);
    box(root,.24,.18,.37,x,3.77,.015,material,.025);
    box(root,.035,3.48,.04,x+(x>0?.04:-.04),1.95,.185,material,.008);
  }
  box(root,2.38,.22,.41,0,3.96,.01,material,.035);
  box(root,2.48,.075,.47,0,4.08,.015,material,.02);
  box(root,2.18,.09,.55,0,.045,.02,type===2?walnut:material,.02);
  if(type===0){decal(root,growthMarks(),.19,2.95,-1.067,1.8,.18);for(let i=0;i<6;i++){const y=random()*3.7;box(root,.018+random()*.05,.04+random()*.14,.004,(i%2?1:-1)*1.13,y,.172,mat('#b8a586'),.003);}}
}
/** Above and around each door, its own structure: no two doors share a skeleton. */
function crown(root:THREE.Object3D,type:number){
  if(type===0){
    // A playful round arch with a stained-glass sunrise in the fanlight.
    const arch=mesh(new THREE.TorusGeometry(1.02,.09,12,48,Math.PI),ivory,root,0,4.12,.04);arch.scale.z=1.6;
    const rays=['#ffcf6e','#ff9f7a','#f6a6c1','#a9c8ff','#9fe0b4'];
    rays.forEach((color,i)=>{const wedge=mesh(new THREE.CircleGeometry(.93,10,i*Math.PI/5,Math.PI/5),new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.35,roughness:.4}),root,0,4.12,.035);wedge.castShadow=false;});
    for(let i=1;i<5;i++){const bar=box(root,.045,.93,.03,0,0,.06,ivory,.01);bar.position.set(Math.cos(i*Math.PI/5)*.465,4.12+Math.sin(i*Math.PI/5)*.465,.06);bar.rotation.z=i*Math.PI/5-Math.PI/2;}
    cyl(root,.15,.15,.05,0,4.12,.06,ivory).rotation.x=Math.PI/2;
  }else if(type===1){
    // A transom that belongs to the door: the frame carries on around it, wooden glazing bars, and the
    // room's name gilded on the glass, the way old offices did it.
    box(root,2.38,.2,.41,0,4.86,.01,officeWood,.035);
    box(root,2.5,.075,.47,0,4.98,.015,officeWood,.02);
    const glass=new THREE.MeshPhysicalMaterial({color:'#d8ddcf',emissive:'#f1ecd8',emissiveIntensity:.28,roughness:.3,metalness:.05});
    box(root,1.96,.66,.03,0,4.42,-.02,glass,.004);
    for(const x of [-.62,.62])box(root,.05,.66,.08,x,4.42,.02,officeWood,.01);
    label(root,'THE STUDY',.98,.27,0,4.43,.008,{font:'600 64px HDSBody',color:'#b8913f',width:640,height:150});
  }else if(type===2){
    // A classical surround: a carved pediment over a row of dentils, capitals on the pilasters, a finial.
    const shape=new THREE.Shape();shape.moveTo(-1.38,0);shape.lineTo(1.38,0);shape.lineTo(0,.72);shape.closePath();
    const pediment=mesh(new THREE.ExtrudeGeometry(shape,{depth:.3,bevelEnabled:true,bevelSize:.025,bevelThickness:.025,bevelSegments:2}),walnut,root,0,4.13,-.13);
    pediment.castShadow=true;
    const inner=new THREE.Shape();inner.moveTo(-1.08,.08);inner.lineTo(1.08,.08);inner.lineTo(0,.6);inner.closePath();
    const tympanum=new THREE.ShapeGeometry(inner);
    // Map the carving onto the triangle by its bounds.
    const uv=tympanum.attributes.uv as THREE.BufferAttribute,pos=tympanum.attributes.position as THREE.BufferAttribute;
    for(let i=0;i<pos.count;i++)uv.setXY(i,(pos.getX(i)+1.08)/2.16,(pos.getY(i)-.08)/.52);
    const carving=carvedTympanum();
    mesh(tympanum,new THREE.MeshStandardMaterial({map:carving,bumpMap:carving,bumpScale:2.2,roughness:.75}),root,0,4.13,.2).castShadow=false;
    for(let i=0;i<13;i++)box(root,.09,.07,.08,-1.08+i*.18,4.09,.24,walnut,.008);
    for(const x of [-1.065,1.065]){box(root,.34,.14,.46,x,3.84,.02,walnut,.02);for(const dx of [-.06,0,.06])box(root,.018,3.3,.02,x+dx,1.95,.21,wood('#4f3b2e'),.004);}
    // A small urn finial on the apex, and acanthus-like ends.
    cyl(root,.07,.11,.08,0,4.91,.04,walnut);orb(root,0,5.0,.04,.09,.08,.09,walnut);orb(root,0,5.1,.04,.035,.05,.035,brass);
    for(const x of [-1.32,1.32])orb(root,x,4.2,.05,.09,.07,.12,walnut);
  }else{
    // A greenhouse door: a pointed glass gable in slim sage glazing bars, a little green growing inside.
    const gableGlass=new THREE.MeshPhysicalMaterial({color:'#bfe0bf',emissive:'#7fd99a',emissiveIntensity:.35,roughness:.2,transparent:true,opacity:.55,depthWrite:false});
    const gable=new THREE.Shape();gable.moveTo(-1.12,0);gable.lineTo(1.12,0);gable.lineTo(0,.9);gable.closePath();
    mesh(new THREE.ShapeGeometry(gable),gableGlass,root,0,4.1,-.02).castShadow=false;
    for(const side of [-1,1]){const rafter=box(root,1.48,.08,.16,side*.56,4.56,.02,sage,.015);rafter.rotation.z=-side*Math.atan2(.9,1.12);}
    box(root,2.3,.08,.16,0,4.12,.02,sage,.015);
    box(root,.05,.88,.1,0,4.55,.02,sage,.01);
    for(const x of [-.55,.55])box(root,.04,.44,.08,x,4.33,.02,sage,.01);
    cyl(root,.03,.05,.16,0,5.06,.02,sage);orb(root,0,5.15,.02,.045,.045,.045,brass);
    // Greenery behind the gable glass: a hanging fern and a few leaves pressed to the panes.
    for(let i=0;i<14;i++){const a=random()*Math.PI*2,r=random()*.28;const leaf=orb(root,Math.cos(a)*r*1.6,4.38+Math.sin(a)*r*.5,-.06,.06,.13,.022,mat(['#5f8a4e','#78a060','#9cc17a'][i%3]));leaf.rotation.z=a;leaf.castShadow=false;}
  }
}
/** Carvings for the library pediment: an open book between laurel branches, rosettes at the corners. */
function carvedTympanum(){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const c=canvas.getContext('2d')!;
  c.fillStyle='#6e5039';c.fillRect(0,0,512,128);
  // Each motif is drawn three times: a light edge up and left, a dark edge down and right, then the face,
  // which reads as relief under the hall's light (and drives the bump map too).
  const relief=(draw:(c:CanvasRenderingContext2D)=>void)=>{
    for(const [dx,dy,color] of [[-2,-2,'#a9825d'],[2,2,'#3b2719'],[0,0,'#7f5d43']] as [number,number,string][]){c.save();c.translate(dx,dy);c.fillStyle=c.strokeStyle=color;draw(c);c.restore();}
  };
  relief(c=>{
    // The open book.
    c.beginPath();c.moveTo(256,92);c.quadraticCurveTo(222,74,188,84);c.lineTo(188,52);c.quadraticCurveTo(222,42,256,60);c.quadraticCurveTo(290,42,324,52);c.lineTo(324,84);c.quadraticCurveTo(290,74,256,92);c.closePath();c.fill();
  });
  c.strokeStyle='#5a4130';c.lineWidth=1.5;for(let i=0;i<4;i++){c.beginPath();c.moveTo(200,60+i*6);c.quadraticCurveTo(228,52+i*6,250,64+i*6);c.stroke();c.beginPath();c.moveTo(262,64+i*6);c.quadraticCurveTo(284,52+i*6,312,60+i*6);c.stroke();}
  for(const side of [-1,1])relief(c=>{
    // Laurel branches reaching out from the book.
    c.lineWidth=3;c.beginPath();c.moveTo(256+side*76,86);c.quadraticCurveTo(256+side*130,96,256+side*190,104);c.stroke();
    for(let i=0;i<7;i++){const t=i/6,x=256+side*(84+t*104),y=88+t*14;for(const up of [-1,1]){c.beginPath();c.ellipse(x+side*4,y+up*7,9,3.6,side*(up*.6),0,Math.PI*2);c.fill();}}
  });
  for(const x of [70,442])relief(c=>{
    // Rosettes in the corners.
    for(let i=0;i<8;i++){const a=i*Math.PI/4;c.beginPath();c.ellipse(x+Math.cos(a)*9,108+Math.sin(a)*9,7,3.5,a,0,Math.PI*2);c.fill();}
    c.beginPath();c.arc(x,108,5,0,Math.PI*2);c.fill();
  });
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;return texture;
}
function hinge(surface:THREE.Object3D){for(const y of [.55,3.25]){const h=cyl(surface,.035,.035,.2,-.96,y,.04,darkBrass);h.rotation.y=Math.PI/2;}}
const handles: THREE.Group[]=[];
let fireflies:{base:Float32Array;position:Float32Array;color:Float32Array;seeds:number[];geo:THREE.BufferGeometry}|null=null;
function fireflyTick(time:number){
  if(!fireflies)return false;
  const {base,position,color,seeds,geo}=fireflies;
  seeds.forEach((s,i)=>{
    const t=time*(.35+(s%1)*.3);
    position[i*3]=base[i*3]+Math.sin(t+s)*.13+Math.sin(t*2.3+s*2)*.04;
    position[i*3+1]=base[i*3+1]+Math.sin(t*.8+s*1.3)*.16;
    position[i*3+2]=base[i*3+2]+Math.cos(t*.6+s)*.05;
    // Each one glows and fades on its own slow rhythm.
    const glow=.15+.85*Math.max(0,Math.sin(time*(.6+(s*7)%.5)+s*3))**2;
    color.set([glow,glow,glow],i*3);
  });
  geo.attributes.position.needsUpdate=true;geo.attributes.color.needsUpdate=true;
  return true;
}
function knob(parent:THREE.Object3D,x=.72,y=1.65){const surface=new THREE.Group();surface.position.set(x,y,0);parent.add(surface);handles.push(surface);x=0;y=0;box(surface,.105,.29,.035,x,y,.115,darkBrass,.025);const stem=cyl(surface,.032,.032,.11,x,y,.185,brass);stem.rotation.x=Math.PI/2;orb(surface,x,y,.265,.083,.083,.065,brass);}
function panel(parent:THREE.Object3D,w:number,h:number,x:number,y:number,material:THREE.Material){box(parent,w+.07,h+.07,.038,x,y,.082,material,.025);box(parent,w,h,.02,x,y,.11,material,.02);}
function book(parent:THREE.Object3D,desc:Book,w:number,h:number,x:number,y:number,z:number,lean=0){const g=new THREE.Group();parent.add(g);g.position.set(x,y,z);g.rotation.z=lean;box(g,w,h,.33,0,h/2,0,mat(desc.color),.009);box(g,w-.025,h-.045,.29,0,h/2,-.018,mat('#d9cdb0'),.003);box(g,w,.022,.35,0,.011,0,mat(desc.color),.003);box(g,w,.022,.35,0,h-.011,0,mat(desc.color),.003);decal(g,bookSpine(desc),w-.014,h-.014,0,h/2,.171);return g;}
function pot(parent:THREE.Object3D,x:number,y:number,z:number,scale=.5){const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(scale);parent.add(g);cyl(g,.23,.16,.42,0,.21,0,mat('#bd825f'));cyl(g,.25,.25,.065,0,.4,0,mat('#c89170'));cyl(g,.21,.21,.015,0,.438,0,mat('#665742'));for(let i=0;i<8;i++){const a=i*Math.PI*.76;const lx=Math.cos(a)*(.14+random()*.14),lz=Math.sin(a)*.2;line(g,[[0,.43,0],[lx*.5,.67,lz*.5],[lx,.83+random()*.3,lz]],.009,mat('#718151'));const leaf=orb(g,lx,.85+random()*.25,lz,.07,.19,.025,mat(i%2?'#778c56':'#9aa369'));leaf.rotation.z=-lx*2;leaf.rotation.y=a;}return g;}

function aboutDoor(surface:THREE.Object3D,root:THREE.Object3D){
  box(surface,1.93,3.73,.14,0,1.915,0,ivory,.03);
  panel(surface,1.53,1.46,0,2.8,ivory);panel(surface,1.53,1.45,0,1.03,ivory);
  for(let i=0;i<8;i++){const x=i%2?-.92:.92;box(surface,.018+random()*.04,.035+random()*.12,.007,x,.1+random()*3.6,.075,mat('#b39d7a'),.003);}
  label(surface,'About',1.15,.48,-.05,3.31,.143,{color:'#774c65',font:'600 83px HDSCaveat,cursive',width:512,height:180,rotate:-.05});
  decal(surface,sticker('dragon'),.51,.59,-.43,2.7,.147,.14);
  decal(surface,sticker('pirate'),.59,.68,.30,2.53,.15,-.1);
  decal(surface,sticker('conan'),.49,.56,-.32,1.94,.153,-.10);
  decal(surface,sticker('spider'),.25,.29,.48,1.01,.143,.16);
  decal(surface,sticker('bat'),.27,.25,-.50,.67,.14,-.08);
  decal(surface,scribbles(),1.25,1.43,-.03,1.05,.145);
  // A little tape over the pirate sticker; the edges show through its tint.
  const tape=new THREE.MeshStandardMaterial({color:'#d6bb7d',transparent:true,opacity:.42,roughness:1,depthWrite:false});const t=box(surface,.28,.075,.005,.31,2.86,.158,tape,.001);t.rotation.z=.12;
  knob(surface);hinge(surface);
  // Miniature PS2-shaped keepsake and a loosely coiled controller lead.
  const consoleGroup=new THREE.Group();consoleGroup.position.set(-1.42,.06,.23);consoleGroup.rotation.y=.18;root.add(consoleGroup);
  box(consoleGroup,.23,.51,.43,0,.255,0,mat('#35434a'),.012);for(let i=0;i<6;i++)box(consoleGroup,.008,.015,.37,-.12,.09+i*.065,0,mat('#6b7677'),.001);
  label(consoleGroup,'PS2',.15,.075,0,.34,.221,{color:'#7b9da9',font:'28px sans-serif'});
  const controller=new THREE.Group();root.add(controller);controller.position.set(-1.50,.12,.68);controller.rotation.x=-.7;controller.rotation.z=-.18;
  box(controller,.34,.11,.19,0,0,0,mat('#42494a'),.045);orb(controller,-.13,-.06,0,.07,.13,.07,mat('#42494a'));orb(controller,.13,-.06,0,.07,.13,.07,mat('#42494a'));box(controller,.075,.025,.018,-.1,.02,.105,mat('#959187'),.002);box(controller,.025,.075,.018,-.1,.02,.105,mat('#959187'),.002);for(let i=0;i<4;i++){const a=i*Math.PI/2;orb(controller,.1+Math.sin(a)*.035,.02+Math.cos(a)*.035,.105,.012,.012,.01,mat(['#bc7971','#8a9b86','#9b8cb0','#bda57d'][i]));}
  line(root,[[-1.42,.05,.4],[-1.78,.05,.43],[-1.8,.05,.76],[-1.52,.07,.75]],.012,mat('#5e625d'));
}

function officeDoor(surface:THREE.Object3D,root:THREE.Object3D){
  box(surface,1.93,3.73,.14,0,1.915,0,officeWood,.025);
  box(surface,1.58,2.18,.035,0,2.47,.085,mat('#6f6a51'),.015);
  const glass=new THREE.MeshPhysicalMaterial({color:'#b4c2c0',roughness:.75,metalness:.03,clearcoat:.25});box(surface,1.43,2.02,.04,0,2.47,.11,glass,.02);
  // Fine fluting and a muted inset evoke a frosted study door.
  for(let i=0;i<13;i++)box(surface,.008,1.96,.004,-.66+i*.11,2.47,.134,mat(i%2?'#c0c7b6':'#aab8ab'),.001);
  label(surface,'WORK',1.03,.24,0,2.65,.151,{font:'600 51px HDSBody',color:'#48594e'});
  label(surface,'HASSAN',.72,.13,0,2.37,.151,{font:'25px sans-serif',color:'#667466'});
  box(surface,.54,.013,.006,0,2.5,.15,mat('#8b9b87'),.001);
  panel(surface,1.46,.67,0,.64,officeWood);
  box(surface,.12,.36,.04,.73,1.36,.13,darkBrass,.016);const lever=new THREE.Group();lever.position.set(.73,1.39,.23);surface.add(lever);handles.push(lever);box(lever,.25,.044,.07,-.07,0,0,brass,.018);
  hinge(surface);

  const matMesh=box(root,1.38,.026,.62,0,.032,.62,mat('#a89e7e'),.025);label(matMesh,'good things take work',1.13,.25,0,.018,.015,{font:'28px HDSCaveat,cursive',color:'#6e6956'}).rotation.x=-Math.PI/2;
}

function libraryDoor(surface:THREE.Object3D,root:THREE.Object3D){
  box(surface,1.92,3.73,.14,0,1.915,-.17,walnut,.02);
  for(const x of [-.89,.89])box(surface,.15,3.73,.52,x,1.915,.03,walnut,.018);
  for(const y of [.13,1.34,2.55,3.76]){box(surface,1.92,.105,.55,0,y,.04,walnut,.018);box(surface,1.94,.045,.06,0,y+.005,.33,wood('#9b724b'),.01);}
  let n=0;
  for(let row=0;row<3;row++){
    let x=-.72;const y=[.20,1.405,2.615][row];
    const entries=5;
    for(let i=0;i<entries;i++){
      const chosen=books[n%6];const desc=n++<6?chosen:{...chosen,title:'',author:''},w=.18+random()*.08,h=.72+random()*.25;
      book(surface,desc,w,h,x+w/2,y,.16,i===entries-1?-.08:0);x+=w+.035;
    }

  }
  // Small library plaque, tucked into the cornice rather than covering the books.
  box(root,1.16,.28,.07,0,3.99,.25,wood('#a78352'),.025);label(root,'LIBRARY',.97,.16,0,3.99,.292,{font:'39px Georgia',color:'#f3dfb3'});
  const hook=mesh(new THREE.TorusGeometry(.065,.013,7,20),darkBrass,surface,.76,1.42,.35);hook.rotation.y=.15;
  const stack=new THREE.Group();stack.position.set(1.40,.12,.38);stack.rotation.y=-.15;root.add(stack);
  for(let i=0;i<3;i++){const b=box(stack,.47,.095,.36,0,i*.10,0,mat(books[(i+2)%6].color),.01);b.rotation.y=i%2?.1:-.05;box(stack,.43,.052,.33,0,i*.1,0,mat('#dbc9a4'),.002);}
  cyl(root,.083,.066,.12,1.4,.43,.38,mat('#e2d4b6'));cyl(root,.067,.067,.006,1.4,.494,.38,mat('#6c4f30'));const handle=mesh(new THREE.TorusGeometry(.044,.012,7,18),mat('#e2d4b6'),root,1.49,.445,.38);handle.rotation.y=Math.PI/2;
}

function gardenDoor(surface:THREE.Object3D,root:THREE.Object3D,leaves:Leaf[]){
  // The garden glass glows faintly green, lit from the night garden behind it.
  const glass=new THREE.MeshPhysicalMaterial({color:'#b4c8aa',emissive:'#7fd99a',emissiveIntensity:.45,roughness:.18,metalness:.02,transparent:true,opacity:.3,clearcoat:1,depthWrite:false});
  for(const x of [-.89,.89])box(surface,.15,3.73,.16,x,1.915,0,sage,.022);
  for(const y of [.13,1.04,3.73])box(surface,1.92,y===1.04?.12:.18,.16,0,y,0,sage,.02);
  box(surface,1.69,.76,.13,0,.58,0,sage,.022);panel(surface,1.4,.51,0,.58,sage);
  box(surface,1.69,2.55,.025,0,2.39,-.02,glass,.004);
  box(surface,.045,2.59,.09,0,2.39,.015,sage,.007);
  box(surface,1.73,.048,.09,0,2.39,.015,sage,.007);
  // Sparse reflected brush strokes on the panes.
  const reflection=new THREE.MeshBasicMaterial({color:'#fff8df',transparent:true,opacity:.19,depthWrite:false});for(const x of [-.56,.04,.6]){const glint=box(surface,.019,.56,.002,x,3.2,.07,reflection,.001);glint.rotation.z=-.34;}
  knob(surface,.75,1.22);hinge(surface);
  const sign=box(surface,.82,.24,.04,-.05,.59,.13,wood('#bbbd93'),.025);label(sign,'garden',.71,.18,0,0,.024,{font:'52px HDSCaveat,cursive',color:'#4f6548'});
  // Climbing stems belong to the fixed frame, so the leaf can open freely.
  for(const side of [1]){
    const pts=[];for(let i=0;i<5;i++)pts.push([side*(1.12+Math.sin(i*.9)*.08),2.2+i*.43,.12+Math.cos(i)*.04]);
    line(root,pts,.018,mat('#6f8051'));
    for(let i=0;i<6;i++){
      const y=2.25+i*.28,x=side*(1.13+Math.sin(y*2)*.08);const leaf=orb(root,x+Math.sin(i*3)*.11,y,.18,.065,.14,.022,mat(['#748954','#8c9a61','#abb17a'][i%3]));leaf.rotation.z=side*(i%2?.6:-.9);leaf.rotation.y=Math.sin(i)*.5;leaves.push({mesh:leaf,base:leaf.rotation.z,phase:i});
    }
  }
  pot(root,-1.36,.04,.36,.58);
}

function room(root:THREE.Object3D,index:number){
  const g=new THREE.Group();root.add(g);
  const walls=[mat('#d1ad87'),mat('#c0c5ae'),mat('#9a7249'),mat('#254344')][index];
  box(g,1.96,3.75,.12,0,1.92,-1.12,walls,.005);
  box(g,.08,3.75,1.1,-.94,1.92,-.57,walls,.005);box(g,.08,3.75,1.1,.94,1.92,-.57,walls,.005);
  box(g,1.96,.08,1.18,0,.06,-.55,wood(index===3?'#8d986b':'#a38155'),.005);
  box(g,1.96,.08,1.18,0,3.77,-.55,walls,.005);
  const glow=new THREE.PointLight(['#ffbd7c','#fff1cb','#ffbd69','#a6f0b4'][index],index===2?3:index===3?1.7:1.4,4,2);glow.position.set(0,2.9,-.3);g.add(glow);
  if(index===0){
    box(g,1.16,.66,.04,-.11,2.7,-1.03,mat('#9b7861'),.02);
    const notes:[string,number,number][]=[['#e4c56b',-.41,2.86],['#c0cfb3',-.04,2.8],['#dca797',.3,2.59],['#ece0bb',-.36,2.55]];
    for(const [color,x,y] of notes){const note=box(g,.27,.26,.008,x,y,-.99,mat(color),.001);note.rotation.z=(random()-.5)*.3;}
    box(g,1.4,.08,.43,0,1.15,-.65,wood('#b3835b'));for(const x of [-.58,.58])box(g,.07,1.05,.07,x,.58,-.63,mat('#9d7659'));
    orb(g,.35,.27,-.33,.19,.19,.19,mat('#dca545'));for(let i=0;i<3;i++)orb(g,.30+i*.05,.30,-.153,.013,.013,.008,mat('#ad5534'));
    box(g,.32,.35,.03,-.36,1.37,-.71,mat('#d6bb83'));label(g,'ideas!',.28,.19,-.36,1.38,-.69,{font:'45px HDSCaveat',color:'#8b654b'});
    const bunting=[[-.82,3.35,-.92],[-.35,3.19,-.92],[.2,3.17,-.92],[.78,3.3,-.92]];line(g,bunting,.008,mat('#948067'));for(let i=0;i<7;i++){const flag=mesh(new THREE.ConeGeometry(.09,.18,3),mat(['#c68b73','#9aa683','#d3b46b'][i%3]),g,-.73+i*.23,3.17+Math.pow((i-3)*.06,2),-.90);flag.rotation.z=Math.PI;flag.scale.z=.08;}
  }else if(index===1){
    box(g,1.46,.09,.66,0,1.2,-.55,officeWood);for(const x of [-.60,.60])box(g,.06,1.13,.07,x,.61,-.53,mat('#6b6f5d'));
    box(g,.62,.39,.045,-.08,1.57,-.71,mat('#46524e'),.025);box(g,.54,.31,.006,-.08,1.58,-.681,mat('#b8c6b3'),.006);box(g,.045,.12,.045,-.08,1.32,-.71,mat('#58625a'));box(g,.27,.025,.14,-.08,1.26,-.68,mat('#58625a'));
    for(let i=0;i<3;i++)box(g,.25,.008,.006,-.13,1.65-i*.07,-.674,mat('#8a9a85'),.001);
    pot(g,.54,1.25,-.62,.35);box(g,.3,.02,.19,-.43,1.26,-.40,mat('#dfd5b9'),.005);
    box(g,.62,.78,.03,.1,2.82,-1.03,officeWood);label(g,'MAKE\n',.4,.16,.1,2.91,-1.007,{font:'34px sans-serif',color:'#efe8ce'});label(g,'IT MATTER',.5,.15,.1,2.7,-1.007,{font:'25px sans-serif',color:'#efe8ce'});
  }else if(index===2){
    // Comfy armchair, warm lamp and a small rainy window.
    box(g,.82,.19,.67,.22,.35,-.54,mat('#b37d45'),.065);box(g,.80,.77,.16,.22,.75,-.85,mat('#b8884b'),.07);for(const x of [-.22,.66])box(g,.15,.39,.68,x,.55,-.54,mat('#b37d45'),.065);box(g,.59,.09,.47,.22,.48,-.5,mat('#c3995c'),.04);box(g,.26,.35,.09,.12,.85,-.73,mat('#d6b781'),.035);
    cyl(g,.10,.13,.045,-.55,.10,-.50,brass);cyl(g,.017,.017,1.88,-.55,1.04,-.50,darkBrass);cyl(g,.17,.31,.35,-.55,2.04,-.50,mat('#e1bf7e'));orb(g,-.55,1.92,-.50,.09,.07,.09,new THREE.MeshStandardMaterial({color:'#ffe3aa',emissive:'#ffc26e',emissiveIntensity:.7}));
    box(g,.83,.89,.045,.24,2.73,-1.03,walnut);box(g,.72,.78,.012,.24,2.73,-.999,mat('#899b9b'));box(g,.035,.78,.02,.24,2.73,-.98,walnut);box(g,.72,.035,.02,.24,2.73,-.98,walnut);
    for(let i=0;i<14;i++){const rain=box(g,.008,.065,.004,-.08+random()*.65,2.4+random()*.65,-.983,mat('#b8c3b9'),.001);rain.rotation.z=-.15;}
    cyl(g,.18,.18,.035,-.42,.67,-.13,walnut);cyl(g,.025,.025,.56,-.42,.36,-.13,darkBrass);cyl(g,.055,.045,.08,-.42,.73,-.13,cream);
  }else{
    const skyMaterial=new THREE.MeshStandardMaterial({map:paper('#172f30'),roughness:1,emissive:'#172f30',emissiveIntensity:1.1});
    box(g,1.79,3.5,.01,0,1.95,-1.047,skyMaterial);
    // A quiet pond and a few reeds, rather than a miniature forest.
    for(let i=0;i<6;i++){
      const x=(i<3?-.65:.59)+(i%3)*.07;
      line(g,[[x,.12,-.75],[x-.04,.65,-.76],[x+.06,1.2+(i%3)*.14,-.8]],.012,mat('#617a65'));
    }
    const pond=box(g,1.5,.025,.73,0,.115,-.58,new THREE.MeshPhysicalMaterial({color:'#254344',emissive:'#254344',emissiveIntensity:.5,metalness:.15,roughness:.24,clearcoat:.6}),.01);
    pond.rotation.y=.03;
    for(const [x,y] of [[-.48,2.3],[.32,1.9],[.61,2.8]])orb(g,x,y,-.94,.025,.025,.018,new THREE.MeshStandardMaterial({color:'#ded08a',emissive:'#ded08a',emissiveIntensity:.65}));
    // Fireflies drifting in the night garden, seen through the glass: soft glowing points that wander and blink.
    const count=13,base=new Float32Array(count*3),position=new Float32Array(count*3),color=new Float32Array(count*3),seeds:number[]=[];
    for(let i=0;i<count;i++){base.set([-.72+random()*1.44,.45+random()*2.9,-.95+random()*.6],i*3);seeds.push(random()*Math.PI*2);}
    position.set(base);
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(position,3));geo.setAttribute('color',new THREE.BufferAttribute(color,3));
    const dot=document.createElement('canvas');dot.width=dot.height=64;const dc=dot.getContext('2d')!;const halo=dc.createRadialGradient(32,32,0,32,32,32);halo.addColorStop(0,'rgba(255,255,230,1)');halo.addColorStop(.18,'rgba(230,255,150,.9)');halo.addColorStop(.5,'rgba(180,255,120,.25)');halo.addColorStop(1,'rgba(160,255,120,0)');dc.fillStyle=halo;dc.fillRect(0,0,64,64);
    const map=new THREE.CanvasTexture(dot);map.colorSpace=THREE.SRGBColorSpace;
    const points=new THREE.Points(geo,new THREE.PointsMaterial({map,size:19,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,vertexColors:true,toneMapped:false}));
    points.raycast=()=>{};g.add(points);
    fireflies={base,position,color,seeds,geo};
    fireflyTick(0);
  }
  return g;
}


  const root=new THREE.Group();root.name=['About','Work','Library','Garden'][index];
  const leaves:Leaf[]=[];const interior=room(root,index);frame(root,[ivory,officeWood,walnut,sage][index],index);crown(root,index);
  const pivot=new THREE.Group();pivot.position.set(-.96,0,.16);root.add(pivot);const surface=new THREE.Group();surface.position.x=.96;pivot.add(surface);
  [aboutDoor,officeDoor,libraryDoor,gardenDoor][index](surface,root,leaves);
  if(index===0 || index===2){
    const spill=box(root,1.74,.018,.06,0,.058,.19,new THREE.MeshStandardMaterial({color:'#cba363',emissive:'#cba363',emissiveIntensity:.45,roughness:1}),.004);
    spill.name='threshold-light';spill.castShadow=false;
  }
  // Most of a door never moves. Merge its still parts, material by material, so each door costs a
  // handful of draw calls instead of a hundred (and the shadow pass with it). The leaf, handles and
  // garden leaves stay separate so they can still move.
  const moving=new Set<THREE.Object3D>([...handles,...leaves.map(l=>l.mesh)]);
  mergeStill(root,new Set([...moving,pivot]));mergeStill(surface,moving);
  root.traverse(obj=>{obj.userData.door=index;});
  return {
    root,pivot,interior,leaves,angle:0,target:0,hover:0,index,
    ambient(time:number){return fireflyTick(time);},
    update(dt:number,time:number,reduced:boolean){
      const before=pivot.rotation.y+(handles[0]?.rotation.z??0);
      // Restore the gentle inviting crack on hover; explicit opening takes precedence.
      const target=this.target>0?this.target:(!reduced && this.hover ? .16 : 0);
      // Hover answers quickly (about 0.25 s to settle) and stops cleanly; a full opening keeps its calmer pace.
      const rate=reduced?1:1-Math.exp(-dt*(this.target>0?6:16));
      this.angle=THREE.MathUtils.lerp(this.angle,target,rate);
      if(Math.abs(this.angle-target)<.001)this.angle=target;
      pivot.rotation.y=-this.angle;
      for(const handle of handles){const goal=!reduced && this.hover ? -.07 : 0;handle.rotation.z=THREE.MathUtils.lerp(handle.rotation.z,goal,reduced?1:1-Math.exp(-dt*20));if(Math.abs(handle.rotation.z-goal)<.001)handle.rotation.z=goal;}
      const swaying=!reduced && !!this.hover && leaves.length>0;
      for(const leaf of leaves)leaf.mesh.rotation.z=leaf.base+(swaying?Math.sin(time*.8+leaf.phase)*.012:0);
      return swaying || Math.abs(pivot.rotation.y+(handles[0]?.rotation.z??0)-before)>1e-6;
    },
  };
}

/** Merge the meshes under group (skipping excluded subtrees) that share a material and shadow flags. */
function mergeStill(group:THREE.Object3D,exclude:Set<THREE.Object3D>){
  group.updateMatrixWorld(true);
  const toLocal=group.matrixWorld.clone().invert();
  const buckets=new Map<string,THREE.Mesh[]>();
  const visit=(object:THREE.Object3D)=>{
    if(exclude.has(object))return;
    if(object instanceof THREE.Mesh&&!Array.isArray(object.material)){const key=`${object.material.uuid}|${object.castShadow}|${object.receiveShadow}|${object.renderOrder}`;if(!buckets.has(key))buckets.set(key,[]);buckets.get(key)!.push(object);}
    for(const child of [...object.children])visit(child);
  };
  for(const child of [...group.children])visit(child);
  for(const meshes of buckets.values()){
    if(meshes.length<2)continue;
    const parts=meshes.map(mesh=>{
      const g=(mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone());
      for(const name of Object.keys(g.attributes))if(!['position','normal','uv'].includes(name))g.deleteAttribute(name);
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toLocal,mesh.matrixWorld));
      return g;
    });
    const merged=mergeGeometries(parts,false);
    parts.forEach(part=>part.dispose());
    if(!merged)continue;
    const first=meshes[0];
    const mesh=new THREE.Mesh(merged,first.material);
    mesh.castShadow=first.castShadow;mesh.receiveShadow=first.receiveShadow;mesh.renderOrder=first.renderOrder;
    group.add(mesh);
    for(const old of meshes){old.removeFromParent();old.geometry.dispose();}
  }
}
