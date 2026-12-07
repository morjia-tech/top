(() => {
  'use strict';
  const root=document.querySelector('#space'),dialog=document.querySelector('#space-panel'),content=document.querySelector('#panel-content'),title=document.querySelector('#panel-title'),context=document.querySelector('#panel-context');
  const motion=matchMedia('(prefers-reduced-motion: reduce)'),sections=['welcome','works','gallery','about','links','contact'];
  const palettes={ivory:{name:'アイボリー',ink:null,background:'#faf6ed'},moon:{name:'月夜',ink:[244,234,212],background:'#101f39'},sage:{name:'セージ',ink:[55,76,64],background:'#e5ecdf'},rose:{name:'ローズ',ink:[92,62,66],background:'#f1e3df'},lilac:{name:'すみれ',ink:[78,67,94],background:'#e9e4f0'}};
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
      reveal(document.querySelector('#logo-tagline'),[{opacity:0},{opacity:1}],1700,600);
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
  function safeUrl(value){if(typeof value!=='string'||!value.trim())return '';try{const u=new URL(value,location.href);return ['http:','https:'].includes(u.protocol)?u.href:'';}catch{return '';}}
  function image(value,alt,cls){const src=typeof value==='string'&&/^data:image\/(?:png|jpeg|webp|gif);base64,[\w+/=]+$/.test(value)?value:safeUrl(value);if(!src)return null;const n=el('img',undefined,cls);n.src=src;n.alt=alt||'';n.loading='lazy';n.referrerPolicy='no-referrer';n.addEventListener('error',()=>n.replaceWith(el('span','画像を表示できません。','empty')),{once:true});return n;}
  function copy(text,cls='copy'){return text?el('p',text,cls):null;}
  function button(text,click,cls='content-button'){const b=el('button',text,cls);b.type='button';b.addEventListener('click',click);return b;}
  function external(text,href,cls='content-button'){const value=safeUrl(href);if(!value)return null;const a=el('a',text,cls);a.href=value;a.target='_blank';a.rel='noopener noreferrer';return a;}
  function contentHref(route){const address=new URL('content.html',location.href);address.hash=route;return address.href;}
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
    const card=el('article',undefined,'work-card'),cover=el('div',undefined,'work-cover'),pic=image(work.thumbnail,work.title);
    if(pic)cover.append(pic);else card.classList.add('without-image');
    const body=el('div',undefined,'work-body'),meta=el('div',undefined,'work-meta');
    if(work.category)meta.append(el('span',work.category,'work-category'));
    if(work.status){const status=el('span',work.status,'work-status');status.dataset.status=work.status;meta.append(status);}
    add(body,meta,el('h3',work.title||data().ui.noTitle),copy(work.summary),external('作品を開く',contentHref('work/'+encodeURIComponent(work.id))));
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
    if(data().contact.email){const a=el('a',data().contact.email,'contact-email');a.href='mailto:'+encodeURIComponent(data().contact.email);n.append(a);}
    add(n,external(data().ui.form,data().contact.formUrl));if(!data().contact.email&&!data().contact.formUrl)n.append(empty(data().ui.emptyContact));content.append(n);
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
    const style=getComputedStyle(dialog),frame={opacity:style.opacity,transform:style.transform};
    panelAnimation?.cancel();panelAnimation=null;return frame;
  }
  function panelOrigin(){
    const from=opener?.getBoundingClientRect(),to=dialog.getBoundingClientRect();
    if(!from||!from.width||!from.height)return {opacity:0,transform:'scale(.94)'};
    const dx=from.x+from.width/2-to.x-to.width/2,dy=from.y+from.height/2-to.y-to.height/2;
    const scale=Math.max(.08,Math.min(.24,from.width/to.width,from.height/to.height));
    return {opacity:0,transform:`translate(${dx}px,${dy}px) scale(${scale})`};
  }
  function animatePanel(frames,duration){
    const animation=dialog.animate(frames,{duration,easing:'cubic-bezier(.2,.75,.2,1)',fill:'both'});panelAnimation=animation;
    animation.finished.then(()=>{if(panelAnimation===animation){animation.cancel();panelAnimation=null;}},()=>{});return animation;
  }
  function openPanel(page){
    finishEntrance();const interrupted=dialog.open&&closing,prior=cancelPanelMotion();
    closeToken++;closing=false;active=page;selectedArt=null;
    opener=page==='welcome'?document.querySelector('#logo-home'):document.querySelector(`.floating-menu[data-page="${page}"]`);
    renderContent();setExpanded();
    if(!dialog.open){
      root.classList.add('is-panel-open');dialog.showModal();
      if(!motion.matches)animatePanel([panelOrigin(),{opacity:1,transform:'translate(0,0) scale(1)'}],560);
      document.querySelector('#panel-x').focus({preventScroll:true});
    }else if(interrupted&&!motion.matches)animatePanel([prior,{opacity:1,transform:'translate(0,0) scale(1)'}],240);
  }
  async function closePanel(updateHash=true){
    if(!dialog.open||closing)return;closing=true;const token=++closeToken;
    const prior=cancelPanelMotion();
    if(!motion.matches)await animatePanel([prior,panelOrigin()],380).finished.catch(()=>{});
    if(token!==closeToken)return;dialog.close();root.classList.remove('is-panel-open');closing=false;active='';selectedArt=null;setExpanded();
    if(updateHash){const address=new URL(location.href);address.hash='home';history.replaceState(null,'',address);}
    opener?.focus({preventScroll:true});
  }
  function route(){
    const page=location.hash.slice(1);
    if(/^(?:work|play|members)\//.test(page)){
      const destination=new URL('content.html',location.href);destination.search=location.search;destination.hash=location.hash;location.replace(destination.href);return;
    }
    if(sections.includes(page))openPanel(page);else closePanel(false);
  }
  document.querySelector('#panel-x').addEventListener('click',()=>closePanel());document.querySelector('#panel-close').addEventListener('click',()=>closePanel());
  dialog.addEventListener('cancel',event=>{event.preventDefault();if(selectedArt)galleryBack();else closePanel();});
  dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closePanel();});
  const logo=document.querySelector('#space-logo'),source=new Image();
  let resolveLogo;const logoReady=new Promise(resolve=>{resolveLogo=resolve;});
  function paintLogo(){
    if(!logoBase)return;const pixels=new ImageData(new Uint8ClampedArray(logoBase.data),logoBase.width,logoBase.height),ink=palettes[palette].ink;
    if(ink)for(let i=0;i<pixels.data.length;i+=4){pixels.data[i]=ink[0];pixels.data[i+1]=ink[1];pixels.data[i+2]=ink[2];}
    logo.getContext('2d').putImageData(pixels,0,0);
  }
  function applyPalette(value,updateUrl=false){
    palette=palettes[value]?value:'moon';document.documentElement.dataset.palette=palette;
    document.querySelector('meta[name="theme-color"]').content=palettes[palette].background;paintLogo();
    if(updateUrl){const address=new URL(location.href);address.searchParams.set('palette',palette);history.replaceState(null,'',address);}
  }
  source.onload=()=>{
    const c=logo.getContext('2d');c.drawImage(source,Math.round(source.width*.38),0,Math.round(source.width*.23),source.height,0,0,logo.width,logo.height);
    const pixels=c.getImageData(0,0,logo.width,logo.height),p=pixels.data;
    for(let i=0;i<p.length;i+=4){const ink=Math.max(0,Math.min(1,(170-p[i]*.2126-p[i+1]*.7152-p[i+2]*.0722)/90));p[i+3]*=ink;}
    logoBase=pixels;paintLogo();logo.dataset.ready='true';resolveLogo();
  };source.onerror=()=>resolveLogo();source.src='assets/morjia_banner_transparent.png';
  const specks=[[11,17],[17,35],[8,72],[23,85],[39,13],[49,22],[65,9],[86,18],[92,39],[88,79],[71,88],[57,94],[32,69],[72,71],[5,45],[95,61],[43,86],[61,34]];
  specks.forEach(([x,y],i)=>{const n=el('i');n.style.left=x+'%';n.style.top=y+'%';n.style.setProperty('--glint-time',(10+i%7)+'s');n.style.setProperty('--glint-delay',(-i*1.7)+'s');document.querySelector('#dust').append(n);});
  const stars=[[6,11],[14,57],[21,8],[32,32],[42,7],[54,12],[76,8],[92,11],[97,29],[81,43],[91,70],[78,91],[63,83],[53,73],[38,92],[23,73],[9,92],[4,34],[36,53],[67,48],[58,6],[96,87],[31,16],[73,63]];
  stars.forEach(([x,y],i)=>{const n=el('i');n.style.left=x+'%';n.style.top=y+'%';n.style.setProperty('--star-time',(17+i%10)+'s');n.style.setProperty('--star-delay',(-i*2.3)+'s');document.querySelector('#far-stars').append(n);});
  function updateBrand(){
    document.querySelector('#logo-tagline').textContent=data().home.tagline||'';document.querySelector('#space-footer').textContent=data().site.footer;
    document.querySelector('h1').textContent=data().site.name;logo.setAttribute('aria-label',data().site.name);document.title=data().site.name;
    document.querySelector('meta[name="description"]').content=data().site.description||'';
    document.querySelectorAll('[data-page]').forEach(a=>{const label=a.querySelector('.menu-title');if(label)label.textContent=data().navigation[a.dataset.page];});if(active)renderContent();
  }
  let resizeTimer;addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(active)renderContent();},100);});
  addEventListener('hashchange',route);addEventListener('morjia-content-updated',updateBrand);applyPalette(palette);updateBrand();route();window.SITE_READY.then(updateBrand);
  addEventListener('popstate',()=>applyPalette(new URL(location.href).searchParams.get('palette')||'moon'));
  if(document.documentElement.dataset.entering)Promise.race([Promise.allSettled([logoReady,document.fonts.ready]),new Promise(resolve=>setTimeout(resolve,1000))]).then(enterSpace);
  window.MorjiaMembers.call({action:'catalog'},{authenticated:false}).then(result=>{
    memberEntries=(Array.isArray(result.entries)?result.entries:[]).filter(entry=>typeof entry.id==='string');
    if(active==='gallery'&&!selectedArt)renderContent();
  }).catch(()=>{});
})();
