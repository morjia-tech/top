(() => {
  'use strict';
  const root=document.querySelector('#space'),dialog=document.querySelector('#space-panel'),content=document.querySelector('#panel-content'),title=document.querySelector('#panel-title'),context=document.querySelector('#panel-context');
  const motion=matchMedia('(prefers-reduced-motion: reduce)'),sections=['welcome','works','gallery','about','links','contact'];
  const palettes={ivory:{name:'アイボリー',ink:null,background:'#faf6ed'},moon:{name:'月夜',ink:[244,234,212],background:'#030916'},sage:{name:'セージ',ink:[55,76,64],background:'#e5ecdf'},rose:{name:'ローズ',ink:[92,62,66],background:'#f1e3df'},lilac:{name:'すみれ',ink:[78,67,94],background:'#e9e4f0'}};
  let palette=new URL(location.href).searchParams.get('palette')||'moon',logoBase=null;
  if(!palettes[palette])palette='moon';
  let active='',opener=null,workPage=0,workFilter='',artPage=0,artGroup='オリキャラ',selectedArt=null,artOpener='',linkPage=0,closeToken=0,closing=false,panelAnimation=null;
  let entryAnimations=[],memberEntries=[];
  function finishEntrance(){
    delete document.documentElement.dataset.entering;delete document.documentElement.dataset.logoLanded;
    document.querySelector('#arrival-bridge')?.remove();root.inert=false;clearTimeout(window.MORJIA_ENTRY_TIMER);
    entryAnimations.forEach(a=>a.cancel());entryAnimations=[];
  }
  async function enterSpace(){
    if(!document.documentElement.dataset.entering)return;
    if(motion.matches){finishEntrance();return;}
    const reveal=(node,frames,delay,duration)=>{if(!node)return;const a=node.animate(frames,{delay,duration,easing:'cubic-bezier(.2,.7,.2,1)',fill:'both'});entryAnimations.push(a);return a;};
    const bridge=document.querySelector('#arrival-bridge'),holder=document.querySelector('#arrival-mark'),mark=bridge?.querySelector('img'),logo=document.querySelector('#space-logo');
    const pop=!!(mark&&holder&&logo.dataset.ready==='true');
    if(pop){
      // 自分のロゴから登場用の絵を作り、ポン → 同じ絵を中央へ → 浮遊へつなぐ。
      const width=Math.min(innerWidth*.58,Math.max(160,Math.min(innerWidth*.28,260))),height=width*logo.height/logo.width;
      Object.assign(holder.style,{left:(innerWidth-width)/2+'px',top:(innerHeight-height)/2+'px',width:width+'px',height:height+'px'});
      mark.src=logo.toDataURL('image/png');await mark.decode().catch(()=>{});
      if(!document.documentElement.dataset.entering||motion.matches){finishEntrance();return;}
      mark.hidden=false;
      const from=holder.getBoundingClientRect(),to=logo.getBoundingClientRect();
      reveal(mark,[{opacity:0,transform:'scale(.55)'},{opacity:1,transform:'scale(1.06)',offset:.7},{opacity:1,transform:'scale(1)'}],120,240);
      reveal(bridge,[{backgroundColor:'#000'},{backgroundColor:'rgba(0,0,0,0)'}],900,900);
      reveal(document.querySelector('.arrival-shade'),[{opacity:1},{opacity:0}],900,900);
      const moving=reveal(holder,[{transform:'translate(0,0) scale(1,1)'},{transform:`translate(${to.left-from.left}px,${to.top-from.top}px) scale(${to.width/from.width},${to.height/from.height})`}],900,1000);
      moving.finished.then(()=>{
        if(!document.documentElement.dataset.entering)return;
        document.documentElement.dataset.logoLanded='true';holder.hidden=true;
      },()=>{});
    }else{
      bridge?.remove();document.documentElement.dataset.logoLanded='true';
      reveal(document.querySelector('.arrival-shade'),[{opacity:1},{opacity:0}],320,1500);
      reveal(document.querySelector('.logo-reveal'),[{opacity:0,transform:'translateY(8px) scale(.97)'},{opacity:1,transform:'translateY(0) scale(1)'}],80,1000);
    }
    document.querySelectorAll('.menu-reveal').forEach((node,i)=>reveal(node,[{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'translateY(0)'}],(pop?1500:1000)+i*140,pop?650:800));
    reveal(document.querySelector('.space-bottom'),[{opacity:0},{opacity:1}],pop?2200:1900,pop?450:600);
    await Promise.allSettled(entryAnimations.map(a=>a.finished));finishEntrance();
  }
  if(document.documentElement.dataset.entering)root.inert=true;
  addEventListener('keydown',event=>{if(event.key==='Escape'&&document.documentElement.dataset.entering)finishEntrance();});
  motion.addEventListener('change',event=>{if(event.matches)finishEntrance();});
  const data=()=>window.SITE_DATA;
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
  const add=(parent,...nodes)=>{nodes.filter(Boolean).forEach(n=>parent.append(n));return parent;};
  function safeUrl(value){if(typeof value!=='string'||!value.trim())return '';try{const u=new URL(value,location.href);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.href:'';}catch{return '';}}
  function image(value,alt,cls){const src=typeof value==='string'&&/^data:image\/(?:png|jpeg|webp|gif);base64,[\w+/=]+$/.test(value)?value:safeUrl(value);if(!src)return null;const n=el('img',undefined,cls);n.src=src;n.alt=alt||'';n.loading='lazy';n.referrerPolicy='no-referrer';n.addEventListener('error',()=>n.replaceWith(el('span','画像を表示できません。','empty')),{once:true});return n;}
  function copy(text,cls='copy'){return text?el('p',text,cls):null;}
  function button(text,click,cls='content-button'){const b=el('button',text,cls);b.type='button';b.addEventListener('click',click);return b;}
  function external(text,href,cls='content-button'){const value=safeUrl(href);if(!value)return null;const a=el('a',text,cls);a.href=value;a.target='_blank';a.rel='noopener noreferrer';return a;}
  function contentHref(route,launch=false){const address=new URL('content.html',location.href);address.searchParams.set('v','direct-open-1');if(launch)address.searchParams.set('open','1');address.hash=route;return address.href;}
  function workLaunchUrl(work){return (work.category==='GAME'?[work.testPlayUrl,work.linkUrl,work.externalUrl]:[work.linkUrl,work.externalUrl]).map(safeUrl).find(Boolean)||'';}
  function workOpenHref(work){
    const target=workLaunchUrl(work),publicGame=work.category==='GAME'&&work.requirePlayPassword===false&&safeUrl(work.testPlayUrl);
    const legacyLock=data().auth?.enabled&&work.access?.details;
    return target&&publicGame&&!legacyLock?target:contentHref('work/'+encodeURIComponent(work.id),!!target);
  }
  const compact=()=>innerHeight<520&&innerWidth>innerHeight;
  const pageSize=kind=>kind==='works'?(compact()?1:innerWidth>900?3:innerWidth>600?2:1):kind==='gallery'?(compact()?3:innerWidth>900?6:4):innerWidth>600?4:2;
  function pager(total,size,current,change){
    const count=Math.ceil(total/size);if(count<2)return null;const n=el('nav',undefined,'pager');n.setAttribute('aria-label','ページ切り替え');
    const prev=button('前へ',()=>change(current-1),''),next=button('次へ',()=>change(current+1),'');prev.disabled=current<=0;next.disabled=current>=count-1;
    prev.dataset.focusKey='page-prev';next.dataset.focusKey='page-next';
    add(n,prev,el('span',`${current+1} / ${count}`),next);return n;
  }
  function filters(values,current,change){const n=el('div',undefined,'content-toolbar');n.setAttribute('role','group');n.setAttribute('aria-label','表示する種類');for(const [value,label]of values){const b=button(label,()=>change(value),'');b.setAttribute('aria-pressed',String(value===current));b.dataset.focusKey='filter-'+value;n.append(b);}return n;}
  function empty(text){return el('p',text,'empty');}
  function welcome(){const n=el('section',undefined,'welcome-copy');add(n,copy(data().home.tagline,'content-tagline'),el('h3',data().home.title||data().site.name),copy(data().home.introduction));content.append(n);}
  function workCard(work){
    const card=el('article',undefined,'work-card'),pic=image(work.thumbnail,work.title);
    const actions=el('div',undefined,'work-actions'),fallback=workOpenHref(work);
    if(Array.isArray(work.buttons))for(const b of work.buttons){
      if(typeof b?.name!=='string'||!b.name.trim()||typeof b.url!=='string')continue;
      add(actions,external(b.name.trim(),b.url.trim()?window.MorjiaSchema.buttonUrl(b.url):fallback));
    }
    if(!actions.childElementCount)add(actions,external('作品を開く',fallback));
    const first=actions.firstElementChild,cover=external('',first.href,'work-cover');
    if(pic){cover.setAttribute('aria-label',(work.title||data().ui.noTitle)+' '+first.textContent);cover.append(pic);}
    else card.classList.add('without-image');
    const body=el('div',undefined,'work-body'),meta=el('div',undefined,'work-meta');
    if(work.category)meta.append(el('span',work.category,'work-category'));
    if(work.status){const status=el('span',work.status,'work-status');status.dataset.status=work.status;meta.append(status);}
    const heading=el('h3'),detail=external(work.title||data().ui.noTitle,contentHref('work/'+encodeURIComponent(work.id)),'work-title-link');detail.title='作品詳細を見る';heading.append(detail);
    add(body,meta,heading,copy(work.summary),actions);
    add(card,pic?cover:null,body);return card;
  }
  function works(){
    const values=[['','ALL'],...[...new Set(data().works.map(w=>w.category).filter(Boolean))].map(c=>[c,c])];
    content.append(filters(values,workFilter,value=>{workFilter=value;workPage=0;renderContent();}));
    const list=data().works.filter(w=>!workFilter||w.category===workFilter),size=pageSize('works');workPage=Math.max(0,Math.min(workPage,Math.ceil(list.length/size)-1));
    if(!list.length){content.append(empty(data().ui.emptyWorks));return;}
    const grid=el('div',undefined,'work-grid');list.slice(workPage*size,(workPage+1)*size).forEach(work=>grid.append(workCard(work)));content.append(grid);
    add(content,pager(list.length,size,workPage,p=>{workPage=p;renderContent();}));context.textContent=`${list.length}作品`;
  }
  function gallery(){
    if(selectedArt){
      const n=el('section',undefined,'gallery-large'),back=button('一覧に戻る',galleryBack);back.dataset.focusKey='gallery-back';add(n,image(selectedArt.image,selectedArt.title),copy(selectedArt.title),copy(selectedArt.comment),back);content.append(n);return;
    }
    content.append(filters([['オリキャラ','オリキャラ'],['ファンアート','ファンアート']],artGroup,group=>{artGroup=group;artPage=0;renderContent();}));
    const list=data().gallery.filter(i=>i.galleryGroup===artGroup),size=pageSize('gallery');artPage=Math.max(0,Math.min(artPage,Math.ceil(list.length/size)-1));
    if(!list.length){content.append(empty('公開中の画像はありません。'));galleryMembers();return;}
    const grid=el('div',undefined,'gallery-grid');for(const item of list.slice(artPage*size,(artPage+1)*size)){
      const b=button('',()=>{artOpener=b.dataset.focusKey;selectedArt=item;renderContent('gallery-back');},'gallery-card');b.dataset.focusKey='art-'+data().gallery.indexOf(item);b.setAttribute('aria-label',(item.title||'画像')+'を拡大');add(b,image(item.image,item.title),item.title?el('strong',item.title):null);grid.append(b);
    }content.append(grid);add(content,pager(list.length,size,artPage,p=>{artPage=p;renderContent();}));context.textContent=artGroup;galleryMembers();
  }
  function galleryMembers(){
    const entries=memberEntries.filter(entry=>entry.placement==='gallery');if(!entries.length)return;
    const area=el('section',undefined,'gallery-members');area.append(el('h3','限定ギャラリー'));
    for(const entry of entries)add(area,external(entry.label||'限定コンテンツ',contentHref('members/'+encodeURIComponent(entry.id))));
    content.append(area);
  }
  function about(){
    const n=el('section',undefined,'profile'),body=el('div');add(n,image(data().about.image,data().about.imageAlt||data().about.name));add(body,data().about.name?el('h3',data().about.name):null,copy(data().about.biography));
    if(data().about.skills.length){const list=el('ul',undefined,'skills');data().about.skills.forEach(s=>list.append(el('li',s)));body.append(list);}n.append(body);content.append(n);
  }
  function links(){
    const list=data().links.items.filter(item=>safeUrl(item.url)),size=pageSize('links');linkPage=Math.max(0,Math.min(linkPage,Math.ceil(list.length/size)-1));
    if(!list.length){content.append(empty(data().ui.emptyLinks));return;}
    const grid=el('div',undefined,'links-grid');for(const item of list.slice(linkPage*size,(linkPage+1)*size)){const a=external('',item.url,'link-card');add(a,el('strong',item.name||item.url),copy(item.description));grid.append(a);}content.append(grid);add(content,pager(list.length,size,linkPage,p=>{linkPage=p;renderContent();}));
  }
  function contact(){
    const n=el('section',undefined,'contact-copy');add(n,copy(data().contact.message));
    add(n,external(data().ui.form,data().contact.formUrl));content.append(n);
    if(data().contact.formEnabled!==false&&window.MorjiaContact)void window.MorjiaContact.mount(n);else if(!data().contact.formUrl)n.append(empty(data().ui.emptyContact));
  }
  function galleryBack(){selectedArt=null;renderContent(artOpener);}
  function renderContent(focusKey){
    if(!active)return;
    const hadFocus=content.contains(document.activeElement);
    const key=focusKey||(hadFocus?document.activeElement.dataset.focusKey:'');
    content.replaceChildren();context.textContent='';content.scrollTop=0;
    title.textContent=data().navigation[active==='welcome'?'home':active];dialog.dataset.page=active;
    dialog.classList.toggle('has-work-images',active==='works'&&data().works.some(w=>(!workFilter||w.category===workFilter)&&w.thumbnail));
    ({welcome,works,gallery,about,links,contact})[active]();
    if(dialog.open&&(key||hadFocus)){
      const target=[...content.querySelectorAll('[data-focus-key]')].find(n=>n.dataset.focusKey===key&&!n.disabled)
        ||(key?.startsWith('page-')?content.querySelector('.pager button:not(:disabled)'):null)
        ||content.querySelector('button:not(:disabled),a[href]')||document.querySelector('#panel-x');
      target.focus({preventScroll:true});
    }
  }
  function setExpanded(){document.querySelectorAll('.floating-menu,.logo-home').forEach(a=>{a.setAttribute('aria-expanded',String(a.hash==='#'+active));a.setAttribute('aria-controls','space-panel');});}
  function cancelPanelMotion(){
    const style=getComputedStyle(dialog),frame={opacity:style.opacity,transform:style.transform,filter:style.filter};
    panelAnimation?.cancel();panelAnimation=null;return frame;
  }
  function panelOrigin(){

    const r=(opener?.querySelector('.menu-title')||opener||root).getBoundingClientRect();
    const x=r.left+r.width/2-innerWidth/2,y=r.top+r.height/2-innerHeight/2;
    return {opacity:0,transform:'translate('+x+'px,'+y+'px) scale(.065)',filter:'none'};
  }
  function animatePanel(frames,duration){
    const animation=dialog.animate(frames,{duration,easing:closing?'cubic-bezier(.5,0,.78,.44)':'cubic-bezier(.22,.7,.23,1)',fill:'both'});panelAnimation=animation;
    animation.finished.then(()=>{if(panelAnimation===animation){animation.cancel();panelAnimation=null;}},()=>{});return animation;
  }
  function openPanel(page){
    finishEntrance();const interrupted=dialog.open&&closing,prior=cancelPanelMotion();
    closeToken++;closing=false;dialog.classList.remove('is-closing');active=page;selectedArt=null;
    opener=page==='welcome'?document.querySelector('#logo-home'):document.querySelector(`.floating-menu[data-page="${page}"]`);
    renderContent();setExpanded();
    if(!dialog.open){
      root.classList.add('is-panel-open');dialog.showModal();
      if(!motion.matches)animatePanel([panelOrigin(),{opacity:1,transform:'translate(0,0) scale(1)',filter:'none'}],650);
      document.querySelector('#panel-x').focus({preventScroll:true});
    }else if(interrupted&&!motion.matches)animatePanel([prior,{opacity:1,transform:'translate(0,0) scale(1)',filter:'none'}],240);
  }
  async function closePanel(updateHash=true){
    if(!dialog.open||closing)return;closing=true;const token=++closeToken;
    const prior=cancelPanelMotion();dialog.classList.add('is-closing');
    if(!motion.matches)await animatePanel([prior,panelOrigin()],365).finished.catch(()=>{});
    if(token!==closeToken)return;dialog.close();dialog.classList.remove('is-closing');root.classList.remove('is-panel-open');closing=false;active='';selectedArt=null;setExpanded();
    if(updateHash){const address=new URL(location.href);address.hash='home';history.replaceState(null,'',address);}
    opener?.focus({preventScroll:true});
  }
  function route(){
    const page=location.hash.slice(1);
    if(/^(?:work|play|members)\//.test(page)){
      const destination=new URL('content.html',location.href);destination.search=location.search;destination.searchParams.set('v','content-night-1');destination.hash=location.hash;location.replace(destination.href);return;
    }
    if(sections.includes(page))openPanel(page);else closePanel(false);
  }
  document.querySelector('#panel-x').addEventListener('click',()=>closePanel());document.querySelector('#panel-close').addEventListener('click',()=>closePanel());
  dialog.addEventListener('cancel',event=>{event.preventDefault();if(selectedArt)galleryBack();else closePanel();});
  dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closePanel();});
  const logo=document.querySelector('#space-logo');let logoSource='',logoEpoch=0,colorizeLogo=true;
  let resolveLogo;const logoReady=new Promise(resolve=>{resolveLogo=resolve;});
  const brandLink=document.querySelector('#logo-home');
  let overLogo=false;
  brandLink.addEventListener('pointerenter',e=>{overLogo=e.pointerType!=='touch';paintLogo()});
  for(const event of ['pointerleave','pointercancel'])brandLink.addEventListener(event,()=>{overLogo=false;paintLogo()});
  for(const event of ['focus','blur','pointerdown','pointerup'])brandLink.addEventListener(event,()=>requestAnimationFrame(paintLogo));
  new MutationObserver(paintLogo).observe(brandLink,{attributes:true,attributeFilter:['class']});
  function paintLogo(){
    const gold=palette==='moon'&&(overLogo||brandLink.matches(':focus-visible,:active,.pop'));
    if(!logoBase)return;const pixels=new ImageData(new Uint8ClampedArray(logoBase.data),logoBase.width,logoBase.height),ink=gold?[255,223,153]:palettes[palette].ink;
    if(ink&&colorizeLogo)for(let i=0;i<pixels.data.length;i+=4){pixels.data[i]=ink[0];pixels.data[i+1]=ink[1];pixels.data[i+2]=ink[2];}
    logo.getContext('2d').putImageData(pixels,0,0);
  }
  function applyPalette(value,updateUrl=false){
    palette=palettes[value]?value:'moon';document.documentElement.dataset.palette=palette;
    document.querySelector('meta[name="theme-color"]').content=palettes[palette].background;paintLogo();
    if(updateUrl){const address=new URL(location.href);address.searchParams.set('palette',palette);history.replaceState(null,'',address);}
  }
  function loadBrandLogo(){
    const custom=!!data().site.logo,value=data().site.logo||data().home.banner||'assets/morjia_banner_transparent.png';
    const url=/^data:image\/(png|jpeg|webp|gif);base64,[\w+/=]+$/.test(value)?value:safeUrl(value);
    if(!url||url===logoSource)return;logoSource=url;const epoch=++logoEpoch,source=new Image();source.crossOrigin='anonymous';
    source.onload=()=>{if(epoch!==logoEpoch)return;try{
      const work=document.createElement('canvas');work.width=logo.width;work.height=logo.height;const c=work.getContext('2d');
      if(custom){const scale=Math.min(work.width/source.width,work.height/source.height);c.drawImage(source,(work.width-source.width*scale)/2,(work.height-source.height*scale)/2,source.width*scale,source.height*scale);}
      else c.drawImage(source,Math.round(source.width*.38),0,Math.round(source.width*.23),source.height,0,0,work.width,work.height);
      const pixels=c.getImageData(0,0,work.width,work.height),p=pixels.data;
      if(!custom)for(let i=0;i<p.length;i+=4){const ink=Math.max(0,Math.min(1,(170-p[i]*.2126-p[i+1]*.7152-p[i+2]*.0722)/90));p[i+3]*=ink;}
      colorizeLogo=!custom;logoBase=pixels;paintLogo();logo.dataset.ready='true';resolveLogo();
    }catch{resolveLogo();}};source.onerror=()=>resolveLogo();source.src=url;
  }
  function updateBrand(){
    document.querySelector('#space-footer').textContent=data().site.footer;
    document.querySelector('h1').textContent=data().site.name;logo.setAttribute('aria-label',data().site.name);document.title=data().site.name;
    document.querySelector('meta[name="description"]').content=data().site.description||'';
    loadBrandLogo();
    const favicon=data().site.favicon;if(favicon){const url=/^data:image\/(png|jpeg|webp|gif);base64,[\w+/=]+$/.test(favicon)?favicon:safeUrl(favicon);if(url){let link=document.querySelector('link[rel="icon"]');if(!link){link=el('link');link.rel='icon';document.head.append(link);}link.href=url;}}
    document.querySelectorAll('[data-page]').forEach(a=>{const label=a.querySelector('.menu-title');if(label)label.textContent=data().navigation[a.dataset.page];});if(active)renderContent();
  }
  let resizeTimer;addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(active&&active!=='contact')renderContent();},100);});
  addEventListener('hashchange',route);addEventListener('morjia-content-updated',updateBrand);applyPalette(palette);updateBrand();route();window.SITE_READY.then(updateBrand);
  addEventListener('popstate',()=>applyPalette(new URL(location.href).searchParams.get('palette')||'moon'));
  if(document.documentElement.dataset.entering)Promise.race([Promise.allSettled([logoReady,document.fonts.ready]),new Promise(resolve=>setTimeout(resolve,1000))]).then(enterSpace);
  window.MorjiaMembers.call({action:'catalog'},{authenticated:false}).then(result=>{
    memberEntries=(Array.isArray(result.entries)?result.entries:[]).filter(entry=>typeof entry.id==='string');
    if(active==='gallery'&&!selectedArt)renderContent();
  }).catch(()=>{});
})();
