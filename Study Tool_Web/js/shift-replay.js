// Each serial 1 L batch delivers its full product mass at harvest.
export function mountShiftReplay(host, {lang, queue, batches, order}) {
  const t = (zh,en) => lang === 'en' ? en : zh;
  const events = [];
  let finish = 0, sum = 0;
  for (const key of queue) {
    const batch = batches[key];
    if (!batch || !(batch.hours > 0) || !Number.isFinite(batch.product)) throw new Error('Invalid replay batch');
    finish += batch.hours;
    sum += batch.product;
    events.push({key, end:finish, amount:batch.product, total:sum});
  }
  const horizon = Math.max(finish, order.hours, 1);
  const maxMass = Math.max(sum, order.product, 1);
  const marks = [...new Set([0, ...events.map(e=>e.end), order.hours, horizon])].sort((a,b)=>a-b);
  const root = document.createElement('section');
  root.className = 'shift-replay';
  root.dataset.shiftReplay = '';
  root.setAttribute('aria-label',t('时序交付回放','Delivery replay'));
  root.innerHTML = `
    <div class="srp-head"><h4>${t('交付回放','Delivery replay')}</h4>
      <button type="button" data-replay-play aria-pressed="false"></button>
    </div>
    <dl class="srp-meters">
      <div><dt>${t('当前时刻','Reactor clock')}</dt><dd data-replay-clock></dd></div>
      <div><dt>${t('已交付','Delivered')}</dt><dd data-replay-delivered></dd></div>
      <div><dt>${t('下一次出料','Next harvest')}</dt><dd data-replay-next></dd></div>
    </dl>
    <div class="srp-legend"><span>${t('已交付','Delivered')}</span><span>${t('后续排班','Scheduled')}</span>
      <small>${t('目标','Target')} ${order.product} g</small><small>${t('截止','Due')} ${order.hours} h</small></div>
    <div class="srp-plot">
      <svg aria-hidden="true" viewBox="0 0 1000 120" preserveAspectRatio="none">
        <g class="srp-grid"><path d="M0 33H1000 M0 60H1000 M0 87H1000 M0 113H1000"/></g>
        <path class="srp-target-line"/><path class="srp-due-line"/>
        <path class="srp-forecast"/><path class="srp-area"/><path class="srp-actual"/>
        <path class="srp-clock-line"/>
      </svg>
      <i class="srp-marker"></i>
    </div>
    <label class="srp-slider"><span class="sr-only">${t('拖动回放时间（小时）','Scrub replay time in hours')}</span>
      <input type="range" min="0" max="${horizon}" step="1" value="0" data-replay-time></label>
    <div class="srp-axis"><span>0 h</span><span>${horizon} h</span></div>
    <div class="srp-jumps" role="group" aria-label="${t('跳至批次出料或截止时刻','Jump to a harvest or deadline')}"></div>
    <p data-replay-status role="status" aria-live="polite"></p>`;
  host.replaceChildren(root);
  const get = selector=>root.querySelector(selector);
  const plot=get('.srp-plot'), play=get('[data-replay-play]'), slider=get('[data-replay-time]');
  const controller=new AbortController();
  const on=(node,event,fn)=>node.addEventListener(event,fn,{signal:controller.signal});
  const query=window.matchMedia('(prefers-reduced-motion: reduce)');
  const label=(el,txt)=>{if(el.textContent!==txt)el.textContent=txt;};
  const path=(cls,d)=>get(cls).setAttribute('d',d);
  const x=time=>12+976*time/horizon, y=mass=>113-104*mass/maxMass;
  const staircase=(until)=>{
    let line=`M${x(0)} ${y(0)}`;
    for(const event of events){
      if(event.end>until)break;
      line+=`H${x(event.end)}V${y(event.total)}`;
    }
    return line+'H'+x(until);
  };
  path('.srp-target-line',`M0 ${y(order.product)}H1000`);
  path('.srp-due-line',`M${x(order.hours)} 0V120`);
  path('.srp-forecast',staircase(horizon));
  let time=0, running=false, animation=0, startWall=0, startTime=0, reducedIndex=0;
  const jumpButtons=[];
  function addJump(at,caption,isDeadline=false){
    const btn=document.createElement('button');
    btn.type='button';
    if(isDeadline)btn.dataset.replayDeadline='';
    else btn.dataset.replayNode=String(at);
    btn.textContent=caption;
    btn.setAttribute('aria-label',caption);
    btn.disabled=!events.length;
    on(btn,'click',()=>{stop();display(at);paintPlay();});
    get('.srp-jumps').append(btn);jumpButtons.push({at,btn});
  }
  events.forEach((event,i)=>addJump(event.end,t(`第${i+1}批 ${event.key} · ${event.end} h`,`${i+1}. Batch ${event.key} · ${event.end} h`)));
  addJump(order.hours,t('交货截止','Deadline')+' · '+order.hours+' h',true);
  function display(value){
    time=Math.max(0,Math.min(horizon,Math.round(value)));
    const next=events.find(event=>event.end>time);
    const crossed=events.filter(event=>event.end<=time);
    const last=crossed.at(-1);
    const mass=last?.total||0;
    const clock=time+' h', delivered=mass+' g';
    label(get('[data-replay-clock]'),clock);
    label(get('[data-replay-delivered]'),delivered);
    label(get('[data-replay-next]'),next ? next.key+' · '+next.end+' h' : events.length ? t('已收完','Complete') : '—');
    let message=!events.length ? t('排入一个批次，即可拖动时间查看出料。','Schedule a batch to scrub through its delivery.') :
      last?.end===time ? t(`第 ${crossed.length} 批 ${last.key} 完成，交付 ${last.amount} g。`,`Batch ${crossed.length} (${last.key}) harvested. ${last.amount} g delivered.`) :
      next ? t(`第 ${crossed.length+1} 批 ${next.key} 占用反应器，距出料还有 ${next.end-time} h。`,`Batch ${crossed.length+1} (${next.key}) occupies the reactor. ${next.end-time} h until harvest.`) :
      t('全部排定批次已出料，反应器空闲。','All scheduled batches have been harvested. The reactor is idle.');
    if(events.length && time===order.hours){
      const gap=order.product-mass;
      message+=gap>0 ? t(`截至此刻，距订单数量还差 ${gap} g。`,` The order is ${gap} g short at the deadline.`) :
        t('截至此刻，交付量已达到订单数量。',' The delivered mass meets the quantity due at the deadline.');
    }
    label(get('[data-replay-status]'),message);
    slider.value=time;
    slider.setAttribute('aria-valuetext',t(`${clock}，累计交付 ${delivered}`,`${clock}, delivered ${delivered}`));
    const line=staircase(time);
    path('.srp-actual',line);path('.srp-area',line+`V${y(0)}H${x(0)}Z`);
    path('.srp-clock-line',`M${x(time)} 0V120`);
    const marker=get('.srp-marker');
    marker.style.left=x(time)/10+'%';marker.style.top=y(mass)/1.2+'%';
    jumpButtons.forEach(({at,btn})=>btn.setAttribute('aria-pressed',String(at===time)));
  }
  function paintPlay(){
    play.setAttribute('aria-pressed',String(running));
    get('[data-replay-status]').setAttribute('aria-live',running?'off':'polite');
    label(play,running?t('暂停','Pause'):time===horizon?t('重放','Replay'):t('播放','Play'));
  }
  function stop(){
    running=false; cancelAnimationFrame(animation);paintPlay();
  }
  function tick(now){
    if(!running)return;
    const elapsed=now-startWall;
    if(query.matches){
      const steps=Math.floor(elapsed/1200);
      if(steps>0){display(marks[Math.min(marks.length-1,reducedIndex+steps-1)]);}
    }else{
      const duration=Math.max(7000,Math.min(22000,events.length*2800));
      const next=Math.min(horizon,startTime+Math.floor(elapsed*horizon/duration));
      if(time!==next)display(next);
    }
    if(time>=horizon){stop();return;}
    animation=requestAnimationFrame(tick);
  }
  on(play,'click',()=>{
    if(running){stop();return;}
    if(time>=horizon)display(0);
    startTime=time; startWall=performance.now(); reducedIndex=marks.findIndex(at=>at>time);
    running=true;paintPlay();animation=requestAnimationFrame(tick);
  });
  on(slider,'input',()=>{stop();display(Number(slider.value));paintPlay();});
  let pointer=null;
  function scrub(event){
    const bounds=plot.getBoundingClientRect();
    const normalized=(event.clientX-bounds.left)/bounds.width;
    display((normalized-.012)/.976*horizon);
    paintPlay();
  }
  on(plot,'pointerdown',event=>{
    if(!events.length||event.button!==0||!event.isPrimary)return;
    stop();pointer=event.pointerId;plot.setPointerCapture(pointer);scrub(event);
  });
  on(plot,'pointermove',event=>{if(pointer===event.pointerId)scrub(event);});
  on(plot,'lostpointercapture',()=>{pointer=null;});
  on(document,'visibilitychange',()=>{if(document.hidden)stop();});
  on(query,'change',stop);
  play.disabled=slider.disabled=!events.length;
  root.classList.toggle('srp-empty',!events.length);
  display(0);paintPlay();
  return ()=>{stop();controller.abort();root.remove();};
}
