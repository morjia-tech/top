/* 表示担当。内容は site-data.js、認証は auth.js を参照します。 */
(async () => {
  'use strict';
  await window.SITE_READY;
  const data = window.SITE_DATA;
  const ui = data.ui;
  const main = document.querySelector('#main');
  const pages = ['home', 'works', 'gallery', 'about', 'links', 'contact'];
  let entryPromptRoute = '';
  const node = (tag, text, className) => {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (className) el.className = className;
    return el;
  };
  // 入力をHTMLとして解釈せず、安全なURLだけリンクにします。
  function safeUrl(value) {
    if (typeof value !== 'string' || !value.trim()) return '';
    try {
      const url = new URL(value, location.href);
      if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) return url.href;
      if (location.protocol === 'file:' && url.protocol === 'file:') return url.href;
    } catch { /* 不正なURLは非表示 */ }
    return '';
  }
  function link(label, url, className) {
    const href = safeUrl(url);
    if (!href) return null;
    const el = node('a', label, className); el.href = href;
    return el;
  }
  function image(path, alt, className) {
    const src = typeof path === 'string' && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(path) ? path : safeUrl(path);
    if (!src) return null;
    const img = node('img', undefined, className);
    img.src = src; img.alt = alt || ''; img.loading = 'lazy';
    img.addEventListener('error', () => img.replaceWith(node('p', ui.imageUnavailable, 'meta')), { once: true });
    return img;
  }
  function append(parent, child) { if (child) parent.append(child); }
  function copy(parent, text) { if (text) parent.append(node('p', text, 'copy')); }
  function tags(parent, items) {
    if (!items?.length) return;
    const list = node('ul', undefined, 'tags');
    items.forEach(text => list.append(node('li', text))); parent.append(list);
  }
  function empty(text) { main.append(node('p', text, 'empty')); }
  function heading(title) { main.append(node('h1', title, 'section-title')); }
  // 小さなゲーム風アイコン。作品画像や管理データは変更しません。
  function gameIcon(name) {
    const paths = {
      works: 'M4 5h8v1h2v2h1v5h-3v-2H4v2H1V8h1V6h2zm0 2v1H3v1h1v1h1V9h1V8H5V7zm7 1v2h2V8z',
      gallery: 'M1 2h14v12H1zm2 2v7l3-3 3 3 2-2 2 2V4zm6 1h2v2H9z',
      about: 'M3 2h2v2h6V2h2v2h1v7h-1v2h-2v1H5v-1H3v-2H2V4h1zm2 4v2h2V6zm4 0v2h2V6zM5 10v1h2v-1zm4 0v1h2v-1z',
      links: 'M8 2h5v1h1v5h-1v1h-2V7h1V4H9v1H7V3h1zM3 7h2v2H4v3h3v-1h2v2H8v1H3v-1H2V8h1zm3 2 3-3h2v2l-3 3H6z',
      contact: 'M1 3h14v10H1zm2 2v1h1v1h1v1h2v1h2V8h2V7h1V6h1V5zm0 3v3h3V9H4V8zm7 1v2h3V8h-1v1z',
      tools: 'M2 3h5v2H4v6h8V9h2v4H2zm7-2h6v6h-2V4l-5 5-1-1 5-5H9z'
    };
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 16 16'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('class', 'game-icon');
    const path = document.createElementNS(svg.namespaceURI, 'path'); path.setAttribute('d', paths[name] || paths.works); path.setAttribute('fill-rule', 'evenodd'); svg.append(path); return svg;
  }
  function workHref(work) { return '#work/' + encodeURIComponent(work.id); }
  function renderHome() {
    const section = node('section', undefined, 'home');
    const welcome = node('div', undefined, 'home-copy');
    welcome.append(node('h1', data.home.title || data.site.name, 'section-title home-title'));
    copy(welcome, data.home.introduction);
    append(welcome, image(data.home.image, data.home.imageAlt, 'feature-image'));
    section.append(welcome);
    const menu = node('nav', undefined, 'home-menu'); menu.setAttribute('aria-label', '各ページへのリンク');
    pages.filter(page => page !== 'home').forEach((page, index) => {
      const anchor = node('a', undefined, 'home-menu-link'); anchor.href = '#' + page;
      anchor.append(gameIcon(page), node('span', data.navigation[page], 'menu-label'));
      const number = node('span', String(index + 1).padStart(2, '0'), 'menu-number'); number.setAttribute('aria-hidden', 'true'); anchor.append(number); menu.append(anchor);
    });
    section.append(menu);
    main.append(section);
    if (data.works.length) {
      const preview = node('section', undefined, 'home-works'); preview.setAttribute('aria-label', data.navigation.works);
      preview.append(node('h2', data.navigation.works, 'collection-title'));
      const grid = node('div', undefined, 'grid work-grid');
      data.works.slice(0, 2).forEach(work => grid.append(workCard(work))); preview.append(grid); main.append(preview);
    }
  }
  function workCard(work) {
    const card = node('article', undefined, 'card work-card');
    const cover = node('a', undefined, 'work-cover'); cover.href = workHref(work); cover.setAttribute('aria-label', (work.title || ui.noTitle) + 'の詳細');
    const thumbnail = image(work.thumbnail, work.title);
    if (thumbnail) cover.append(thumbnail);
    else { cover.classList.add('work-cover-empty'); cover.append(gameIcon(work.category === 'GAME' ? 'works' : 'tools')); }
    card.append(cover);
    const body = node('div', undefined, 'card-content');
    const meta = node('div', undefined, 'work-meta');
    if (work.category) { const category = node('a', work.category, 'meta work-category'); category.href = workHref(work); meta.append(category); }
    if (work.status) { const status = node('span', work.status, 'status-badge'); status.dataset.state = work.status; meta.append(status); }
    if (meta.children.length) body.append(meta);
    const title = node('h2'); const detail = node('a', work.title || ui.noTitle); detail.href = workHref(work); title.append(detail); body.append(title);
    copy(body, work.summary);
    const actions = node('div', undefined, 'work-actions');
    if (canPlay(work)) { const play = node('a', 'TEST PLAY', 'button'); play.href = '#play/' + encodeURIComponent(work.id); actions.append(play); }
    if (window.MorjiaMemberContent.forWork(work.id).length) { const members = node('a', '限定コンテンツ', 'button secondary'); members.href = workHref(work); actions.append(members); }
    if (actions.children.length) body.append(actions);
    card.append(body); return card;
  }
  function renderWorks() {
    heading(data.navigation.works);
    if (!data.works.length) return empty(ui.emptyWorks);
    const grid = node('div', undefined, 'grid work-grid');
    data.works.forEach(work => grid.append(workCard(work)));
    main.append(grid);
  }
  function renderAbout() {
    heading(data.navigation.about);
    const layout = node('section', undefined, 'about-layout');
    const text = node('div', undefined, 'about-copy');
    if (data.about.name) text.append(node('h2', data.about.name));
    copy(text, data.about.biography); tags(text, data.about.skills); layout.append(text);
    append(layout, image(data.about.image, data.about.imageAlt || data.about.name, 'feature-image')); main.append(layout);
    if (!data.about.biography && !data.about.image && !data.about.skills.length) empty(ui.emptyAbout);
  }
  function renderLinks() {
    heading(data.navigation.links);
    const list = node('ul', undefined, 'link-list');
    const entries = data.links.items || [];
    entries.forEach(entry => {
      const anchor = link(entry.name || entry.url, entry.url);
      if (anchor) { const item = node('li'); item.append(anchor); copy(item, entry.description); list.append(item); }
    });
    if (list.children.length) main.append(list); else empty(ui.emptyLinks);
  }
  function renderContact() {
    heading(data.navigation.contact);
    copy(main, data.contact.message);
    const actions = node('div', undefined, 'actions');
    append(actions, link(ui.form, data.contact.formUrl, 'button secondary'));
    if(data.contact.formEnabled!==false&&window.MorjiaContact)void window.MorjiaContact.mount(main);
    if (actions.children.length) main.append(actions); else if(data.contact.formEnabled===false||!window.MorjiaContact)empty(ui.emptyContact);
  }
  function renderDetail(id) {
    const work = data.works.find(item => item.id === id);
    if (!work) return notFound();
    const back = node('a', ui.backToWorks, 'back'); back.href = '#works'; main.append(back);
    heading(work.title || ui.noTitle);
    document.title = `${work.title || ui.noTitle} | ${data.site.name}`;
    if (workEntryLocked(work)) return;
    if (!window.SiteAuth.isAllowed(work, 'details')) {
      copy(main, ui.locked);
      const button = node('button', ui.unlock);
      button.addEventListener('click', async () => {
        const route = location.hash;
        if (await window.SiteAuth.request(work, 'details')) {
          if (location.hash === route) render();
        }
      });
      main.append(button); return;
    }
    // 別タブに開いた入口で認証を終えてから、そのタブを作品本体へ移す。
    if (new URLSearchParams(location.search).get('open') === '1') {
      const target = (work.category === 'GAME' ? [work.testPlayUrl, work.linkUrl, work.externalUrl] : [work.linkUrl, work.externalUrl]).map(safeUrl).find(Boolean);
      if (target && target !== location.href) { location.replace(target); return; }
    }
    copy(main, work.description || work.summary);
    append(main, image(work.thumbnail, work.title, 'feature-image'));
    if (work.technologies?.length) { main.append(node('h2', ui.technologies)); tags(main, work.technologies); }
    if (work.screenshots?.length) {
      const gallery = node('div', undefined, 'gallery');
      work.screenshots.forEach(shot => {
        const img = image(typeof shot === 'string' ? shot : shot.src, shot.alt || '');
        if (!img) return;
        const figure = node('figure'); figure.append(img);
        if (shot.caption) figure.append(node('figcaption', shot.caption));
        gallery.append(figure);
      });
      if (gallery.children.length) { main.append(node('h2', ui.screenshots), gallery); }
    }
    const actions = node('div', undefined, 'actions');
    append(actions, link(ui.video, work.videoUrl, 'button secondary'));
    append(actions, link('リンク', work.linkUrl, 'button secondary'));
    append(actions, link('外部サイト', work.externalUrl, 'button secondary'));
    if (canPlay(work)) { const play = node('a', 'このサイトで遊ぶ', 'button'); play.href = '#play/' + encodeURIComponent(work.id); actions.append(play); }
    ['github', 'itch', 'steam'].forEach(key => append(actions, link(ui[key], work[key], 'button secondary')));
    if (safeUrl(work.downloadUrl)) {
      if (window.SiteAuth.isAllowed(work, 'download')) append(actions, link(ui.download, work.downloadUrl, 'button'));
      else {
        const button = node('button', ui.download);
        button.addEventListener('click', async () => {
          const route = location.hash;
          if (await window.SiteAuth.request(work, 'download')) {
            if (location.hash === route) render(); // 解除後に実リンクを表示。自動ダウンロードしない。
          }
        });
        actions.append(button);
      }
    }
    if (actions.children.length) main.append(actions);
    window.MorjiaMemberContent.forWork(work.id).forEach(entry => window.MorjiaMemberContent.mount(main, entry));
  }
  function notFound() {
    heading(ui.notFound);
    const back = node('a', ui.homeLink); back.href = '#home'; main.append(back);
  }
  function canPlay(work) { return work.category === 'GAME' && work.status === 'TEST PLAY' && safeUrl(work.testPlayUrl); }
  // サイト内のゲーム入口だけを切り替える設定。非公開ファイルの認証とは独立。
  function requiresEntryPassword(work) { return !(work.category === 'GAME' && safeUrl(work.testPlayUrl) && work.requirePlayPassword === false); }
  function workEntryLocked(work) {
    if (!requiresEntryPassword(work)) return false;
    if (window.MorjiaMembers.valid()) return false;
    const route = location.hash;
    copy(main, '作品を見るには、閲覧パスワードを入力してください。');
    const open = node('button', 'パスワードを入力'); open.type = 'button'; main.append(open);
    const enter = async () => {
      if (location.hash !== route) return;
      if (await window.MorjiaMembers.ensure()) {
        if (location.hash === route) render(false);
      }
    };
    open.addEventListener('click', enter);
    // Open once per route entry. Cancel leaves a retry button, without looping.
    if (entryPromptRoute !== route) {
      entryPromptRoute = route;
      setTimeout(enter, 0);
    }
    return true;
  }
  function renderPlay(id) {
    const work = data.works.find(item => item.id === id);
    if (!work || !canPlay(work)) return notFound();
    if (requiresEntryPassword(work) && !window.MorjiaMembers.valid()) return renderDetail(id);
    if (!window.SiteAuth.isAllowed(work, 'details')) return renderDetail(id);
    const back = node('a', '作品詳細に戻る', 'back'); back.href = workHref(work); main.append(back);
    heading(work.title || ui.noTitle);
    const frame = node('iframe', undefined, 'game-frame');
    frame.title = work.title || 'TEST PLAY'; frame.src = safeUrl(work.testPlayUrl);
    frame.setAttribute('sandbox', 'allow-scripts allow-pointer-lock');
    frame.allow = 'fullscreen; gamepad'; frame.allowFullscreen = true;
    main.append(frame);
    copy(main, '表示されない場合は、別画面でゲームを開いてください。');
    const external = link('ゲームを別画面で開く', work.testPlayUrl, 'button secondary');
    external.target = '_blank'; external.rel = 'noopener noreferrer'; main.append(external);
  }
  function renderGallery() {
    heading(data.navigation.gallery);
    for (const group of ['オリキャラ', 'ファンアート']) {
    const section = node('section', undefined, 'gallery-section');
    section.append(node('h2', group));
    const grid = node('div', undefined, 'grid gallery-grid');
    data.gallery.filter(item => item.galleryGroup === group).forEach(item => {
      const img = image(item.image, item.title || item.comment || '', 'gallery-thumb');
      if (!img) return;
      const button = node('button', undefined, 'card gallery-card');
      button.setAttribute('aria-label', (item.title || '画像') + 'を拡大');
      button.append(img);
      const body = node('div', undefined, 'card-content');
      if (item.title) body.append(node('h2', item.title));
      if (item.category) body.append(node('p', item.category, 'meta'));
      copy(body, item.comment); if (body.children.length) button.append(body);
      button.addEventListener('click', () => {
        const modal = node('dialog', undefined, 'lightbox'); modal.setAttribute('aria-label', item.title || '画像の拡大表示');
        append(modal, image(item.image, item.title || item.comment || ''));
        copy(modal, item.title); copy(modal, item.comment);
        const close = node('button', '閉じる', 'secondary'); close.addEventListener('click', () => modal.close());
        modal.append(close); modal.addEventListener('close', () => { modal.remove(); button.focus(); });
        modal.addEventListener('click', event => { if (event.target === modal) { const r = modal.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) modal.close(); } });
        document.body.append(modal); modal.showModal(); close.focus();
      });
      grid.append(button);
    });
    if (grid.children.length) section.append(grid); else section.append(node('p', '公開中の画像はありません。', 'empty'));
    main.append(section);
    }
    window.MorjiaMemberContent.gallery(main);
  }
  function render(focus = true) {
    let route;
    try { route = decodeURIComponent(location.hash.slice(1)) || 'home'; } catch { route = ''; }
    main.replaceChildren();
    window.MorjiaMemberContent.release();
    const banner = image(data.home.banner, data.home.bannerAlt, 'brand-banner');
    if (banner) {
      banner.loading = 'eager';
      const header = node('div', undefined, 'page-banner'); header.append(banner);
      if (data.home.tagline) header.append(node('p', data.home.tagline, 'tagline'));
      main.append(header);
    }
    document.title = `${data.navigation[route] || ui.detail} | ${data.site.name}`;
    const active = /^(work|play)\//.test(route) ? 'works' : route;
    main.dataset.page = active;
    if (active !== 'works' || route === 'works') entryPromptRoute = '';
    document.querySelectorAll('nav a').forEach(anchor => {
      if (anchor.hash === '#' + active) anchor.setAttribute('aria-current', 'page');
      else anchor.removeAttribute('aria-current');
    });
    const views = { home: renderHome, works: renderWorks, gallery: renderGallery, about: renderAbout, links: renderLinks, contact: renderContact };
    if (views[route]) views[route]();
    else if (route.startsWith('work/')) renderDetail(route.slice(5));
    else if (route.startsWith('play/')) renderPlay(route.slice(5));
    else if (route.startsWith('members/')) window.MorjiaMemberContent.page(main, route.slice(8));
    else notFound();
    if (focus) { main.focus({ preventScroll: true }); window.scrollTo(0, 0); }
  }
  function renderChrome() {
  document.querySelector('meta[name="description"]').content = data.site.description;
  const favicon = safeUrl(data.site.favicon);
  if (favicon) document.querySelector('link[rel="icon"]').href = favicon;
  const brand = document.querySelector('#brand');
  brand.replaceChildren();
  const logo = image(data.site.logo, data.site.name);
  if (logo) brand.append(logo); else brand.textContent = data.site.name;
  document.querySelector('#footer').textContent = data.site.footer;
  document.querySelector('.skip-link').textContent = ui.skip;
  const navigation = document.querySelector('#navigation'); navigation.setAttribute('aria-label', ui.navigationLabel);
  navigation.replaceChildren();
  pages.forEach(page => { const anchor = node('a', data.navigation[page]); anchor.href = '#' + page; navigation.append(anchor); });
  }
  renderChrome();
  addEventListener('morjia-content-updated', () => { renderChrome(); render(false); });
  document.querySelector('.skip-link').addEventListener('click', event => { event.preventDefault(); main.focus(); });
  addEventListener('hashchange', () => render());
  addEventListener('morjia-members-catalog', () => render(false));
  addEventListener('morjia-members-session', () => {
    // Clear an open work detail immediately on logout/expiry; public pages stay put.
    if (!window.MorjiaMembers.valid() && /^#(?:work|play)\//.test(location.hash)) {
      let id;
      try { id = decodeURIComponent(location.hash.slice(6)); } catch { return; }
      const work = data.works.find(item => item.id === id);
      // OFFのゲームは別の閲覧セッションが切れても再読み込みしない。
      if (work && !requiresEntryPassword(work)) return;
      entryPromptRoute = location.hash; render(false);
    }
  });
  render(false);
})();
