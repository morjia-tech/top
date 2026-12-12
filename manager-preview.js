/* 管理室の同一オリジンiframe専用。内容だけを受け取り、認証情報は受け取りません。 */
(() => {
  if(new URLSearchParams(location.search).get('manager-preview')!=='1'||parent===window)return;
  const draft=new Promise(resolve=>{
    const timer=setTimeout(()=>{removeEventListener('message',receive);resolve(null);},10000);
    function receive(event){if(event.source!==parent||event.origin!==location.origin||event.data?.type!=='morjia-manager-content'||event.data.target!=='site')return;try{window.MorjiaSchema.validate(event.data.content);clearTimeout(timer);removeEventListener('message',receive);resolve(event.data.content);}catch{}}
    addEventListener('message',receive);parent.postMessage({type:'morjia-manager-ready',target:'site'},location.origin);
  });
  window.SITE_READY=Promise.all([window.SITE_READY,draft]).then(([,content])=>{if(content)window.MorjiaCloud.apply(content);});
})();
