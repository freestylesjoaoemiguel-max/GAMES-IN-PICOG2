import * as T from 'three';
import { handFromOrientation } from '../armmodel.js';

function mesh(parent, geometry, color, x=0, y=0, z=0, lit=false) {
  const Material = lit ? T.MeshLambertMaterial : T.MeshBasicMaterial;
  const m = new T.Mesh(geometry, new Material({color}));
  m.position.set(x,y,z);
  parent.add(m);
  return m;
}

// O modelo acompanha o raio real. Em 3DoF estimamos somente a origem visual.
export function remote(scene) {
  const body = new T.Group();
  scene.add(body);
  body.visible = false;
  const grip = mesh(body,new T.CylinderGeometry(.026,.018,.118,16),0xe1edff,0,-.052,.023);
  grip.rotation.x = -.38;
  mesh(body,new T.SphereGeometry(.039,20,12),0xffffff).scale.y=.62;
  mesh(body,new T.CylinderGeometry(.034,.034,.009,24),0x262942,0,.014,0);
  mesh(body,new T.CylinderGeometry(.011,.009,.013,12),0x7986a4,-.012,.024,-.005);
  for(const z of [-.012,.007]) mesh(body,new T.SphereGeometry(.006,10,8),0x58ffd6,.014,.02,z);
  const ring = mesh(body,new T.TorusGeometry(.054,.005,8,32),0xbad4ff,0,.023,-.026);
  ring.rotation.x = -.45;
  return (app,ray) => {
    body.visible = !!ray;
    if(!ray) return;
    const {hand,quat,origin}=ray;
    body.quaternion.copy(quat);
    if(hand.hasPosition && !hand.emulated && !app.settings.forceArm) body.position.copy(origin);
    else {
      const p=app.camera.getWorldPosition(new T.Vector3());
      const q=app.camera.getWorldQuaternion(new T.Quaternion());
      body.position.fromArray(handFromOrientation(p.toArray(),q.toArray(),quat.toArray(),
        hand.handedness==='left'?-1:1,{reach:.38}));
    }
    ring.material.color.set(hand.selecting?0x36ffae:0xbad4ff);
  };
}

const places=['Baía Solar','Estação Lunar'];
export class Orbit {
  constructor(app,launch) {
    this.app=app;
    this.launch=launch;
    this.night=app.store.getItem('orbit-place')==='1';
    this.best=Number(app.store.getItem('orbit-best'))||0;
    this.cast=new T.Raycaster();
  }
  enter() {
    const {app,night}=this;
    const world=this.world=new T.Group();
    app.scene.add(world);
    app.scene.background=new T.Color(night?0x272054:0x94dcff);
    app.scene.fog=new T.Fog(night?0x6755ac:0xffdaae,10,52);
    world.add(new T.HemisphereLight(0xffefea,0x7676cc,1.8));
    const sun=new T.DirectionalLight(0xffdfb5,2);
    sun.position.set(-5,7,3);
    world.add(sun);
    const accent=night?0xcf91ff:0x62fff0;
    mesh(world,new T.CylinderGeometry(55,55,.2,48),night?0x30205b:0x31b7cc,0,-1,0);
    mesh(world,new T.CylinderGeometry(4,3.6,.45,48),0x44517a,0,-.23,0,true);
    for(const radius of [1.9,3.85]) mesh(world,new T.TorusGeometry(radius,.024,6,64),accent).rotation.x=Math.PI/2;
    const planet=mesh(world,new T.SphereGeometry(2.6,32,20),night?0xefaaea:0xffed98,-9,7,-16,night);
    if(night) mesh(planet,new T.TorusGeometry(4,.14,8,48),accent).rotation.set(1.3,.3,.1);
    const stars=[];
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12, x=Math.cos(a), z=Math.sin(a);
      const h=3+3*Math.sin(7*a)+2;
      if(night){
        mesh(world,new T.BoxGeometry(3,h,3),0x484184,x*17,h/2-1,z*17,true);
        mesh(world,new T.BoxGeometry(3.05,.12,3.05),accent,x*17,h-1,z*17);
      }else{
        mesh(world,new T.ConeGeometry(6,h+2,6),i%2?0x598493:0x466885,x*21,h/2-1,z*21,true);
        if(i%3===0){
          mesh(world,new T.CylinderGeometry(.09,.15,2),0x915636,x*3.6,1,z*3.6,true);
          mesh(world,new T.DodecahedronGeometry(.85),0x35ba89,x*3.6,2.3,z*3.6,true);
        }
      }
      for(let j=0;j<20;j++) stars.push(x*24+Math.random()*6,Math.random()*22,z*24+Math.random()*6);
    }
    if(night){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(stars,3));
      world.add(new T.Points(geo,new T.PointsMaterial({size:.085})));
    }
    this.gem=mesh(world,new T.OctahedronGeometry(.22),0xffbe36,0,1.6,-2.3,true);
    mesh(this.gem,new T.TorusGeometry(.25,.014,6,32),0xfff49a);

    const canvas=document.createElement('canvas');
    canvas.width=512;
    canvas.height=88;
    this.ctx=canvas.getContext('2d');
    this.hud=mesh(world,new T.PlaneGeometry(1.65,.28),0xffffff,0,2.68,-2.4);
    this.hud.material.map=new T.CanvasTexture(canvas);
    this.home();
  }
  home() {
    const {app}=this;
    this.playing=false;
    this.hud.visible=this.gem.visible=false;
    app.laserAlways=false;
    app.ui.open(()=>({
      title:'ÓRBITA    /    '+places[+this.night],
      lines:['Biblioteca   ·   Aponte e aperte o gatilho','Cristais   ·   Capture o máximo em 30 s   ·   Recorde '+this.best],
      buttons:[
        {label:'◆  Cristais',cb:()=>this.begin()},
        {label:'Pega-Pega',cb:()=>this.launch('pegapega')},
        {label:'Operation Zero',cb:()=>this.launch('fps')},
        {label:app.apk?'Meus ambientes':'Metulas · selecione o APK',disabled:!app.apk,cb:()=>this.launch('viewer')},
        ...places.map((label,i)=>({label,active:i===+this.night,cb:()=>{
          this.night=!!i;
          try {app.store.setItem('orbit-place',String(i));} catch {}
          app.setMode('orbit');
        }})),
        {label:'Controles e ajustes',cb:()=>app.openMenu()},
        {label:'Ver paisagem',cb:()=>app.ui.close()}
      ]
    }));
  }
  begin() {
    this.app.ui.close();
    this.app.laserAlways=true;
    this.lastText=null;
    this.playing=this.hud.visible=this.gem.visible=true;
    this.score=0;
    this.left=30;
    this.gem.position.set(0,1.55,-2.3);
    this.app.note('30 s · Aponte para o cristal e clique');
  }
  update({dt,rays,uiClicked}) {
    if(!this.playing || uiClicked) return;
    this.left-=dt;
    this.gem.rotation.y+=dt*1.6;
    if(this.left<=0){
      this.playing=this.hud.visible=this.gem.visible=this.app.laserAlways=false;
      this.best=Math.max(this.best,this.score);
      try {this.app.store.setItem('orbit-best',String(this.best));} catch {}
      this.app.ui.open(()=>({title:'Cristais  /  Tempo esgotado',lines:['Pontos '+this.score+'   ·   Recorde '+this.best],
        buttons:[{label:'Jogar de novo',cb:()=>this.begin()},{label:'Biblioteca',cb:()=>this.home()}]}));
      return;
    }
    for(const ray of rays){
      if(!ray?.pressed) continue;
      this.cast.set(ray.origin,ray.dir);
      if(!this.cast.ray.intersectsSphere(new T.Sphere(this.gem.position,.27))) continue;
      this.score++;
      this.app.sound.click();
      this.gem.position.set((Math.random()-.5)*3,1+Math.random()*1.2,-2.3);
      break;
    }
    const text=Math.ceil(this.left)+' s   /   '+this.score+' cristais';
    if(text!==this.lastText){
      this.lastText=text;
      this.ctx.fillStyle='#111831';
      this.ctx.fillRect(0,0,512,88);
      this.ctx.fillStyle='#85fff0';
      this.ctx.font='bold 42px sans-serif';
      this.ctx.textAlign='center';
      this.ctx.fillText(text,256,59);
      this.hud.material.map.needsUpdate=true;
    }
  }
  exit(){
    this.playing=this.app.laserAlways=false;
    this.hud.material.map.dispose();
    this.world.removeFromParent();
    this.world.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
  }
}
