/* 詳細・プレイ画面の外側だけを、現在の夜空のサイトに合わせる。認証処理は既存のまま。 */
(() => {
  'use strict';
  if(new URLSearchParams(location.search).get('admin')==='1')return;
  document.documentElement.dataset.contentShell='night';
  document.documentElement.dataset.palette='moon';
  function route(){
    const page=location.hash.slice(1)||'home';
    if(['home','welcome','works','gallery','about','links','contact'].includes(page)){
      const address=new URL('./',location.href);address.hash=page;location.replace(address.href);return;
    }
    document.querySelector('#main').dataset.view=page.split('/')[0];
    document.querySelector('.content-night-return').href='./#'+(page.startsWith('members/')?'gallery':'works');
  }
  function brand(){document.querySelector('.content-night-brand').textContent=window.SITE_DATA.site.name||'MORJIA';}
  route();addEventListener('hashchange',route);window.SITE_READY.then(brand);addEventListener('morjia-content-updated',brand);
})();
