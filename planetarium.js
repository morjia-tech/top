/* 公開ページの背景のみ。データ取得・認証・保存処理には接続しない。 */
(() => {
  'use strict';
  const root=document.querySelector('#space'),canvas=document.querySelector('#planetarium-sky');
  if(!root||!canvas)return;
  const c=canvas.getContext('2d');if(!c)return;
  const motion=matchMedia('(prefers-reduced-motion: reduce)'),palette=[[48,96,194],[119,68,170],[35,125,153]];
  // 採用サンプルの暗さ72。星・文字・ロゴには暗くする処理をかけない。
  const darkness=.72,tintStrength=1-darkness*.8,wrap=(value,range)=>((value%range)+range)%range;
  let w=0,h=0,time=0,last=0,lastPaint=0,frame=0,stars=[];
  function random(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
  const rnd=random(78131),grids=[8,16,32,64].map(n=>({n,data:Float32Array.from({length:n*n},rnd)}));
  function noise(x,y,grid){const n=grid.n,ix=Math.floor(x*n),iy=Math.floor(y*n);let fx=x*n-ix,fy=y*n-iy;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);const at=(x,y)=>grid.data[((y%n+n)%n)*n+(x%n+n)%n];const a=at(ix,iy)*(1-fx)+at(ix+1,iy)*fx,b=at(ix,iy+1)*(1-fx)+at(ix+1,iy+1)*fx;return a*(1-fy)+b*fy;}
  function makeStarBand(){
    const band=document.createElement('canvas');band.width=band.height=320;const ctx=band.getContext('2d'),image=ctx.createImageData(320,320);
    for(let y=0;y<320;y++)for(let x=0;x<320;x++){
      const u=x/320,v=y/320,fbm=noise(u,v,grids[0])*.48+noise(u,v,grids[1])*.28+noise(u,v,grids[2])*.16+noise(u,v,grids[3])*.08;
      const cross=(u-.5)*.64+(v-.5)*.77,along=(u-.5)*.77-(v-.5)*.64,curl=cross+(noise(u+.18,v+.11,grids[1])-.5)*.32;
      const density=Math.min(1,Math.max(0,fbm-.27)*1.4*Math.exp(-curl*curl*17)+Math.exp(-((curl-.12)**2)*85)*Math.max(0,fbm-.27)*.35),edge=Math.max(0,1-Math.hypot((u-.5)*1.05,(v-.5)*1.05));
      const violet=Math.max(0,Math.min(1,.5+along*.85)),i=(y*320+x)*4;image.data[i]=52+violet*63;image.data[i+1]=77-violet*23;image.data[i+2]=143+violet*40;image.data[i+3]=Math.round(density*edge*255);
    }
    ctx.putImageData(image,0,0);return band;
  }
  const starBand=makeStarBand();
  function colorAt(t){const phase=((t%72)+72)%72/24,index=Math.floor(phase),p=Math.max(0,((phase%1)*24-4)/20),mix=p*p*(3-2*p);return palette[index].map((v,i)=>Math.round(v+(palette[(index+1)%palette.length][i]-v)*mix)).join(',');}

  let tx=0,ty=0,px=0,py=0;
  function center(){tx=ty=0}
  window.addEventListener('pointermove',e=>{
    if(motion.matches||root.classList.contains('is-panel-open'))return;
    tx=1-2*e.clientX/innerWidth;ty=1-2*e.clientY/innerHeight;
  },{passive:true});
  document.addEventListener('pointerleave',center);
  window.addEventListener('blur',center);
  window.addEventListener('pointerup',e=>{if(e.pointerType==='touch')center()});
  function render(){
    if(motion.matches){px=py=tx=ty=0}
    px+=(tx-px)*.092;py+=(ty-py)*.092;

    if(!w||!h)return;
    const turn=time*Math.PI*2/720,side=Math.hypot(w,h)+64,cs=Math.cos(turn),sn=Math.sin(turn);
    const sky=c.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#01030a');sky.addColorStop(.55,'#030916');sky.addColorStop(1,'#0a1729');c.fillStyle=sky;c.fillRect(0,0,w,h);
    c.save();c.globalCompositeOperation='screen';c.globalAlpha=.12*(1-darkness*.65);c.translate(w/2+px*3,h/2+py*3);c.rotate(turn-.32);c.drawImage(starBand,-side/2,-side/2,side,side);c.restore();
    const rgb=colorAt(time),tint=c.createRadialGradient(w*.5,h*.55,0,w*.5,h*.55,Math.max(w,h)*.8);tint.addColorStop(0,`rgba(${rgb},${.29*tintStrength})`);tint.addColorStop(.6,`rgba(${rgb},${.16*tintStrength})`);tint.addColorStop(1,`rgba(${rgb},0)`);c.save();c.globalCompositeOperation='screen';c.fillStyle=tint;c.fillRect(0,0,w,h);c.restore();
    for(const star of stars){
      const u=(star.x-.5)*side,v=(star.y-.5)*side;
      const depth=star.drift**2*Math.min(19,w*.03);
      const x=w/2+u*cs-v*sn+px*depth,y=h/2+u*sn+v*cs+py*depth;
      if(x<-5||x>w+5||y<-5||y>h+5)continue;
      const alpha=star.a*.67;
      c.fillStyle=star.warm?`rgba(239,220,182,${alpha})`:`rgba(203,221,247,${alpha})`;c.beginPath();c.arc(x,y,star.r,0,Math.PI*2);c.fill();
      if(star.r>1.2){c.strokeStyle=`rgba(217,229,248,${alpha*.25})`;c.lineWidth=.55;c.beginPath();c.moveTo(x-3.4,y);c.lineTo(x+3.4,y);c.moveTo(x,y-3.4);c.lineTo(x,y+3.4);c.stroke();}
    }


    const dome=c.createRadialGradient(w*.5,h*.35,Math.min(w,h)*.15,w*.5,h*.35,Math.max(w,h)*.75);dome.addColorStop(0,'#01040b00');dome.addColorStop(.65,'#01040b00');dome.addColorStop(1,'#01040b55');c.fillStyle=dome;c.fillRect(0,0,w,h);
  }
  function resize(){
    const r=root.getBoundingClientRect();if(!r.width||!r.height)return;w=Math.round(r.width);h=Math.round(r.height);const dpr=Math.min(1.5,devicePixelRatio||1);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);c.setTransform(dpr,0,0,dpr,0,0);
    const rand=random(6421),count=Math.max(90,Math.round((Math.hypot(w,h)+64)**2/1570));stars=Array.from({length:count},()=>{const depth=rand();return{x:rand(),y:rand(),r:.35+rand()**3*1.3,a:.25+rand()*.6,phase:rand()*Math.PI*2,speed:.25+rand()*.6,warm:rand()>.8,drift:depth>.82?1.05:depth>.35?.72:.43};});render();
  }
  const running=()=>!motion.matches&&!document.hidden&&document.documentElement.dataset.palette==='moon';
  function tick(now){frame=0;if(!running())return;time+=Math.max(0,Math.min(.1,(now-last)/1000));last=now;if(now-lastPaint>=32){render();lastPaint=now;}frame=requestAnimationFrame(tick);}
  function restart(){cancelAnimationFrame(frame);frame=0;last=performance.now();render();if(running())frame=requestAnimationFrame(tick);}
  new ResizeObserver(resize).observe(root);motion.addEventListener('change',restart);document.addEventListener('visibilitychange',restart);new MutationObserver(restart).observe(document.documentElement,{attributes:true,attributeFilter:['data-palette']});


  resize();restart();
})();
