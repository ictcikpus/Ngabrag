/* Solid vehicle/prop collision. Coordinates match the car meshes (local +Z forward). */
(function(root){
  'use strict';
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function shape(v){
    const dims={motorbike:[.48,1.02,1.27],bicycle:[.4,.98,1.45],horse:[.58,1.35,2.05],suv:[1.11,2.13,1.70],sedan:[1.11,2.13,1.50],coupe:[1.11,2.13,1.50]};
    const [w,l,h]=dims[v.type]||dims.sedan;
    return {pos:v.pos,yaw:v.yaw||0,w,l,h,source:v};
  }
  const visible=v=>v&&v.pos&&v.mesh?.visible!==false;
  function shapes(app,ignore){
    const result=[];
    for(const v of app?.vehicles?.list||[]) if(v!==ignore&&visible(v))result.push(shape(v));
    for(const o of app?.throwables?.objects||[]) if(o.phase==='ready'&&o.mesh?.visible!==false){
      const p=o.mesh.position;result.push({pos:{x:p.x,y:p.y-.42,z:p.z},yaw:0,w:.41,l:.41,h:.84,source:o});
    }
    return result;
  }
  function local(s,p){const c=Math.cos(s.yaw),n=Math.sin(s.yaw),x=p.x-s.pos.x,z=p.z-s.pos.z;return {x:x*c-z*n,z:x*n+z*c};}
  function push(p,s,r=.58){
    if(p.y>=s.pos.y+s.h-.035 || p.y+1.8<=s.pos.y) return false;
    const q=local(s,p),cx=clamp(q.x,-s.w,s.w),cz=clamp(q.z,-s.l,s.l);
    let x=q.x-cx,z=q.z-cz,d=Math.hypot(x,z);if(d>=r)return false;
    if(d>1e-7){const f=(r-d+.001)/d;x*=f;z*=f;}
    else if(s.w-Math.abs(q.x)<s.l-Math.abs(q.z)){x=(q.x>=0?1:-1)*(s.w-Math.abs(q.x)+r+.001);z=0;}
    else {x=0;z=(q.z>=0?1:-1)*(s.l-Math.abs(q.z)+r+.001);}
    const c=Math.cos(s.yaw),n=Math.sin(s.yaw);p.x+=x*c+z*n;p.z+=-x*n+z*c;return true;
  }
  function resolveHero(p,world,app,contact,ignore){
    const list=shapes(app,ignore);let hit=false;
    for(let k=0;k<3;k++){
      let touched=false;
      for(const s of list)if(push(p,s)){touched=true;hit=true;if(contact&&!contact.kind)contact.kind=s.source.type==='crate'||s.source.type==='barrel'?'obstacle':'traffic';}
      if(!touched)break;
      world.resolveCircleCollision(p,.58,true,contact);
    }
    return hit;
  }
  function moveHero(p,from,world,app,contact){
    const dx=p.x-from.x,dz=p.z-from.z,y=p.y;
    const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.24));p.x=from.x;p.z=from.z;
    for(let i=0;i<n;i++){
      p.x+=dx/n;p.z+=dz/n;p.y=y;
      world.resolveCircleCollision(p,.58,true,contact);
      resolveHero(p,world,app,contact);
    }
  }
  function roof(p,ceiling,app){let y=null;for(const s of shapes(app)){
    const top=s.pos.y+s.h;if(top>ceiling||Math.abs(s.pos.x-p.x)>3||Math.abs(s.pos.z-p.z)>3)continue;
    const q=local(s,p);if(Math.abs(q.x)<=s.w+.06&&Math.abs(q.z)<=s.l+.06)y=Math.max(y??-Infinity,top);
  }return y;}
  // SAT for oriented rectangles, not a center-distance approximation.
  function overlap(a,b){
    if(a.pos.y>=b.pos.y+b.h||b.pos.y>=a.pos.y+a.h)return false;
    if(Math.hypot(a.pos.x-b.pos.x,a.pos.z-b.pos.z)>Math.hypot(a.w,a.l)+Math.hypot(b.w,b.l))return false;
    const axes=s=>[[Math.cos(s.yaw),-Math.sin(s.yaw)],[Math.sin(s.yaw),Math.cos(s.yaw)]];
    const aa=axes(a),bb=axes(b),dx=b.pos.x-a.pos.x,dz=b.pos.z-a.pos.z;
    for(const [x,z] of [...aa,...bb]){
      const rad=(s,ax)=>s.w*Math.abs(x*ax[0][0]+z*ax[0][1])+s.l*Math.abs(x*ax[1][0]+z*ax[1][1]);
      if(Math.abs(dx*x+dz*z)>=rad(a,aa)+rad(b,bb)-.01)return false;
    }return true;
  }
  function sweepVehicle(v,dx,dz,list){
    const a=shape(v),ox=v.pos.x,oz=v.pos.z,n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.35));
    const others=list.filter(o=>o!==v&&visible(o)).map(shape);
    for(let i=1;i<=n;i++){
      a.pos={x:ox+dx*i/n,y:v.pos.y,z:oz+dz*i/n};
      for(const b of others){if(!overlap(a,b))continue;
        const old={...a,pos:{x:ox,y:v.pos.y,z:oz}};
        if(overlap(old,b)&&Math.hypot(a.pos.x-b.pos.x,a.pos.z-b.pos.z)>Math.hypot(ox-b.pos.x,oz-b.pos.z)+.0001)continue;
        return {other:b.source,fraction:(i-1)/n};
      }
    }return null;
  }
  function clearPoint(p,world,app,ignore){
    const probe=p.clone();
    world.resolveCircleCollision(probe,.58,true);
    if(Math.hypot(probe.x-p.x,probe.z-p.z)>.025)return false;
    return !shapes(app,ignore).some(s=>push(p.clone(),s));
  }
  // Walk around the bonnet or rear bumper before entering from the proper side.
  function boardingPath(from,stand,v,world,app){
    const s=shape(v),c=Math.cos(s.yaw),n=Math.sin(s.yaw);
    const corners=[[-1,-1],[-1,1],[1,-1],[1,1]].map(([x,z])=>{
      const a=x*(s.w+.75),b=z*(s.l+.75),p=from.clone();
      p.set(s.pos.x+a*c+b*n,from.y,s.pos.z-a*n+b*c);return p;
    });
    const points=[from,stand,...corners],len=points.length;
    const clear=(a,b)=>{
      const count=Math.max(1,Math.ceil(a.distanceTo(b)/.23));
      for(let i=1;i<=count;i++)if(!clearPoint(a.clone().lerp(b,i/count),world,app))return false;
      return true;
    };
    if(!clearPoint(stand,world,app))return null;
    const dist=Array(len).fill(Infinity),prev=Array(len).fill(-1),seen=new Set();dist[0]=0;
    for(let j=0;j<len;j++){
      let k=-1;for(let i=0;i<len;i++)if(!seen.has(i)&&(k<0||dist[i]<dist[k]))k=i;
      if(k<0||!Number.isFinite(dist[k]))break;
      if(k===1){const path=[];while(k!==0){path.unshift(points[k].clone());k=prev[k];}return path;}
      seen.add(k);
      for(let i=1;i<len;i++)if(!seen.has(i)&&clear(points[k],points[i])){
        const d=dist[k]+points[k].distanceTo(points[i]);if(d<dist[i]){dist[i]=d;prev[i]=k;}
      }
    }
    return null;
  }
  function impactDamage(speed,max=210){return speed<5?0:Math.min(max,Math.round((speed-4)**2*.73));}
  function relativeImpact(v,other){if(!other)return Math.abs(v.speed||0);return Math.hypot(Math.sin(v.yaw)*v.speed-Math.sin(other.yaw||0)*(other.speed||0),Math.cos(v.yaw)*v.speed-Math.cos(other.yaw||0)*(other.speed||0));}
  root.NgabragSolidCollision=Object.freeze({shape,push,shapes,resolveHero,moveHero,roof,overlap,sweepVehicle,impactDamage,relativeImpact,clearPoint,boardingPath});
})(typeof window!=='undefined'?window:globalThis);
