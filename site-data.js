/* 通常の内容編集は /manage/ の管理室で行います。
 * このファイルはクラウドを読み込めない場合の、公開用の予備データです。
 * 2026-12-12: 公開クラウドの revision 32 と同期しました。
 * 管理室で編集しても、このファイルは自動では更新されません。
 * パスワード・秘密鍵・非公開データは書かないでください。
 * pet / ui は従来の動作設定。auth は旧機能との互換用で無効のままです。
 */
window.SITE_DATA = {
  "site": {
    "logo": "",
    "name": "MORJIA",
    "footer": "MORJIA",
    "favicon": "",
    "description": "もるじあ　といいます。\nよろしくお願いします。"
  },
  "navigation": {
    "home": "HOME",
    "about": "ABOUT",
    "links": "LINKS",
    "works": "WORKS",
    "contact": "CONTACT",
    "gallery": "GALLERY"
  },
  "home": {
    "image": "",
    "title": "",
    "banner": "assets/morjia_banner_transparent.png",
    "tagline": "つくってあそぼ",
    "imageAlt": "",
    "bannerAlt": "MORJIA モルジア",
    "worksButton": "WORKSを見る",
    "introduction": "ゲーム、ツール、イラスト、物語、そのほか思いついたもの。\nいろいろゆるく置いていきます。\n制作にはAI棒（ChatGPT）にも手伝ってもらっています。\n\n※画像・イラスト・制作物の無断転載・無断使用はNGです。"
  },
  "about": {
    "name": "MORJIA（もるじあ）",
    "image": "assets/morjia_icon.png",
    "skills": [],
    "imageAlt": "",
    "biography": "ゲームを作ったり、ツールを作ったり、物語を考えたりしています。\nおもしろそうだと思ったものを、作り始め（て飽き）がちです。\n\n好きなもの\nゲーム・漫画\n好きなゲーム\nもういっぱいありすぎる\n好きな漫画\nありすぎて書ききれない"
  },
  "works": [
    {
      "id": "work-ef178884-c2da-4449-b578-6fdf67bd48fd",
      "title": "スリーセブン",
      "status": "TEST PLAY",
      "linkUrl": "",
      "summary": "某霊界探偵漫画から作ってみました！\n原作再現に力を入れました\n雰囲気は出たかなあと思います",
      "category": "GAME",
      "thumbnail": "",
      "description": "",
      "downloadUrl": "",
      "externalUrl": "",
      "testPlayUrl": "seven/index.html",
      "requirePlayPassword": false
    }
  ],
  "gallery": [],
  "pet": {
    "enabled": true,
    "sprite": "assets/morjia_spritesheet.webp",
    "extraSprite": "assets/morjia_extra_actions.webp",
    "label": "モルジアくんに話しかける",
    "speed": 54,
    "actions": {
      "sit": true,
      "sleep": true,
      "stretch": true,
      "groom": true,
      "peek": true
    },
    "clickMessages": [
      "にゃ。",
      "どうしたの。",
      "見てるよ。"
    ],
    "idleMessages": [
      "ふーん、そういうことね。"
    ]
  },
  "links": {
    "x": "https://x.com/morjia199",
    "itch": "",
    "items": [
      {
        "url": "https://x.com/morjia199",
        "name": "X",
        "description": ""
      }
    ],
    "steam": "",
    "custom": [],
    "github": ""
  },
  "contact": {
    "formUrl": "",
    "message": "",
    "formEnabled": true
  },
  "auth": {
    "enabled": false,
    "password": ""
  },
  "ui": {
    "emptyWorks": "公開中の作品はありません。",
    "emptyAbout": "プロフィールは準備中です。",
    "emptyLinks": "リンクは準備中です。",
    "emptyContact": "お問い合わせ先は準備中です。",
    "backToWorks": "WORKSに戻る",
    "detail": "作品詳細",
    "technologies": "使用技術",
    "screenshots": "スクリーンショット",
    "video": "動画を見る",
    "download": "ダウンロード",
    "form": "お問い合わせフォーム",
    "github": "GitHub",
    "itch": "itch.io",
    "x": "X",
    "steam": "Steam",
    "locked": "この作品の詳細にはパスワードが必要です。",
    "unlock": "パスワードを入力",
    "passwordLabel": "パスワード",
    "authTitle": "簡易パスワード",
    "authSubmit": "開く",
    "cancel": "キャンセル",
    "authError": "パスワードが違います。",
    "authUnconfigured": "パスワードが設定されていません。",
    "notFound": "ページが見つかりません。",
    "homeLink": "HOMEに戻る",
    "imageUnavailable": "画像を表示できません。",
    "skip": "本文へ移動",
    "navigationLabel": "メインナビゲーション",
    "noTitle": "名称未設定"
  }
};
