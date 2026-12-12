/* NGABRAG Survival Life: game-time-only needs, no offline drain or lethal penalties. */
(function(root) {
  'use strict';
  const clamp = (n, lo=0, hi=100) => Math.max(lo, Math.min(hi,n));
  const finite = (n, fallback=100) => typeof n === 'number' && Number.isFinite(n) ? clamp(n) : fallback;
  const restore = raw => ({ satiety: finite(raw?.satiety), hydration: finite(raw?.hydration), rest: finite(raw?.rest) });
  const nutrition = Object.freeze({
    food_warteg:[48,8], food_esteh:[0,38], food_sate:[58,0], food_bakso:[40,16],
    food_cilok:[18,0], food_sate_taichan:[43,0], food_kelapa:[8,52], food_gorengan:[20,0],
    food_martabak:[42,0], food_kopi:[0,12], food_kopi_susu:[6,20], food_protein:[18,30], food_air:[0,58]
  });
  function effects(item) {
    if (item?.category !== 'food') return [0,0];
    return nutrition[item.id] || (item.consumeType === 'drink' ? [0,25] : [25,0]);
  }
  function description(item) {
    const [food, water] = effects(item);
    return [food ? `Kenyang +${food}` : '', water ? `Hidrasi +${water}` : ''].filter(Boolean).join(' · ');
  }
  function consume(state,item) {
    const [food,water] = effects(item);
    if (!food && !water) return;
    const n = state.survival || (state.survival = restore());
    n.satiety = clamp(n.satiety + food);
    n.hydration = clamp(n.hydration + water);
  }
  function staminaFactor(n) {
    if (!n) return 1;
    const lowest = Math.min(finite(n.satiety),finite(n.hydration),finite(n.rest));
    return lowest >= 35 ? 1 : 0.6 + 0.4 * lowest / 35;
  }
  function advance(n,dt,{effort=0,resting=false,nap=false,hot=false}={}) {
    if (!Number.isFinite(dt) || dt<=0) return;
    dt = Math.min(dt, 0.25); // prevent frame/resume spikes
    effort=clamp(Number(effort)||0,0,1);
    n.satiety=clamp(n.satiety-dt*(0.035+0.06*effort));
    n.hydration=clamp(n.hydration-dt*(0.05+0.11*effort+(hot?0.012:0)));
    n.rest=clamp(n.rest+dt*(nap?2.4:resting?0.45:-(0.025+0.065*effort)));
  }
  function warning(n) {
    if (!n) return null;
    const choices=[['satiety','Hero lapar','Buka Ransel dan makan.'],['hydration','Hero haus','Minum bekal atau beli air mineral.'],['rest','Hero lelah','Duduk di bangku taman untuk pulih.']];
    const [key,title,action]=choices.reduce((a,b)=>n[b[0]]<n[a[0]]?b:a);
    return n[key]<35?{key,title,action}:null;
  }
  class Survival {
    constructor(app,state) { this.app=app;this.state=state;state.survival=restore(state.survival); }
    update(dt) {
      const a=this.app,g=this.state;
      if (!g.started || g.paused || a.manualPause || a.recovery?.active || a.learningArena?.active || a.forest?.chapterScene || a.sky?.carrying) return;
      const act=a.life?.heroAct, input=a.input, hero=a.hero;
      const seated=act?.type==='sit'&&!act.playing&&!g.inVehicle&&!a.power?.flying;
      const danger=seated && (a.missions?.stars>0 || a.forest?.active || a.forest?.cityRampage || a.sky?.inArena ||
        (a.citizens?.list || []).some(c=>c.hostile>0&&!c.atHome&&!c.offShift&&Math.hypot(c.pos.x-hero.pos.x,c.pos.z-hero.pos.z)<23));
      const sitting=seated&&!danger;
      // Remain seated for 8 seconds, then doze automatically; movement or guitar ends the nap.
      if (act?.type==='sit') act.quietRest=sitting? (act.quietRest||0)+dt:0;
      const nap=sitting && act.quietRest>=8 && g.survival.rest<99.9;
      const move=Math.hypot(input?.moveX||0,input?.moveY||0);
      const exercise=['bench','treadmill','rope','swim'].includes(act?.type)&&!act?.resting;
      const effort=sitting?0:exercise||a.power?.flying||hero.attackTimer>0?1:g.inVehicle?0:move>0.15?(input?.sprint&&g.nitro>2?1:0.3):0;
      advance(g.survival,dt,{effort,resting:sitting,nap,hot:g.clock>=11&&g.clock<=15&&(a.weather?.level||0)<0.3&&!g.currentBuilding});
      if (act?.type==='sit') act.survivalNap=nap;
    }
  }
  root.NgabragSurvival=Object.freeze({restore,effects,description,consume,staminaFactor,advance,warning,Survival});
})(window);
