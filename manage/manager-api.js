/* 認証情報はこのクロージャ内だけで保持。保存先の権限もSupabase側で確認します。 */
(() => {
  'use strict';
  const cfg=window.MORJIA_CLOUD,base=cfg.url.replace(/\/$/,'');let session=null,refreshing=null;
  async function request(path,{method='GET',body,auth=false}={}){
    const token=auth?await accessToken():null;
    let response;try{response=await fetch(base+path,{method,headers:{apikey:cfg.publishableKey,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(20000)});}catch{throw Error('接続できませんでした。入力内容は残っています。通信状態を確認してください。');}
    const data=await response.json().catch(()=>null);
    if(!response.ok){const code=data?.code||data?.error_code;let message='接続に失敗しました（'+response.status+'）。入力内容は残っています。';
      if(['PGRST205','PGRST202','42P01'].includes(code)||response.status===404)message='初回設定が必要です。';
      else if(code==='40001')message='別の画面で内容が更新されています。バックアップを保存してから「公開中の内容を読み直す」で確認してください。';
      else if(['invalid_credentials','invalid_grant'].includes(code)||data?.error==='invalid_grant')message='メールアドレスかパスワードが違います。';
      else if(response.status===401){message='ログインの有効期限が切れました。バックアップを保存してからログインし直してください。';}
      else if(response.status===403||code==='42501')message='管理者本人だけが利用できます。';
      else if(response.status===429)message='操作が続いたため少し時間を置いてください。';
      const error=Error(message);error.setup=message==='初回設定が必要です。';throw error;
    }return data;
  }
  async function accessToken(){
    if(!session)throw Error('ログインしてください。');
    if(Date.now()<(session.expires_at*1000-60000))return session.access_token;
    if(!refreshing)refreshing=request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:session.refresh_token}}).then(d=>{session={...d,expires_at:d.expires_at||Date.now()/1000+d.expires_in};return session.access_token;}).finally(()=>{refreshing=null;});
    return refreshing;
  }
  const published=target=>request(target==='site'?'/rest/v1/portfolio_content?id=eq.main&select=content,revision,owner_id':'/rest/v1/morjia_room_content?id=eq.main&select=content,revision,owner_id');
  async function login(email,password){
    session=null;const result=await request('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}});
    session={...result,expires_at:result.expires_at||Date.now()/1000+result.expires_in};
    try{const rows=await published('site');if(!rows[0]||rows[0].owner_id!==result.user?.id)throw Error('管理者本人だけが利用できます。');return result.user.email;}catch(error){session=null;throw error;}
  }
  async function load(target){
    const [rows,drafts]=await Promise.all([published(target),request('/rest/v1/morjia_manager_drafts?target=eq.'+target+'&select=content,revision,base_revision,updated_at',{auth:true})]);
    if(!rows[0]){const e=Error('初回設定が必要です。');e.setup=true;throw e;}
    const clean=value=>target==='site'?window.MorjiaSchema.publicData(value):value;
    const publishedRow={...rows[0],content:clean(rows[0].content)};
    const draft=drafts[0]?{...drafts[0],content:clean(drafts[0].content)}:{content:publishedRow.content,revision:-1,base_revision:publishedRow.revision};
    return {published:publishedRow,draft};
  }
  const rpc=(name,body)=>request('/rest/v1/rpc/morjia_manager_'+name,{method:'POST',body,auth:true});
  window.MorjiaManagerApi={login,load,
    inbox:(filter,offset)=>request('/rest/v1/rpc/morjia_contact_inbox',{method:'POST',body:{p_filter:filter,p_offset:offset},auth:true}),
    inboxMark:(id,action)=>request('/rest/v1/rpc/morjia_contact_mark',{method:'POST',body:{p_id:id,p_action:action},auth:true}),
    save:(target,content,state)=>rpc('save',{p_target:target,p_content:target==='site'?window.MorjiaSchema.publicData(content):content,p_expected_revision:state.revision,p_base_revision:state.base_revision}),
    publish:(target,state)=>rpc('publish',{p_target:target,p_expected_revision:state.revision}),
    reset:(target,state)=>rpc('reset',{p_target:target,p_expected_revision:state.revision}),
    history:target=>request('/rest/v1/morjia_manager_history?target=eq.'+target+'&select=id,revision,saved_at&order=id.desc&limit=10',{auth:true}),
    historyContent:async id=>{const row=(await request('/rest/v1/morjia_manager_history?id=eq.'+encodeURIComponent(id)+'&select=content,target',{auth:true}))[0];return row?.target==='site'?window.MorjiaSchema.publicData(row.content):row?.content;},
    async logout(){const token=session?.access_token;session=null;if(token)try{await fetch(base+'/auth/v1/logout',{method:'POST',headers:{apikey:cfg.publishableKey,Authorization:'Bearer '+token},signal:AbortSignal.timeout(5000)});}catch{}}
  };
})();
