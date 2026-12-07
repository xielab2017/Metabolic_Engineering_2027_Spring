// Input and output sides are illustrative. The field model has one product pool.
const specimen='./assets/exhibits/outlet.webp';
const regions=[
  {name:['胞质侧','Cytoplasmic side'],at:[21,85],
    note:['细胞内已经形成的产品，可以在这里积累。比较两次取样时，要注明取样区域、体积和时刻。','Product formed inside the cell can accumulate here. Record the sampled compartment, volume and time before comparing two samples.']},
  {name:['膜内通路','Membrane passage'],at:[47,53],
    note:['这里观察的是跨膜过程。要报告净转运速率，需要一段时间内跨过边界的净物质量。仅凭某一时刻的库存，无法得到这个速率。','Net transport rate requires the net amount crossing this boundary over a time interval. A pool measured at a single instant cannot supply that rate.']},
  {name:['胞外侧','Extracellular side'],at:[77,15],
    note:['胞外滴度要由胞外样品确定。工厂账本只计算一个产品碳池，因此不能单凭它断定有多少产品已经离开细胞。','Extracellular titer requires an extracellular sample. The factory tracks one product carbon pool, which cannot establish how much product has left the cell.']}
];
export function mountMembraneLens(host,lang){
  if(!host)return;
  const ix=lang==='en'?1:0,t=(zh,en)=>ix?en:zh;
  const button=document.createElement('button');
  button.type='button';button.className='membrane-preview';button.dataset.openMembrane='';
  button.innerHTML=`<img src="${specimen}" alt="" loading="lazy"><span>${t('细看膜剖面','Inspect membrane section')} <i aria-hidden="true">↗</i></span>`;
  host.replaceChildren(button);
  button.onclick=()=>{
    const dialog=document.createElement('dialog');dialog.className='membrane-dialog';dialog.setAttribute('aria-labelledby','membrane-title');
    dialog.innerHTML=`<header><div><small>${t('赖氨酸案例 · 通用转运示意','Lysine case · conceptual transport model')}</small><h2 id="membrane-title">${t('跨过这层膜，测量就变了','What changes across the membrane?')}</h2></div><button type="button" data-lens-close>${t('关闭','Close')} ×</button></header>
      <div class="membrane-image"><div class="membrane-plane"><img src="${specimen}" alt="${t('概念插图，上方为胞外侧，中间为脂质双层与转运蛋白，下方为胞质侧。','Concept illustration. Extracellular space above, a lipid bilayer and transporter in the middle, and cytoplasm below.')}">
      ${regions.map((r,i)=>`<button type="button" data-lens-point="${i}" aria-label="${r.name[ix]}" aria-pressed="false" style="left:${r.at[0]}%;top:${r.at[1]}%">${i+1}</button>`).join('')}</div><button type="button" data-lens-zoom aria-pressed="false"></button></div>
      <nav aria-label="${t('选择观察位置','Choose an observation site')}">${regions.map((r,i)=>`<button type="button" data-lens-site="${i}" aria-pressed="false">${i+1} · ${r.name[ix]}</button>`).join('')}</nav>
      <div class="membrane-detail" aria-live="polite"><strong data-lens-name></strong><p data-lens-note></p></div>
      <p class="membrane-credit">${t('AI 生成的通用结构示意。三个标记用于比较观测位置。图中构象为教学示意。','AI-generated teaching illustration of three observation sites. The structure is schematic and uses no atomic coordinates from a specific transporter.')}</p>`;
    document.body.append(dialog);
    let selected=1,zoomed=false;
    function paintZoom(){
      const region=regions[selected],plane=dialog.querySelector('.membrane-plane');
      plane.style.transformOrigin=region.at.map(n=>n+'%').join(' ');
      plane.dataset.zoomed=String(zoomed);
      const zoom=dialog.querySelector('[data-lens-zoom]');
      zoom.textContent=zoomed?t('回到全图 · 1×','Full section · 1×'):t('放大此处 · 2×','Inspect site · 2×');
      zoom.setAttribute('aria-pressed',String(zoomed));
    }
    function select(index){
      selected=index;paintZoom();
      for(const node of dialog.querySelectorAll('[data-lens-site],[data-lens-point]'))node.setAttribute('aria-pressed',String(Number(node.dataset.lensSite??node.dataset.lensPoint)===index));
      dialog.querySelector('[data-lens-name]').textContent=regions[index].name[ix];
      dialog.querySelector('[data-lens-note]').textContent=regions[index].note[ix];
    }
    dialog.onclick=e=>{
      if(e.target.closest('[data-lens-close]'))return dialog.close();
      if(e.target.closest('[data-lens-zoom]')){zoomed=!zoomed;paintZoom();return;}
      const target=e.target.closest('[data-lens-site],[data-lens-point]');
      if(target)select(Number(target.dataset.lensSite??target.dataset.lensPoint));
    };
    dialog.addEventListener('close',()=>{dialog.remove();if(button.isConnected)button.focus({preventScroll:true});},{once:true});
    select(1);dialog.showModal();
  };
}
