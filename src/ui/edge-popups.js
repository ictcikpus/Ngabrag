/* Compact HUD notices; reserve the actual control rectangles on either edge. */
(function(root){
  'use strict';
  const ids=['society-dialog','hud-mission-wrap','hud-sky-boss','boss-hud','life-panel','context-prompt','hud-power-guide','hud-throw-item','toast-banner'];
  const by=id=>document.getElementById(id);
  function rect(node){
    if(!node || node.hidden || getComputedStyle(node).display==='none')return null;
    const r=node.getBoundingClientRect(); return r.width>0&&r.height>0?r:null;
  }
  function layout(){
    const hud=by('hud-root');if(!hud || !rect(hud))return;
    const w=window.innerWidth,h=window.innerHeight, gap=7, margin=8;
    const primary=by('hud-primary'), rail=primary?.nextElementSibling;
    const leftTop=Math.max(48,rect(primary)?.bottom||0)+gap;
    const rightTop=Math.max(48,rect(rail)?.bottom||0)+gap;
    const stick=rect(by('joystick-zone')), dock=rect(document.querySelector('.gamepad-dock'));
    const guard=rect(by('touch-btn-guard'));
    const leftBottom=Math.min(h-margin,stick?.top??h)-gap;
    const rightBottom=Math.min(h-margin,dock?.top??h,guard?.top??h)-gap;
    const width=Math.min(238,Math.floor(w*(w<600?.46:.30)));
    const lanes={left:{x:margin,y:leftTop,bottom:leftBottom},right:{x:w-margin-width,y:rightTop,bottom:rightBottom}};
    // On narrow portrait displays, the quick strip extends into the right lane.
    for(const id of ['hud-quick-actions','hud-card','minimap-canvas','mp-badge','mp-chat-toggle','hud-player-hint']){
      const r=rect(by(id));if(r && r.right>lanes.right.x && r.left<w-margin)lanes.right.y=Math.max(lanes.right.y,r.bottom+gap);
    }
    const chat=rect(by('mp-chat-panel'));if(chat){lanes.left.y=Math.max(lanes.left.y,chat.bottom+gap);}
    const options=rect(by('hud-more-panel'));if(options){lanes.right.y=Math.max(lanes.right.y,options.bottom+gap);}
    for(const id of ids){
      const el=by(id);if(!el || !rect(el))continue;
      // A notice that cannot fit is temporarily hidden, not allowed to cover controls.
      // It remains eligible again on the next layout tick.
      const isTalk=id==='society-dialog';
      el.style.setProperty('width',width+'px','important');
      el.style.setProperty('max-width',width+'px','important');
      el.style.setProperty('max-height','none','important');
      const natural=el.getBoundingClientRect().height;
      if(natural<2)continue;
      const order=id==='toast-banner'||id==='life-panel'?['left','right']:['right','left'];
      let side=order.find(k=>lanes[k].bottom-lanes[k].y>=natural);
      if(!side && isTalk)side=order.filter(k=>lanes[k].bottom-lanes[k].y>=84).sort((a,b)=>(lanes[b].bottom-lanes[b].y)-(lanes[a].bottom-lanes[a].y))[0];
      if(!side){el.style.visibility='hidden';continue;}
      const lane=lanes[side], available=lane.bottom-lane.y;
      el.style.setProperty('left',lane.x+'px','important');
      el.style.setProperty('right','auto','important');
      el.style.setProperty('top',lane.y+'px','important');
      el.style.setProperty('bottom','auto','important');
      el.style.setProperty('max-height',available+'px','important');
      el.style.visibility='visible';
      lane.y+=Math.min(natural,available)+gap;
    }
  }
  root.NgabragEdgePopups=Object.freeze({layout});
  root.addEventListener?.('resize',layout);
})(window);
