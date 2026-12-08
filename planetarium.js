/* 公開ページの背景のみ。データ取得・認証・保存処理には接続しない。 */
(() => {
  'use strict';
  const root=document.querySelector('#space'),canvas=document.querySelector('#planetarium-sky');
  if(!root||!canvas)return;
  const c=canvas.getContext('2d');if(!c)return;
  const motion=matchMedia('(prefers-reduced-motion: reduce)'),palette=[[48,96,194],[119,68,170],[35,125,153]];
  let w=0,h=0,time=0,last=0,lastPaint=0,frame=0,px=0,py=0,targetX=0,targetY=0,stars=[];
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
  function render(){
    if(!w||!h)return;
    px+=(targetX-px)*.035;py+=(targetY-py)*.035;
    const sky=c.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#020713');sky.addColorStop(.55,'#07152c');sky.addColorStop(1,'#173456');c.fillStyle=sky;c.fillRect(0,0,w,h);
    const glow=c.createRadialGradient(w*.53,h*1.05,0,w*.53,h*1.05,Math.max(w*.72,h*.9));glow.addColorStop(0,'#6585a624');glow.addColorStop(.55,'#263b5a10');glow.addColorStop(1,'#00000000');c.fillStyle=glow;c.fillRect(0,0,w,h);
    c.save();c.globalCompositeOperation='screen';c.globalAlpha=.12;c.translate(w*.52,h*.4);c.rotate(-.32+time*.00012);c.drawImage(starBand,-w*.75,-h*.8,w*1.5,h*1.6);c.restore();
    for(let layer=0;layer<2;layer++){
      const x=w*(.3+layer*.38)+Math.sin(time/(45+layer*9))*w*.07,y=h*(.84-layer*.09);c.save();c.translate(x,y);c.scale(1,.17);
      const mist=c.createRadialGradient(0,0,0,0,0,w*.48);mist.addColorStop(0,layer?'#8ca6c00e':'#7c9abd0c');mist.addColorStop(1,'#00000000');c.fillStyle=mist;c.fillRect(-w*.5,-w*.5,w,w);c.restore();
    }
    const rgb=colorAt(time),tint=c.createRadialGradient(w*.5,h*.55,0,w*.5,h*.55,Math.max(w,h)*.8);tint.addColorStop(0,`rgba(${rgb},.29)`);tint.addColorStop(.6,`rgba(${rgb},.16)`);tint.addColorStop(1,`rgba(${rgb},0)`);c.save();c.globalCompositeOperation='screen';c.fillStyle=tint;c.fillRect(0,0,w,h);c.restore();
    const angle=time*.00085,cos=Math.cos(angle),sin=Math.sin(angle);
    for(const star of stars){
      const depth=star.near?1:.22,sx=(star.x-.5)*w*1.6,sy=(star.y-.4)*h*1.6,x=w*.5+sx*cos-sy*sin+px*depth*9,y=h*.4+sx*sin+sy*cos+py*depth*6;
      const alpha=star.a*(.52+.48*Math.sin(time*star.speed+star.phase)**2)*.85;
      c.fillStyle=star.warm?`rgba(239,220,182,${alpha})`:`rgba(203,221,247,${alpha})`;c.beginPath();c.arc(x,y,star.r,0,Math.PI*2);c.fill();
      if(star.r>1.2){c.strokeStyle=`rgba(217,229,248,${alpha*.25})`;c.lineWidth=.55;c.beginPath();c.moveTo(x-3.4,y);c.lineTo(x+3.4,y);c.moveTo(x,y-3.4);c.lineTo(x,y+3.4);c.stroke();}
    }
    const meteor=(time+19)%24;
    if(meteor<1.4){const p=meteor/1.4,x=w*(.16+p*.57),y=h*(.15+p*.18),length=Math.min(105,w*.18),alpha=Math.sin(p*Math.PI)*.48,beam=c.createLinearGradient(x-length,y-length*.36,x,y);beam.addColorStop(0,'rgba(207,225,248,0)');beam.addColorStop(1,`rgba(224,237,251,${alpha})`);c.strokeStyle=beam;c.lineWidth=1;c.beginPath();c.moveTo(x-length,y-length*.36);c.lineTo(x,y);c.stroke();}
    const clear=c.createRadialGradient(w*.5,h*.47,0,w*.5,h*.47,Math.min(w,h)*.38);clear.addColorStop(0,'#02081416');clear.addColorStop(1,'#00000000');c.fillStyle=clear;c.fillRect(0,0,w,h);
    const dome=c.createRadialGradient(w*.5,h*.35,Math.min(w,h)*.15,w*.5,h*.35,Math.max(w,h)*.75);dome.addColorStop(0,'#01040b00');dome.addColorStop(.65,'#01040b00');dome.addColorStop(1,'#01040b55');c.fillStyle=dome;c.fillRect(0,0,w,h);
  }
  function resize(){
    const r=root.getBoundingClientRect();if(!r.width||!r.height)return;w=Math.round(r.width);h=Math.round(r.height);const dpr=Math.min(1.5,devicePixelRatio||1);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);c.setTransform(dpr,0,0,dpr,0,0);
    const rand=random(6421),count=Math.max(45,Math.round(w*h/(4000/2.56)));stars=Array.from({length:count},()=>({x:rand(),y:rand(),r:.35+rand()**3*1.3,a:.25+rand()*.6,phase:rand()*Math.PI*2,speed:.25+rand()*.6,warm:rand()>.8,near:rand()>.85}));render();
  }
  const running=()=>!motion.matches&&!document.hidden&&document.documentElement.dataset.palette==='moon';
  function tick(now){frame=0;if(!running())return;time+=Math.max(0,Math.min(.1,(now-last)/1000));last=now;if(now-lastPaint>=32){render();lastPaint=now;}frame=requestAnimationFrame(tick);}
  function restart(){cancelAnimationFrame(frame);frame=0;last=performance.now();render();if(running())frame=requestAnimationFrame(tick);}
  new ResizeObserver(resize).observe(root);motion.addEventListener('change',restart);document.addEventListener('visibilitychange',restart);new MutationObserver(restart).observe(document.documentElement,{attributes:true,attributeFilter:['data-palette']});
  root.addEventListener('pointermove',event=>{if(event.pointerType==='touch'||motion.matches)return;const r=root.getBoundingClientRect();targetX=(event.clientX-r.left)/r.width-.5;targetY=(event.clientY-r.top)/r.height-.5;},{passive:true});root.addEventListener('pointerleave',()=>{targetX=0;targetY=0;},{passive:true});
  resize();restart();
})();
