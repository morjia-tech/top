(() => {
  'use strict';
  const $=s=>document.querySelector(s),api=window.MorjiaManagerApi,schema=window.MorjiaManagerSchema;
  let target='site',section='site',content=null,state=null,dirty=false,busy=false,pendingImages=0,generation=0,ready=false;
  const siteSections={site:'サイトの設定',home:'HOME',works:'WORKS',gallery:'GALLERY',about:'ABOUT',links:'LINKS',contact:'CONTACT',navigation:'メニューの表示名'};
  const roomSections={dialogue:'セリフ・調べる',games:'ゲーム機のメニュー',computer:'パソコンのメニュー',battle:'フィールドの戦闘',portal:'旅の扉',sound:'音楽・足音',room:'部屋の設定',library:'本・ノート（保存済み）'};
  const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
  function status(text,error=false){$('#status').textContent=text;$('#status').dataset.error=String(error);}
  function changed(){dirty=true;updateState();}
  function updateState(){
    $('#save-state').textContent=pendingImages?'画像を準備中…':dirty?'未保存の変更あり':state?.updated_at?'下書き保存済み · '+new Date(state.updated_at).toLocaleString('ja-JP'):'公開中の内容';
    for(const id of ['save','publish','preview'])$('#'+id).disabled=!ready||busy||pendingImages>0;
  }
  async function work(task){if(busy)return;busy=true;updateState();const controls=[...$('#fields').querySelectorAll('input,textarea,select,button')];controls.forEach(n=>{n.dataset.wasDisabled=String(n.disabled);n.disabled=true;});try{await task();}catch(error){status(error.message,true);}finally{controls.forEach(n=>{n.disabled=n.dataset.wasDisabled==='true';});busy=false;updateState();}}
  const get=(obj,path)=>path.split('.').reduce((v,k)=>v?.[k],obj);
  function set(obj,path,value){const keys=path.split('.');for(const key of keys.slice(0,-1))obj=obj[key]??=( {} );obj[keys.at(-1)]=value;}
  function field(host,obj,path,label,type='text',help='',options=[]){
    const wrap=make('div',undefined,'field'+(['textarea','image','lines'].includes(type)?' wide':'')),lab=make('label',label);wrap.classList.add('field');lab.classList.add('field');
    const value=get(obj,path),input=make(type==='textarea'||type==='lines'?'textarea':type==='select'?'select':'input');
    input.id='f-'+(++field.id);input.setAttribute('aria-label',label);lab.htmlFor=input.id;
    if(type==='select'){for(const option of options){const o=make('option',option||'未設定');o.value=option;input.append(o);}if(value&&!options.includes(value)){const o=make('option',value);o.value=value;input.append(o);}input.value=value||'';}
    else if(type==='checkbox'){input.type='checkbox';input.checked=!!value;}
    else{if(input.tagName==='INPUT')input.type=['number','email','url'].includes(type)?type:'text';input.value=type==='lines'?(Array.isArray(value)?value.join('\n'):''):value??'';if(type==='number'){input.step='any';input.min='0';}}
    input.addEventListener(type==='checkbox'||type==='select'?'change':'input',()=>{set(obj,path,type==='checkbox'?input.checked:type==='number'?Number(input.value):type==='lines'?input.value.split('\n').filter(Boolean):input.value);changed();});
    lab.append(input);wrap.append(lab);if(help)wrap.append(make('p',help,'help'));host.append(wrap);
    if(type==='image')imagePicker(wrap,obj,path,input);
    return input;
  }field.id=0;
  function imagePicker(wrap,obj,path,input){
    wrap.classList.add('image-field');const img=make('img');img.className='image-preview';img.alt='選択した画像';img.hidden=true;
    const show=()=>{const value=get(obj,path);if(!schema.safeUrl(value,true)){img.hidden=true;img.removeAttribute('src');return;}img.src=new URL(value,target==='site'?new URL('../',location.href):new URL('../../room/',location.href)).href;img.hidden=false;};
    img.addEventListener('error',()=>{img.hidden=true;});const picker=make('input');picker.type='file';picker.accept='image/png,image/jpeg,image/webp,image/gif';picker.setAttribute('aria-label',input.parentElement.firstChild.textContent+'の画像を選ぶ');
    const note=make('p','PNG / JPEG / WebP / GIF。大きな画像は自動で縮小します。','help');let request=0;
    input.addEventListener('input',()=>{request++;show();});
    picker.addEventListener('change',async()=>{
      const file=picker.files?.[0];if(!file)return;const token=++request,gen=generation;pendingImages++;updateState();
      try{const data=await prepareImage(file);if(gen!==generation||token!==request)return;set(obj,path,data);input.value=data;show();changed();note.textContent='画像を選択しました。下書き保存で保存されます。';}catch(e){note.textContent=e.message;status(e.message,true);}finally{pendingImages--;picker.value='';updateState();}
    });wrap.append(img,picker,note);show();
  }
  async function prepareImage(file){
    if(!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type)||file.size>20000000)throw Error('画像はPNG・JPEG・WebP・GIF、20MB以下で選んでください。');
    const original=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('画像を読み込めませんでした。'));r.readAsDataURL(file);});
    if(file.size<1000000)return original;if(file.type==='image/gif')throw Error('アニメーションGIFは1MB以下にしてください。');
    const image=new Image();image.src=original;await image.decode();const c=document.createElement('canvas'),scale=Math.min(1,1600/image.width,1600/image.height);c.width=Math.round(image.width*scale);c.height=Math.round(image.height*scale);c.getContext('2d').drawImage(image,0,0,c.width,c.height);
    for(const q of [.85,.7,.5]){const data=c.toDataURL('image/webp',q);if(data.length<1400000)return data;}throw Error('画像が大きすぎます。小さい画像で試してください。');
  }
  function grid(host){const n=make('div',undefined,'field-grid');host.append(n);return n;}
  function fields(host,obj,definitions){const g=grid(host);for(const [path,label,type,help,options] of definitions)field(g,obj,path,label,type,help,options);}
  const id=prefix=>prefix+'-'+crypto.randomUUID().slice(0,8);
  function collection(host,array,label,create,definitions,limit=200){
    const area=make('div',undefined,'collection'),list=make('div'),add=make('button','＋ '+label+'を追加');add.type='button';area.append(list,add);host.append(area);
    const render=open=>{list.replaceChildren();if(!array.length)list.append(make('p','まだ登録されていません。追加すると項目が表示されます。','empty'));
      array.forEach((item,i)=>{const entry=make('details',undefined,'entry'),summary=make('summary',item.title||item.name||label+' '+(i+1)),body=make('div',undefined,'entry-body');entry.open=item===open;entry.append(summary,body);list.append(entry);
        definitions(body,item,i);body.addEventListener('input',()=>{summary.textContent=item.title||item.name||label+' '+(i+1);});
        const controls=make('div',undefined,'entry-controls');for(const [text,offset] of [['↑ 上へ',-1],['↓ 下へ',1]]){const b=make('button',text);b.type='button';b.disabled=i+offset<0||i+offset>=array.length;b.addEventListener('click',()=>{if(busy||pendingImages)return;[array[i],array[i+offset]]=[array[i+offset],array[i]];changed();render(item);});controls.append(b);}
        const del=make('button','削除','danger');del.type='button';del.addEventListener('click',()=>{if(busy||pendingImages||!confirm('「'+(item.title||item.name||label)+'」を下書きから削除しますか？'))return;array.splice(i,1);changed();render();});controls.append(del);body.append(controls);
      });add.disabled=array.length>=limit;
    };add.addEventListener('click',()=>{if(busy||pendingImages||array.length>=limit)return;const item=create();array.push(item);changed();render(item);});render();
  }
  function render(){
    const host=$('#fields');host.replaceChildren();field.id=0;
    const labels=target==='site'?siteSections:roomSections;$('#editor-title').textContent=labels[section];$('#target-label').textContent=target==='site'?'WEBSITE':'LITTLE PLAYROOM';$('#public-link').href=target==='site'?'../':'../../room/';
    $('#tree').replaceChildren();for(const [key,label] of Object.entries(labels)){const b=make('button',label,'tree-button');b.type='button';b.setAttribute('aria-current',String(key===section));b.addEventListener('click',()=>{if(busy||pendingImages)return;section=key;render();});$('#tree').append(b);}
    for(const b of document.querySelectorAll('[data-target]'))b.setAttribute('aria-pressed',String(b.dataset.target===target));
    if(!content)return;
    if(target==='site')renderSite(host);else renderRoom(host);
  }
  function renderSite(host){
    if(section==='site')fields(host,content.site,[['name','サイト名'],['description','サイトの説明','textarea'],['logo','ロゴ画像','image'],['favicon','ブラウザのアイコン','image'],['footer','フッター']]);
    if(section==='home')fields(host,content.home,[['tagline','短いひとこと'],['title','見出し'],['introduction','紹介文','textarea'],['banner','バナー画像','image'],['bannerAlt','バナーの説明'],['image','紹介画像','image'],['imageAlt','紹介画像の説明']]);
    if(section==='about')fields(host,content.about,[['name','名前'],['biography','自己紹介','textarea'],['skills','得意なこと・使用技術','lines','1行に1つずつ入力'],['image','画像','image'],['imageAlt','画像の説明']]);
    if(section==='contact')fields(host,content.contact,[['formEnabled','サイト内の問い合わせフォームを表示する','checkbox'],['message','お問い合わせの案内','textarea'],['email','メールアドレス','email'],['formUrl','フォームのURL']]);
    if(section==='navigation')fields(host,content.navigation,Object.keys(content.navigation).map(k=>[k,k.toUpperCase()]));
    if(section==='works')collection(host,content.works,'作品',()=>({id:id('work'),title:'',category:'GAME',status:'MAKING',summary:'',description:'',thumbnail:'',requirePlayPassword:true}), (body,item)=>fields(body,item,[['title','作品名'],['id','作品ID','text','半角英数字・ハイフン。公開後は変更しないでください。'],['category','カテゴリ','select','',['','GAME','TOOL / APP','OTHER']],['status','ステータス','select','',['','MAKING','TEST PLAY','RELEASED']],['thumbnail','サムネイル','image'],['summary','短い説明','textarea'],['description','詳しい説明','textarea'],['testPlayUrl','TEST PLAYのURL'],['requirePlayPassword','ゲームを開くときに共通パスワードを要求','checkbox'],['linkUrl','リンク'],['downloadUrl','ダウンロードURL'],['externalUrl','外部サイトURL'],['videoUrl','動画URL'],['screenshots','スクリーンショットのURL','lines','1行に1つずつ'],['technologies','使用技術','lines','1行に1つずつ'],['github','GitHub URL'],['itch','itch.io URL'],['steam','Steam URL']]));
    if(section==='gallery')collection(host,content.gallery,'画像',()=>({image:'',title:'',comment:'',category:'',galleryGroup:'オリキャラ'}),(body,item)=>fields(body,item,[['image','画像','image'],['title','タイトル'],['comment','コメント','textarea'],['galleryGroup','グループ','select','',['オリキャラ','ファンアート']],['category','カテゴリ']]));
    if(section==='links')collection(host,content.links.items,'リンク',()=>({name:'',url:'',description:''}),(body,item)=>fields(body,item,[['name','名前'],['url','URL'],['description','短い説明','textarea']]));
  }
  function renderRoom(host){
    const s=content.settings;
    if(section==='dialogue'){
      host.append(make('p','改行で行を分け、空行で次のセリフに分けられます。セリフを空にすると表示しません。','help'));
      const order=['mother','bookshelf','bookshelf2','computer','tv1','ps5Controller','console','bed'];const all=[...order.filter(k=>content.objects[k]),...Object.keys(content.objects).filter(k=>!order.includes(k))];
      for(const key of all){const obj=content.objects[key],entry=make('details',undefined,'entry');entry.append(make('summary',obj.name||key));const body=make('div',undefined,'entry-body');entry.append(body);host.append(entry);fields(body,obj,Object.keys(obj).filter(k=>typeof obj[k]==='string').map(k=>[k,({name:'調べる対象の名前',message:'セリフ',enter:'ベッドに乗ったとき',sleep:'寝るとき',wake:'起きるとき'})[k]||k,k==='name'?'text':'textarea']));}
    }
    if(section==='games'){
      fields(host,content.pages.console,[['title','画面タイトル'],['body','説明文','textarea']]);
      collection(host,content.games,'ゲーム',()=>({id:id('game'),title:'',tagline:'',description:'',image:'',url:'',visible:true}),(body,item)=>fields(body,item,[['title','ゲーム名'],['id','ゲームID'],['visible','メニューに表示する','checkbox'],['image','ゲーム画像','image'],['tagline','短い説明'],['description','詳しい説明','textarea'],['url','ゲームのURL','text','https://… または ./games/作品名/。ゲーム本体のファイルはGitHubへ配置します。']]));
    }
    if(section==='computer'){
      host.append(make('p','青い選択画面に置く項目。最大9枠、左上から順に配置されます。空欄の枠も追加できます。','help'));
      collection(host,s.computer.stages,'枠',()=>({name:'',title:'',description:'',kind:'cat',color:'#83c9ff',page:''}),(body,item)=>{
        fields(body,item,[['name','名前'],['title','タイトル'],['description','説明','textarea'],['kind','顔の表示','select','',['cat','empty']],['color','色（例：#83c9ff）']]);
        field(grid(body),item,'page','開くゲーム','select','ゲーム機メニューに登録したゲームを選べます。',['', 'console',...content.games.map(g=>'game:'+g.id)]);
      },9);
    }
    if(section==='battle')fields(host,s.battle,[['enabled','外でスライムと遭遇する','checkbox'],['enemyName','敵の名前'],['enemyImage','敵の画像','image','透過PNG推奨。表示の大きさはゲーム側で揃えます。'],['background','戦闘背景','image'],['playerHp','モルジアのHP','number'],['enemyHp','敵のHP','number'],['playerDamageMin','モルジアの最小ダメージ','number'],['playerDamageMax','モルジアの最大ダメージ','number'],['enemyDamageMin','敵の最小ダメージ','number'],['enemyDamageMax','敵の最大ダメージ','number'],['firstDistance','最初の遭遇までの距離','number'],['minDistance','次の遭遇までの最小距離','number'],['maxDistance','次の遭遇までの最大距離','number']]);
    if(section==='portal')fields(host,s.portal,[['url','旅の扉の行き先','text','通常は https://morjia-tech.github.io/top/']]);
    if(section==='sound')fields(host,s.sound,[['roomMusicFile','部屋・家内のBGM URL','text','標準：ピコピコディスコ'],['fieldMusicFile','フィールドのBGM URL','text','標準：朝焼け'],['battleMusicFile','戦闘のBGM URL','text','標準：魔女のレベル上げ'],['musicVolume','BGM音量','number','0〜1。現在の標準は0.22'],['footstepVolume','足音の音量','number','0〜3。現在の標準は1.25']]);
    if(section==='room')fields(host,content.room,Object.keys(content.room).filter(k=>typeof content.room[k]==='string').map(k=>[k,({title:'部屋のタイトル',speaker:'話す人の名前',welcome:'入室時',idle:'立ち止まるとき',walking:'歩くとき',blocked:'進めないとき'})[k]||k,k==='title'||k==='speaker'?'text':'textarea']));
    if(section==='library'){
      host.append(make('p','以前の本・ノートの保存内容。部屋で表示される場所は、現在のゲーム側の設定に従います。','help'));
      for(const key of ['articles','notes']){const d=make('details',undefined,'collection');d.append(make('summary',key==='articles'?'本':'ノート'));host.append(d);collection(d,content[key],key==='articles'?'本':'ノート',()=>({id:id(key),title:'',body:'',image:'',url:'',visible:true}),(body,item)=>fields(body,item,[['title','タイトル'],['id','ID'],['body','本文','textarea'],['image','画像','image'],['url','URL'],['visible','表示する','checkbox']]));}
    }
  }
  async function load(){
    ready=false;updateState();status('読み込んでいます…');
    try{const result=await api.load(target);content=target==='room'?schema.room(result.draft.content):window.MorjiaSchema.normalize(result.draft.content);state={...result.draft};delete state.content;dirty=false;ready=true;generation++;$('#setup').hidden=true;render();status('下書きを開きました。公開するまでは閲覧者には反映されません。');}
    catch(e){if(e.setup){$('#setup').hidden=false;content=null;state=null;render();}throw e;}finally{updateState();}
  }
  async function save(){schema.validate(target,content);state=await api.save(target,content,state);dirty=false;updateState();status('下書きを保存しました。');}
  $('#login-form').addEventListener('submit',async e=>{e.preventDefault();if(busy)return;busy=true;$('#login-submit').disabled=true;$('#login-status').textContent='ログインしています…';try{await api.login($('#email').value.trim(),$('#password').value);$('#password').value='';$('#login-view').hidden=true;$('#workspace').hidden=false;try{await load();}catch(error){status(error.message,true);}}catch(error){$('#login-status').textContent=error.message;}finally{busy=false;$('#login-submit').disabled=false;updateState();}});
  document.querySelectorAll('[data-target]').forEach(b=>b.addEventListener('click',()=>work(async()=>{if(b.dataset.target===target||pendingImages)return;if(dirty&&!confirm('まだ保存していない変更があります。変更を破棄して切り替えますか？'))return;target=b.dataset.target;section=target==='site'?'site':'dialogue';content=null;render();await load();})));
  $('#save').addEventListener('click',()=>work(save));
  $('#publish').addEventListener('click',()=>work(async()=>{schema.validate(target,content);if(!confirm((target==='site'?'サイト':'ゲーム')+'の内容を公開しますか？ 閲覧者にも反映されます。'))return;if(dirty||state.revision===-1)await save();state=await api.publish(target,state);status('公開しました。公開ページを開き直すと反映されます。');}));
  $('#reset').addEventListener('click',()=>work(async()=>{if(!ready||!confirm('下書きを公開中の内容に戻しますか？ 未公開の変更は破棄されます。'))return;const d=await api.reset(target,state);content=target==='room'?schema.room(d.content):window.MorjiaSchema.normalize(d.content);state={...d};delete state.content;dirty=false;generation++;render();status('公開中の内容を下書きに読み直しました。');}));
  $('#retry').addEventListener('click',()=>work(load));
  $('#logout').addEventListener('click',()=>work(async()=>{if(dirty&&!confirm('未保存の変更を破棄してログアウトしますか？'))return;await api.logout();location.reload();}));
  function download(data,name){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=make('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  $('#backup').addEventListener('click',()=>{if(content)download({format:'morjia-manager-v1',target,content},'morjia-'+target+'-'+new Date().toISOString().slice(0,10)+'.json');});
  $('#import').addEventListener('change',()=>work(async()=>{const file=$('#import').files?.[0];if(!file)return;try{if(!ready)throw Error('保存先を設定してから読み込んでください。');if(file.size>12000000)throw Error('ファイルが大きすぎます。');const data=JSON.parse(await file.text());if(data.format!=='morjia-manager-v1'||data.target!==target)throw Error('現在選んでいる場所のバックアップを選んでください。');schema.validate(target,data.content);if(!confirm('ファイルの内容を下書きに読み込みますか？'))return;content=target==='room'?schema.room(data.content):window.MorjiaSchema.normalize(data.content);generation++;changed();render();status('下書きに読み込みました。確認して下書き保存してください。');}finally{$('#import').value='';}}));
  $('#history').addEventListener('click',()=>work(async()=>{if(!ready)return;const rows=await api.history(target),host=$('#history-list');host.replaceChildren();if(!rows.length)host.append(make('p','まだ公開履歴はありません。'));for(const row of rows){const n=make('div',undefined,'history-item');n.append(make('span',new Date(row.saved_at).toLocaleString('ja-JP')+' / 公開版 '+row.revision));const b=make('button','下書きに戻す');b.type='button';b.addEventListener('click',()=>work(async()=>{if(!confirm('この履歴を下書きに読み込みますか？ 公開するまでは反映されません。'))return;const data=await api.historyContent(row.id);schema.validate(target,data);content=target==='room'?schema.room(data):window.MorjiaSchema.normalize(data);generation++;changed();render();$('#history-dialog').close();status('履歴を下書きに読み込みました。確認して保存してください。');}));n.append(b);host.append(n);}$('#history-dialog').showModal();}));
  const previewPages={site:[['','HOME'],['#works','WORKS'],['#gallery','GALLERY'],['#about','ABOUT'],['#links','LINKS'],['#contact','CONTACT']],room:[['','部屋'],['&field=1','外フィールド'],['&test=stages','パソコン']]};
  function refreshPreview(){if(!content)return;schema.validate(target,content);const frame=$('#preview-frame'),path=target==='site'?'../':'../../room/';frame.src=path+'?manager-preview=1&draft=1&v='+Date.now()+$('#preview-page').value;}
  $('#preview').addEventListener('click',()=>{try{schema.validate(target,content);const select=$('#preview-page');select.replaceChildren();for(const [value,label] of previewPages[target]){const o=make('option',label);o.value=value;select.append(o);}$('#preview-dialog').showModal();refreshPreview();}catch(e){status(e.message,true);}});
  $('#preview-refresh').addEventListener('click',()=>{try{refreshPreview();}catch(e){status(e.message,true);}});$('#preview-page').addEventListener('change',refreshPreview);
  $('#preview-width').addEventListener('click',()=>{const mobile=$('#preview-frame').classList.toggle('mobile');$('#preview-width').setAttribute('aria-pressed',String(mobile));});
  window.addEventListener('message',event=>{if(event.origin!==location.origin||event.source!==$('#preview-frame').contentWindow||event.data?.type!=='morjia-manager-ready'||event.data.target!==target||!$('#preview-dialog').open)return;event.source.postMessage({type:'morjia-manager-content',target,content:structuredClone(content)},location.origin);});
  for(const b of document.querySelectorAll('[data-close]'))b.addEventListener('click',()=>b.closest('dialog').close());$('#preview-dialog').addEventListener('close',()=>{$('#preview-frame').src='about:blank';});
  $('#copy-setup').addEventListener('click',()=>work(async()=>{const response=await fetch('setup.sql',{cache:'no-store'});if(!response.ok)throw Error('設定ファイルを読み込めませんでした。');const sql=await response.text();try{await navigator.clipboard.writeText(sql);status('初回設定をコピーしました。SQL Editorに貼り付けてRunを押してください。');}catch{const box=$('#setup-text');box.hidden=false;box.value=sql;box.select();status('表示された設定をすべてコピーしてください。');}}));
  window.addEventListener('beforeunload',e=>{if(dirty||pendingImages){e.preventDefault();e.returnValue='';}});
})();
