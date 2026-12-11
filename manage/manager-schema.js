/* 管理データの検証。公開済みの未知の項目は消さずに保持します。 */
(() => {
  'use strict';
  const defaults={battle:{enabled:true,playerHp:24,playerDamageMin:5,playerDamageMax:8,enemyName:'モルジアスライム',enemyHp:14,enemyDamageMin:2,enemyDamageMax:4,enemyImage:'assets/enemies/morjia-slime-blue-v1.png',background:'assets/backgrounds/mountain-meadow-v2-simple.png',firstDistance:72,minDistance:150,maxDistance:220},portal:{url:'https://morjia-tech.github.io/top/'},sound:{musicFile:'assets/audio/picopico-disco-8bit.mp3',roomMusicFile:'assets/audio/picopico-disco-8bit.mp3',fieldMusicFile:'assets/audio/asayake-8bit.mp3',battleMusicFile:'assets/audio/witch-level-up-8bit.mp3',musicVolume:.22,footstepVolume:1.25},computer:{stages:[]}};
  function safeUrl(value,image=false){
    if(!value)return '';
    if(typeof value!=='string')return '';
    if(image&&/^data:image\/(png|jpeg|webp|gif);base64,[a-zA-Z0-9+/=\s]+$/.test(value))return value;
    try{const u=new URL(value,location.href);if(['http:','https:'].includes(u.protocol)&&!u.username&&!u.password)return value;}catch{}return '';
  }
  function room(value){const d=structuredClone(value),provided=value.settings?.sound||{};d.settings||={};for(const k of Object.keys(defaults))d.settings[k]={...structuredClone(defaults[k]),...d.settings[k]};if(!provided.roomMusicFile&&provided.musicFile&&provided.musicFile!=='assets/audio/8bit-game-menu.mp3')d.settings.sound.roomMusicFile=provided.musicFile;d.settings.sound.musicFile=d.settings.sound.roomMusicFile;return d;}
  function validate(target,value){
    if(!value||typeof value!=='object'||Array.isArray(value))throw Error('データの形式が違います。');
    if(new TextEncoder().encode(JSON.stringify(value)).length>12000000||JSON.stringify(value).length>8000000)throw Error('画像を含むデータが大きすぎます。画像を小さくしてください（約8MBまで）。');
    const check=(v,depth=0)=>{if(depth>30)throw Error('データが複雑すぎます。');if(v&&typeof v==='object'){for(const [key,item] of Object.entries(v)){if(['__proto__','constructor','prototype'].includes(key))throw Error('使用できない項目です。');check(item,depth+1);}}};check(value);
    if(target==='site'){
      window.MorjiaSchema.validate(value);
      for(const k of ['site','home','about','contact','navigation','links'])if(!value[k]||Array.isArray(value[k])||typeof value[k]!=='object')throw Error(k+'の形式が違います。');
      for(const k of ['works','gallery'])if(!Array.isArray(value[k])||value[k].length>200)throw Error(k+'は200件までです。');
      return;
    }
    if(value.version!==1||!value.objects||!value.room||!value.pages)throw Error('ゲームのデータ形式が違います。');
    for(const key of ['games','articles','notes']){
      if(!Array.isArray(value[key])||value[key].length>200)throw Error(key+'の形式が違います。');
      const ids=new Set();for(const item of value[key]){if(!item||!item.id||typeof item.title!=='string'||ids.has(item.id))throw Error('項目のIDとタイトルを確認してください。');ids.add(item.id);}
    }
    const s=room(value).settings,b=s.battle;
    for(const key of ['playerHp','enemyHp','playerDamageMin','playerDamageMax','enemyDamageMin','enemyDamageMax','firstDistance','minDistance','maxDistance'])if(!Number.isInteger(b[key])||b[key]<1||b[key]>9999)throw Error('HP・ダメージ・遭遇までの距離は1〜9999の整数にしてください。');
    if(b.playerDamageMin>b.playerDamageMax||b.enemyDamageMin>b.enemyDamageMax||b.minDistance>b.maxDistance)throw Error('最小値は最大値以下にしてください。');
    for(const key of ['musicVolume','footstepVolume'])if(!Number.isFinite(s.sound[key])||s.sound[key]<0||s.sound[key]>(key==='musicVolume'?1:3))throw Error('音量の範囲を確認してください。');
    if(s.computer.stages.length>9)throw Error('パソコンの枠は9個までです。');
    if(!safeUrl(s.portal.url)||!safeUrl(b.enemyImage,true)||!safeUrl(b.background,true)||!['roomMusicFile','fieldMusicFile','battleMusicFile'].every(key=>safeUrl(s.sound[key])))throw Error('旅の扉・画像・音楽のURLを確認してください。');
    for(const game of value.games){if(game.url&&!safeUrl(game.url))throw Error('ゲームのURLを確認してください。');if(game.image&&!safeUrl(game.image,true))throw Error('ゲーム画像のURLを確認してください。');}
  }
  window.MorjiaManagerSchema={room,defaults,safeUrl,validate};
})();
