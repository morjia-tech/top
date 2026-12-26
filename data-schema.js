// 古い保存データを読み込めるようにする互換レイヤー。サーバーは自動更新しません。
(() => {
  const categories = { TOOL: 'TOOL / APP', APP: 'TOOL / APP' };
  const statuses = { '制作中': 'MAKING', '公開済み': 'RELEASED', 'テストプレイ': 'TEST PLAY' };
  window.MorjiaSchema = {
    // 公開用の保存データから、廃止したメール欄と古い簡易認証設定を除きます。
    // 管理者ログインとEdge Functionsの閲覧パスワードは別の仕組みです。
    publicData(source) {
      const data = structuredClone(source);
      delete data.auth;
      if (data.contact && typeof data.contact === 'object' && !Array.isArray(data.contact)) delete data.contact.email;
      return data;
    },
    normalize(source) {
      const data = structuredClone(source);
      data.navigation = { ...data.navigation, gallery: 'GALLERY' };
      data.works = (data.works || []).map(work => ({ ...work,
        category: categories[work.category] || work.category || '',
        status: statuses[work.status] || work.status || '',
        // 未設定の既存作品はON。明示的なfalseだけを公開プレイとして扱います。
        requirePlayPassword: work.requirePlayPassword !== false
      }));
      data.gallery = (data.gallery || []).map(item => ({ ...item,
        galleryGroup: ['オリキャラ', 'ファンアート'].includes(item.galleryGroup) ? item.galleryGroup : (item.category === 'ファンアート' ? 'ファンアート' : 'オリキャラ')
      }));
      data.contact = { ...data.contact, formEnabled: data.contact?.formEnabled !== false };
      const links = data.links || {};
      if (!Array.isArray(links.items)) {
        const names = { github: 'GitHub', itch: 'itch.io', x: 'X', steam: 'Steam' };
        links.items = Object.entries(names).filter(([key]) => links[key]).map(([key, name]) => ({ name, url: links[key], description: '' }));
        links.items.push(...(links.custom || []).map(item => ({ name: item.name || item.label || '', url: item.url || '', description: item.description || '' })));
      }
      data.links = links;
      return data;
    },
    buttonUrl(value) {
      if(typeof value!=='string'||!/^https?:[/][/]/i.test(value.trim()))return '';
      try{const u=new URL(value);return u.username||u.password?'':u.href;}catch{return '';}
    },
    validate(content) {
      const urls=[content.site?.logo,content.site?.favicon,content.home?.banner,content.home?.image,content.about?.image,content.contact?.formUrl];
      for(const work of content.works||[])urls.push(...['thumbnail','testPlayUrl','linkUrl','externalUrl','downloadUrl','videoUrl','github','itch','steam'].map(k=>work[k]),...(work.screenshots||[]));
      for(const item of content.gallery||[])urls.push(item.image);
      for(const item of content.links?.items||[])urls.push(item.url);
      for(const value of urls){if(typeof value!=='string'||!value.trim()||value.startsWith('data:image/'))continue;try{const url=new URL(value,'https://morjia-tech.github.io/top/');if(url.username||url.password)throw Error('private-url');}catch(error){if(error.message==='private-url')throw Error('ユーザー名やパスワードを含むURLは、公開データに保存できません。');}}
      const ids = new Set();
      for (const work of content.works || []) {
        if (!work.id || typeof work.id !== 'string' || ids.has(work.id)) throw new Error('作品IDは空欄にせず、重複しない値にしてください。');
        ids.add(work.id);
        if(work.buttons!==undefined){
          if(!Array.isArray(work.buttons)||work.buttons.length>200)throw Error('作品ボタンの形式が違います。');
          for(const b of work.buttons){
            if(typeof b?.name!=='string'||!b.name.trim())throw Error(work.title+' のボタンの文字を入力してください。');
            if(typeof b.url!=='string'||(b.url.trim()&&!window.MorjiaSchema.buttonUrl(b.url)))throw Error(work.title+' のボタンには、ユーザー名やパスワードを含まない https:// などのURLを入力してください。');
          }
        }
        if (work.requirePlayPassword !== undefined && typeof work.requirePlayPassword !== 'boolean') throw new Error('ゲームの閲覧パスワード設定はON／OFFで選んでください。');
      }
      if (content.gallery !== undefined && (!Array.isArray(content.gallery) || content.gallery.some(item => !item || typeof item !== 'object'))) throw new Error('GALLERYの形式が違います。');
      if (content.links?.items !== undefined && !Array.isArray(content.links.items)) throw new Error('LINKSの形式が違います。');
      if (JSON.stringify(content).length > 8000000) throw new Error('画像を含む保存データが大きすぎます。画像を小さくするか画像URLを使ってください（合計約8MBまで）。');
    }
  };
})();
