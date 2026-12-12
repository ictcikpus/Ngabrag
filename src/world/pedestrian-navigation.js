/* Purposeful local pedestrian movement. Existing combat, scripted activities and saves are unchanged. */
(function(root){
  'use strict';
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  function safePoint(world,p){return !world.isCircleBlocked(p.x,p.z,.64)&&Math.abs(world.getGroundHeight(p.x,p.z))<1.2;}
  function accessible(world,p){if(safePoint(world,p))return {x:p.x,z:p.z};for(const r of [.8,1.5,2.5,4,6])for(let i=0;i<8;i++){const q={x:p.x+Math.cos(i*Math.PI/4)*r,z:p.z+Math.sin(i*Math.PI/4)*r};if(safePoint(world,q))return q;}return null;}
  function destination(world,anchor,index){
    // A local route along a road edge or a short stroll within the neighbourhood.
    const candidates=[];const roads=world.roadCoords||[];
    for(const r of roads){for(const side of [-1,1])for(const along of [-18,-9,9,18]){
      candidates.push({x:r+side*9,z:anchor.z+along},{x:anchor.x+along,z:r+side*9});
    }}
    for(let i=0;i<8;i++){const a=i*Math.PI/4; candidates.push({x:anchor.x+Math.cos(a)*10,z:anchor.z+Math.sin(a)*10});}
    const options=candidates.filter(p=>dist(anchor,p)>=5&&dist(anchor,p)<=25&&safePoint(world,p));
    return options.length?options[((index%options.length)+options.length)%options.length]:accessible(world,anchor);
  }
  function vehicleAhead(c,dir,vehicles){
    for(const v of vehicles||[]){if(!v.pos||v.mesh?.visible===false||Math.abs(v.speed||0)<.8||Math.abs((v.pos.y||0)-(c.pos.y||0))>1.6)continue;
      const dx=v.pos.x-c.pos.x,dz=v.pos.z-c.pos.z;
      if(Math.hypot(dx,dz)>7)continue;
      const reach=v.type==='motorbike'||v.type==='bicycle'?1.1:2;
      const vx=Math.sin(v.yaw||0)*v.speed,vz=Math.cos(v.yaw||0)*v.speed;
      // Predict vehicle position during the next short step; do not freeze beside passing traffic.
      for(const t of [0,.35,.7]){const x=dx+vx*t,z=dz+vz*t;const along=x*dir.x+z*dir.z;const cross=Math.abs(x*dir.z-z*dir.x);if(along>-.45&&along<3.2&&cross<reach)return true;}
    }return false;
  }
  function follow(c,nav,goal,world,dt,speed,budget,vehicles=[]){
    nav.retry=Math.max(0,(nav.retry||0)-dt);
    if(!goal){nav.speed=0;return {moved:0,arrived:false};}
    if(nav.goalKey!==`${goal.x}:${goal.z}`){nav.goalKey=`${goal.x}:${goal.z}`;nav.path=null;nav.target=accessible(world,goal);nav.retry=0;nav.speed=0;}
    const target=nav.target;
    if(!target)return {moved:0,arrived:false};
    if(dist(c.pos,target)<.7){nav.path=null;nav.speed=0;return {moved:0,arrived:true};}
    if(!nav.path?.length&&nav.retry<=0&&budget()){
      if(world.isCircleBlocked(c.pos.x,c.pos.z,.61))world.resolveCircleCollision?.(c.pos,.68);
      nav.path=world.pedestrianPath(c.pos,target,nav.fine?2:4);
      if(!nav.path?.length){nav.path=null;nav.retry=nav.fine?2:.7;nav.fine=!nav.fine;}
      else nav.fine=false;
    }
    if(!nav.path?.length){nav.speed=0;return {moved:0,arrived:false};}
    while(nav.path.length>1&&dist(c.pos,nav.path[0])<.45)nav.path.shift();
    const next=nav.path[0],dx=next.x-c.pos.x,dz=next.z-c.pos.z,d=Math.hypot(dx,dz);
    if(d<.01){nav.path=null;nav.speed=0;return {moved:0,arrived:dist(c.pos,target)<.7};}
    const dir={x:dx/d,z:dz/d};const desired=Math.atan2(dx,dz),angle=turn(c.yaw,desired);
    c.yaw+=clamp(angle,-dt*4.6,dt*4.6);
    if(vehicleAhead(c,dir,vehicles)){nav.speed=0;return {moved:0,arrived:false};}
    const alignment=Math.abs(turn(c.yaw,desired));
    const wanted=alignment>.65?0:speed*Math.min(1,Math.max(.25,dist(c.pos,target)/1.3));
    nav.speed=(nav.speed||0)+(wanted-(nav.speed||0))*Math.min(1,dt*5);
    const step=alignment>.65?0:Math.min(d,nav.speed*dt*Math.cos(alignment)),x=c.pos.x+dir.x*step,z=c.pos.z+dir.z*step;
    if(step>0&&!world.isCircleBlocked(x,z,.56)){c.pos.x=x;c.pos.z=z;return {moved:step,arrived:dist(c.pos,target)<.7};}
    if(step>0){nav.path=null;nav.retry=.45;nav.speed=0;}return {moved:0,arrived:false};
  }
  function roam(c,world,dt,budget,vehicles){
    const n=c.walkNav||=( {anchor:{x:c.nightAnchor?.x??c.pos.x,z:c.nightAnchor?.z??c.pos.z},serial:0,wait:0,speed:0} );
    n.wait=Math.max(0,n.wait-dt);
    if(n.wait>0){n.speed=0;return 0;}
    if(!n.goal){const seed=Array.from(c.name||'Warga').reduce((a,v)=>a+v.charCodeAt(0),0);n.goal=n.serial%2===1?accessible(world,n.anchor):destination(world,n.anchor,seed+n.serial);n.serial++;n.goalKey=null;n.elapsed=0;}
    if(!n.goal){n.wait=3;return 0;}
    n.elapsed=(n.elapsed||0)+dt;
    const r=follow(c,n,n.goal,world,dt,1.45+((n.serial%3)*.13),budget,vehicles);
    if(r.arrived||n.elapsed>45){n.goal=null;n.path=null;n.speed=0;n.wait=2+(n.serial%4);}
    return r.moved;
  }
  function gait(c,moved,dt){c.walkCycle=(c.walkCycle||0)+moved*4.7;c.walkBlend=(c.walkBlend||0)+((moved>0.001?Math.min(1,moved/Math.max(.001,dt)/1.45):0)-(c.walkBlend||0))*Math.min(1,dt*10);return Math.sin(c.walkCycle)*.47*c.walkBlend;}
  root.NgabragPedestrian=Object.freeze({safePoint,accessible,destination,vehicleAhead,follow,roam,gait});
})(window);
