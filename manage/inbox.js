/* 所有者の受信箱。本文はテキストとして表示し、外部HTML・画像は実行しません。 */
(() => {
  'use strict';
  const dialog=document.querySelector('#inbox-dialog'),host=document.querySelector('#inbox-content'),launcher=document.querySelector('#inbox-menu');
  let filter='all',offset=0,busy=false,epoch=0;
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
  function button(label,action){const b=el('button',label);b.type='button';b.addEventListener('click',action);return b;}
  async function load(){
    if(busy||!dialog.open)return;busy=true;const token=++epoch;host.replaceChildren(el('p','読み込んでいます…'));const status=host.firstChild;status.setAttribute('role','status');
    try{
      const data=await window.MorjiaManagerApi.inbox(filter,offset);if(token!==epoch||!dialog.open)return;
      host.replaceChildren();const controls=el('div',undefined,'inbox-tools'),select=el('select');select.setAttribute('aria-label','受信箱の絞り込み');for(const [value,label] of [['all','すべて'],['unread','未読'],['read','確認済み'],['archived','保管済み']]){const o=el('option',label);o.value=value;select.append(o);}select.value=filter;select.addEventListener('change',()=>{filter=select.value;offset=0;void load();});controls.append(select,button('更新',()=>void load()),el('span','未読 '+data.unread+'件','inbox-count'));host.append(controls);
      if(!data.items.length)host.append(el('p','この一覧にお問い合わせはありません。','empty'));
      for(const item of data.items){
        const entry=el('details',undefined,'inbox-entry'),summary=el('summary'),head=el('div',undefined,'inbox-subject');head.append(el('span',item.read_at?'確認済み':'未読',item.read_at?'inbox-read':'inbox-unread'),el('strong',item.subject||'件名なし'));summary.append(head,el('span',new Date(item.created_at).toLocaleString('ja-JP'),'inbox-date'));entry.append(summary);
        const body=el('div',undefined,'inbox-body');body.append(el('p',(item.name||'名前未入力')+' / '+item.email,'inbox-sender'),el('p',item.message,'inbox-message'));
        const actions=el('div',undefined,'button-row'),reply=el('a','メールで返信');reply.className='inbox-reply';reply.href='mailto:'+encodeURIComponent(item.email)+'?subject='+encodeURIComponent('Re: '+(item.subject||'お問い合わせ'));actions.append(reply);
        const mark=action=>async()=>{if(busy)return;busy=true;actions.querySelectorAll('button').forEach(b=>b.disabled=true);try{await window.MorjiaManagerApi.inboxMark(item.id,action);busy=false;await load();}catch(error){const p=el('p',error.message,'inbox-error');p.setAttribute('role','alert');body.append(p);}finally{busy=false;actions.querySelectorAll('button').forEach(b=>b.disabled=false);}};
        actions.append(button(item.read_at?'未読に戻す':'確認済みにする',mark(item.read_at?'unread':'read')),button(item.archived_at?'受信箱に戻す':'保管する',mark(item.archived_at?'restore':'archive')));body.append(actions);entry.append(body);host.append(entry);
      }
      const pages=el('div',undefined,'inbox-pages'),prev=button('前へ',()=>{offset=Math.max(0,offset-20);void load();}),next=button('次へ',()=>{offset+=20;void load();});prev.disabled=offset===0;next.disabled=offset+20>=data.total;pages.append(prev,el('span',data.total?`${offset+1}–${Math.min(offset+20,data.total)} / ${data.total}件`:'0件'),next);host.append(pages);
    }catch(error){if(token!==epoch)return;host.replaceChildren(el('p',error.setup?'受信箱の初回設定が必要です。':error.message,'inbox-error'),button('もう一度読み込む',()=>void load()));}finally{if(token===epoch)busy=false;}
  }
  launcher?.addEventListener('click',()=>{dialog.showModal();void load();});dialog?.querySelector('[data-inbox-close]').addEventListener('click',()=>dialog.close());dialog?.addEventListener('close',()=>{epoch++;busy=false;host.replaceChildren();launcher.focus();});
})();
