/* Local arcade rigid-body motion. No new network fields or save keys. */
(function(root){
  'use strict';
  const car=v=>['sedan','suv','coupe'].includes(v?.type);
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  class Physics {
    constructor(app,T,state,toast){Object.assign(this,{app,T,state,toast});this.held=null;this.parts=[];this.motion=new Map();this.cooldown=0;}
    get manager(){return this.app.vehicles;}
    get solid(){return root.NgabragSolidCollision;}
    solo(){return !this.app.multiplayer?.room;}
    controlled(v){return this.state.activeVehicle===v||this.state.vehicleTransition?.vehicle===v||v.boardPending;}
    allowed(){const a=this.app,s=this.state;return this.solo()&&s.started&&!s.paused&&!a.manualPause&&s.health>0&&!s.inVehicle&&!s.vehicleTransition&&!s.roomTransition&&!s.currentBuilding&&!a.recovery?.active&&!a.forest?.active&&!a.forest?.chapterScene&&!a.learningArena?.active&&!a.life?.busy&&!a.sky?.carrying&&!a.sky?.inArena&&!a.power?.flying&&!s.robotForm;}
    strong(){return this.state.jurus?.forest||this.app.power?.surge>0;}
    nearby(){if(!this.allowed()||!this.strong())return null;const h=this.app.hero.pos;return this.manager.list.filter(v=>car(v)&&!v.disabled&&!v.physicsBusy&&!this.controlled(v)&&v.mesh.visible!==false&&(!v.traffic||v.trafficDriverGone)&&Math.abs(v.speed)<.8&&this.clear(v,v.pos)&&Math.abs(v.pos.y-h.y)<1&&v.pos.distanceTo(h)<4.3).sort((a,b)=>a.pos.distanceTo(h)-b.pos.distanceTo(h))[0]||null;}
    canHandle(){return this.allowed()&&Boolean(this.held||this.nearby());}
    clear(v,p){const w=this.manager.world,s=this.solid.shape(v),r=Math.hypot(s.w,s.l);if(Math.abs(p.x)>w.worldLimit-r||Math.abs(p.z)>w.worldLimit-r)return false;
      // conservative footprint prevents crossing walls even during rotation.
      if(w.isCircleBlocked(p.x,p.z,r,p.y))return false;
      const a={...s,pos:p};return !this.manager.list.some(o=>o!==v&&o.mesh.visible!==false&&this.solid.overlap(a,this.solid.shape(o)));
    }
    place(v,p,roll=0){v.pos.copy(p);v.mesh.position.copy(p);v.mesh.position.y+=Math.abs(Math.sin(roll))*.85;v.mesh.rotation.set(0,v.yaw,roll);}
    act(){if(!this.canHandle()||this.cooldown>0)return false;const h=this.app.hero;
      if(this.held){const v=this.held.v;this.held=null;this.start(v,new this.T.Vector3(Math.sin(h.yaw)*17,6,Math.cos(h.yaw)*17),true,true);this.cooldown=.7;this.app.sound.playPunchSwing?.(2);this.toast('Mobil dilempar!','bolt');return true;}
      const v=this.nearby();if(!v)return false;const p=v.pos.clone().setY(h.pos.y+2.8);if(!this.clear(v,p))return false;this.held={v,origin:v.pos.clone(),safe:v.pos.clone()};v.physicsBusy=true;v.speed=0;this.place(v,p);this.cooldown=.35;this.app.sound.playPickup?.();this.toast('Mobil diangkat. Tekan J / tahan PUKUL untuk melempar.','bolt');return true;
    }
    drop(){if(!this.held)return;const {v,safe,origin}=this.held;this.held=null;const p=this.safeGround(v,v.pos,true)||this.safeGround(v,safe,true)||this.safeGround(v,origin,true)||origin;this.place(v,p);v.physicsBusy=false;}
    safeGround(v,p,avoidHero=false){const w=this.manager.world;for(const r of [0,3.6,5.5,8])for(let i=0;i<(r?8:1);i++){const a=i*Math.PI/4;const q=p.clone();q.x+=Math.cos(a)*r;q.z+=Math.sin(a)*r;q.y=w.getGroundHeight(q.x,q.z);if(avoidHero&&Math.hypot(q.x-this.app.hero.pos.x,q.z-this.app.hero.pos.z)<3)continue;if(this.clear(v,q))return q;}return null;}
    pose(){if(!this.held)return;const r=this.app.hero.rig;for(const side of ["left","right"]){r?.[side+"ShoulderPivot"]?.rotation.set(-2.65,0,side==="left"?.18:-.18);r?.[side+"ElbowPivot"]?.rotation.set(-.24,0,0);}}
    start(v,velocity,roll=false,thrown=false){if(!this.solo()||!car(v)||this.motion.has(v)||this.held?.v===v)return false;
      if(this.controlled(v)&&!v.disabled)return false;
      if(v.traffic&&!v.trafficDriverGone&&!v.disabled)return false; // occupied NPC cars are not lifted or rolled while alive
      if(v.traffic)v.trafficTaken=true;
      v.physicsBusy=true;v.speed=0;this.motion.set(v,{velocity,roll,thrown,age:0,angle:0,hit:false,started:false});return true;
    }
    impact(v,origin,speed,force=false){if(!this.solo()||!car(v)||speed<12)return false;const d=v.pos.clone().sub(origin).setY(0);if(d.lengthSq()<.001)d.set(Math.sin(v.yaw),0,Math.cos(v.yaw));d.normalize().multiplyScalar(clamp(speed*.36,3,9));d.y=clamp(speed*.12,1.4,4);return this.start(v,d,force||speed>=21);}
    settle(v,m){const p=v.pos.clone();const g=this.manager.world.getGroundHeight(p.x,p.z);p.y=g;
      // A flying car must land in a free footprint; otherwise return to its last safe ground point.
      if(!this.clear(v,p)){const safe=m.safe&&this.clear(v,m.safe)?m.safe:this.safeGround(v,p);if(safe)p.copy(safe);}
      v.wreckRoll=v.disabled&&m.roll?Math.PI*.5:0;this.place(v,p,v.wreckRoll);v.physicsBusy=false;this.motion.delete(v);
    }
    step(v,dt){const m=this.motion.get(v);if(!m)return false;if(this.controlled(v))return false;
      if(!this.solo()){this.settle(v,m);return false;}
      if(!m.started){m.started=true;const p=v.pos.clone();p.y=this.manager.world.getGroundHeight(p.x,p.z);m.safe=this.clear(v,p)?p:null;}
      // bounded substeps avoid tunneling. No recursive impulses or repeated impact damage.
      const delta=clamp(dt,0,.2),n=Math.max(1,Math.ceil(delta*Math.max(1,m.velocity.length())/.22)),h=delta/n;
      for(let i=0;i<n;i++){m.age+=h;const old=v.pos.clone();m.velocity.y-=15*h;const p=old.clone().addScaledVector(m.velocity,h);const floor=this.manager.world.getGroundHeight(p.x,p.z);const landing=p.y<=floor;p.y=Math.max(floor,p.y);
        const ground=p.clone().setY(floor);if(this.clear(v,ground))m.safe=ground;
        if(!this.clear(v,p)){
          if(m.thrown&&!m.hit){m.hit=true;const a={...this.solid.shape(v),pos:p};const hit=this.manager.list.find(o=>o!==v&&o.mesh.visible!==false&&this.solid.overlap(a,this.solid.shape(o)));if(hit&&car(hit)&&!hit.disabled&&!this.controlled(hit))this.manager.damageVehicle(hit,45,{name:'Mobil terlempar'});const stall=p.y<=floor+1.5&&this.manager.world.stallImpact?.(p,1.5);if(stall){this.manager.world.damageLandmark(stall,45,this.app.fx);this.app.missions?.addHeat?.(10);this.app.progress?.save?.();}if(!v.disabled)this.manager.damageVehicle(v,35,{name:'Benturan mobil'});this.app.fx?.impactBurst(old,new this.T.Vector3(0,1,0),1.2);}
          m.velocity.x*=-.18;m.velocity.z*=-.18;m.velocity.y=Math.min(0,m.velocity.y);if(m.age>.15){this.settle(v,m);return true;}
        }else{if(m.roll)m.angle+=h*5.8;this.place(v,p,m.roll?m.angle:0);if(landing){m.velocity.y=0;m.velocity.x*=Math.max(0,1-5*h);m.velocity.z*=Math.max(0,1-5*h);if(Math.hypot(m.velocity.x,m.velocity.z)<.8||m.age>2.5){this.settle(v,m);return true;}}}
      }
      if(m.age>3)this.settle(v,m);return true;
    }
    technique(hero,dir,reach,damage){if(!this.allowed()||!this.strong()||this.held)return false;let best=null,dist=Infinity;for(const v of this.manager.list){if(!car(v)||v.disabled||v.physicsBusy||this.controlled(v)||Math.abs(v.pos.y-hero.pos.y)>1.2||v.mesh.visible===false)continue;const d=v.pos.clone().sub(hero.pos).setY(0),n=d.length();if(n<.01||n>reach+1.8||d.dot(dir)/n<.65||n>=dist)continue;let clear=true;for(let i=.3;i<n-1.2;i+=.3){const p=hero.pos.clone().addScaledVector(d,i/n);if(this.manager.world.isCircleBlocked(p.x,p.z,.2,p.y+.8)){clear=false;break;}}if(clear){best=v;dist=n;}}if(!best)return false;this.manager.damageVehicle(best,damage,{name:"Hero"});return true;}
    detach(v){if(!this.solo()||!car(v)||v.detachedParts)return;v.detachedParts=[];v.mesh.updateMatrixWorld(true);for(const original of [v.hood,v.doorPivot,...v.wheels].filter(Boolean)){
        const obj=original.clone(true);original.getWorldPosition(obj.position);original.getWorldQuaternion(obj.quaternion);original.getWorldScale(obj.scale);original.visible=false;v.detachedParts.push(original);this.manager.scene.add(obj);
        const direction=obj.position.clone().sub(v.pos).setY(0);if(direction.lengthSq()<.001)direction.set(1,0,0);direction.normalize().multiplyScalar(3+v.detachedParts.length*.32);direction.y=3+v.detachedParts.length*.24;this.parts.push({obj,owner:v,vel:direction,life:3});
      }while(this.parts.length>30)this.manager.scene.remove(this.parts.shift().obj);
    }
    repair(v){if(this.held?.v===v)this.drop();this.motion.delete(v);v.physicsBusy=false;for(const p of v.detachedParts||[])p.visible=true;v.detachedParts=null;v.wreckRoll=0;v.mesh.rotation.x=v.mesh.rotation.z=0;for(let i=this.parts.length-1;i>=0;i--)if(this.parts[i].owner===v){this.manager.scene.remove(this.parts[i].obj);this.parts.splice(i,1);}}
    update(dt){this.cooldown=Math.max(0,this.cooldown-dt);if(this.held){const {v}=this.held;const h=this.app.hero;if(!this.allowed()||v.disabled||!this.manager.list.includes(v))this.drop();else{const p=h.pos.clone().add(new this.T.Vector3(0,2.65,0));const old=v.pos.clone();const n=Math.max(1,Math.ceil(old.distanceTo(p)/.25));let valid=true;for(let i=1;i<=n;i++)if(!this.clear(v,old.clone().lerp(p,i/n))){valid=false;break;}
          if(valid){this.place(v,p);const g=p.clone().setY(this.manager.world.getGroundHeight(p.x,p.z));const safe=this.safeGround(v,g,true);if(safe)this.held.safe=safe;}else this.drop();}}
      for(const [v,m] of this.motion)if(!this.manager.list.includes(v)){v.physicsBusy=false;this.motion.delete(v);}else if(!this.solo())this.settle(v,m);
      for(let i=this.parts.length-1;i>=0;i--){const p=this.parts[i];p.life-=dt;if(p.life<=0||!this.solo()){this.manager.scene.remove(p.obj);this.parts.splice(i,1);continue;}p.vel.y-=15*dt;p.obj.position.addScaledVector(p.vel,dt);const floor=this.manager.world.getGroundHeight(p.obj.position.x,p.obj.position.z)+.12;if(p.obj.position.y<floor){p.obj.position.y=floor;p.vel.y=Math.max(0,-p.vel.y*.2);p.vel.x*=.7;p.vel.z*=.7;}p.obj.rotateX(dt*4);p.obj.rotateZ(dt*3);}
    }
  }
  root.NgabragAdvancedPhysics=Object.freeze({Physics});
})(window);
