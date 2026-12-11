/* 入力内容はこのページのメモリー内だけに保持。送信は本人が確認した後だけ。 */
(() => {
  'use strict';
  const cfg=window.MORJIA_CLOUD,mounts=new Set(),preview=new URLSearchParams(location.search).get('manager-preview')==='1';
  const state={name:'',email:'',subject:'',message:'',website:'',consent:false,view:'edit',busy:false,error:'',id:null};
  let available=null,loading=null;
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
  async function request(name,body){
    let response;try{response=await fetch(cfg.url.replace(/\/$/,'')+'/rest/v1/rpc/morjia_contact_'+name,{method:'POST',headers:{apikey:cfg.publishableKey,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(15000)});}catch{throw Error('送信を確認できませんでした。入力内容は残っています。通信状態を確認して、もう一度送信してください。');}
    const data=await response.json().catch(()=>null);
    if(!response.ok){if(response.status===429)throw Error('送信が続いています。少し時間を置いてからお試しください。');if(data?.code==='22023')throw Error('メールアドレスと入力内容を確認してください。');throw Error('現在フォームを利用できません。入力内容は残っています。時間を置いてお試しください。');}return data;
  }
  async function check(){if(preview)return true;if(available!==null)return available;if(!loading)loading=request('state',{}).then(value=>{available=value===true;return available;}).finally(()=>{loading=null;});return loading;}
  function refresh(){for(const host of mounts){if(!host.isConnected){mounts.delete(host);continue;}render(host);}}
  function button(text,action,cls=''){const b=el('button',text,'contact-action '+cls);b.type='button';b.addEventListener('click',action);return b;}
  function render(host){
    host.replaceChildren();host.className='morjia-contact-form';
    if(state.view==='sent'){const heading=el('h3','送信しました。');heading.tabIndex=-1;host.append(heading,el('p','お問い合わせありがとう！返信が必要な場合は、入力いただいたメールアドレスへご連絡します。'));host.append(button('別のお問い合わせを書く',()=>{Object.assign(state,{name:'',email:'',subject:'',message:'',consent:false,view:'edit',id:null,error:''});refresh();}));return;}
    if(state.view==='confirm'){
      const heading=el('h3','この内容で送信しますか？');heading.tabIndex=-1;host.append(heading);const dl=el('dl');for(const [key,label] of [['name','お名前'],['email','返信用メール'],['subject','件名'],['message','お問い合わせ内容']]){dl.append(el('dt',label),el('dd',state[key]||'未入力'));}host.append(dl);
      const actions=el('div',undefined,'contact-actions'),back=button('修正する',()=>{state.view='edit';state.error='';refresh();}),send=button(state.busy?'送信しています…':'この内容で送信',sendMessage,'contact-primary');back.disabled=send.disabled=state.busy;send.disabled||=preview;actions.append(back,send);host.append(actions);if(preview)host.append(el('p','プレビューでは送信できません。','contact-note'));
    }else{
      const form=el('form');form.noValidate=false;form.addEventListener('submit',event=>{event.preventDefault();if(state.busy)return;if(!state.message.trim()){form.querySelector('textarea').setCustomValidity('お問い合わせ内容を入力してください。');form.reportValidity();return;}state.view='confirm';state.error='';refresh();host.querySelector('h3')?.focus();});
      for(const [key,label,type,max,required] of [['name','お名前（任意）','text',80,false],['email','返信用メールアドレス','email',254,true],['subject','件名（任意）','text',120,false],['message','お問い合わせ内容','textarea',5000,true]]){
        const lab=el('label',label),input=el(type==='textarea'?'textarea':'input');input.name=key;input.setAttribute('aria-label',label);input.required=required;input.maxLength=max;input.value=state[key];if(type!=='textarea'){input.type=type;input.autocomplete=key==='email'?'email':key==='name'?'name':'off';}else input.rows=5;
        input.addEventListener('input',()=>{state[key]=input.value;state.id=null;input.setCustomValidity('');});lab.append(input);form.append(lab);
      }
      const trap=el('label','Website','contact-honey');trap.setAttribute('aria-hidden','true');const honey=el('input');honey.name='website';honey.type='text';honey.autocomplete='off';honey.tabIndex=-1;honey.value=state.website;honey.addEventListener('input',()=>{state.website=honey.value;});trap.append(honey);form.append(trap);
      form.append(el('p','入力内容はお問い合わせへの対応に利用し、管理者だけが閲覧します。','contact-note'));
      const consent=el('label',undefined,'contact-consent'),box=el('input');box.type='checkbox';box.required=true;box.checked=state.consent;box.name='consent';box.addEventListener('change',()=>{state.consent=box.checked;});consent.append(box,el('span','利用目的を確認しました'));form.append(consent);
      const next=el('button','入力内容を確認','contact-action contact-primary');next.type='submit';form.append(next);host.append(form);
    }
    if(state.error){const note=el('p',state.error,'contact-error');note.setAttribute('role','alert');host.append(note);}
  }
  async function sendMessage(){
    if(state.busy||preview)return;state.busy=true;state.error='';state.id||=crypto.randomUUID();const payload={p_id:state.id,p_name:state.name,p_email:state.email,p_subject:state.subject,p_message:state.message,p_website:state.website};refresh();
    try{const result=await request('submit',payload);if(result?.ok!==true)throw Error('送信を確認できませんでした。もう一度お試しください。');state.view='sent';Object.assign(state,{name:'',email:'',subject:'',message:'',website:'',consent:false,id:null});}
    catch(error){state.error=error.message;}finally{state.busy=false;refresh();for(const host of mounts)if(host.isConnected)host.querySelector('h3')?.focus();}
  }
  async function mount(parent){
    for(const old of mounts)if(!old.isConnected)mounts.delete(old);const host=el('div');parent.append(host);host.setAttribute('aria-label','お問い合わせフォーム');host.append(el('p','フォームを準備しています…','contact-note'));
    try{if(!await check()){host.replaceChildren(el('p','現在フォームは受付をお休みしています。','contact-note'));return;}mounts.add(host);if(host.isConnected)render(host);}catch{host.replaceChildren(el('p','フォームを読み込めませんでした。','contact-note'),button('もう一度読み込む',()=>{host.remove();void mount(parent);}));}
  }
  window.MorjiaContact={mount};
})();
