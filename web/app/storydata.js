// 故事模式的角色、章節、關卡、對話與目標。
// 只放資料；判定與畫面由 story.js 處理。目標型別說明見 story.js 的 GOALS。

// 角色頭像是簡單的平面插畫，不描繪任何真實人物。
const face=(bg,skin,hair,extra='')=>`<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="${bg}"/>${hair}<ellipse cx="32" cy="36" rx="14" ry="15" fill="${skin}"/>${extra}<circle cx="26.5" cy="35" r="1.8" fill="#2a1e17"/><circle cx="37.5" cy="35" r="1.8" fill="#2a1e17"/><path d="M27.5 42.5q4.5 3.4 9 0" stroke="#8a3a2a" stroke-width="1.8" fill="none" stroke-linecap="round"/><circle cx="23.5" cy="40" r="2.6" fill="#f2a08a" opacity=".55"/><circle cx="40.5" cy="40" r="2.6" fill="#f2a08a" opacity=".55"/></svg>`;
const PEOPLE={
 granny:{name:'秀英阿嬤',color:'#c9442f',svg:face('#f6dcb8','#f3cba3','<circle cx="32" cy="15" r="7" fill="#b9b4ae"/><ellipse cx="32" cy="27" rx="16" ry="11" fill="#cfcac3"/>','<circle cx="26.5" cy="35" r="4.6" fill="none" stroke="#6b4a2a" stroke-width="1.4"/><circle cx="37.5" cy="35" r="4.6" fill="none" stroke="#6b4a2a" stroke-width="1.4"/><path d="M31 35h2" stroke="#6b4a2a" stroke-width="1.4"/><path d="M18 62q14-14 28 0" fill="#7a4aa0"/>')},
 vet:{name:'林醫師',color:'#2f6f73',svg:face('#d4ebee','#f1c9a0','<path d="M17 34q-1-19 15-19t15 19q-3-9-15-10-12 1-15 10z" fill="#2a2220"/>','<path d="M16 64q16-18 32 0" fill="#fff"/><path d="M28 50l4 6 4-6" fill="none" stroke="#9fb8bb" stroke-width="2"/><path d="M24 52q0 8 6 8" stroke="#4a6a70" stroke-width="1.6" fill="none"/>')},
 keeper:{name:'保育員阿凱',color:'#4a7a3a',svg:face('#dce8c8','#d9a77c','<path d="M16 30q2-15 16-15t16 15z" fill="#8a7a4a"/><path d="M14 29h36" stroke="#6a5a34" stroke-width="3" stroke-linecap="round"/>','<path d="M16 64q16-18 32 0" fill="#4a7a3a"/><rect x="36" y="54" width="6" height="4" rx="1" fill="#e6d8a8"/>')},
 me:{name:'你',color:'#7a5ab0',svg:'<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="#e8dcf4"/><circle cx="32" cy="27" r="10" fill="#a58cc8"/><path d="M14 58q18-24 36 0" fill="#a58cc8"/></svg>'},
 narr:{name:'',color:'#76614f',svg:''},
};
// 貓的頭像依花色上色。
const catFace=(c1,c2)=>`<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="g${c1.slice(1)}" x1="0" y1="0" x2="1" y2="1"><stop offset=".55" stop-color="${c1}"/><stop offset=".55" stop-color="${c2}"/></linearGradient></defs><circle cx="32" cy="32" r="32" fill="#fff3e6"/><path d="M15 28l3-15 11 9zM49 28l-3-15-11 9z" fill="${c1}"/><ellipse cx="32" cy="37" rx="18" ry="15" fill="url(#g${c1.slice(1)})"/><ellipse cx="25" cy="35" rx="2.6" ry="3.4" fill="#e8c04a"/><ellipse cx="39" cy="35" rx="2.6" ry="3.4" fill="#e8c04a"/><ellipse cx="25" cy="35" rx=".9" ry="2.8" fill="#1a1410"/><ellipse cx="39" cy="35" rx=".9" ry="2.8" fill="#1a1410"/><path d="M30 41.5h4l-2 2z" fill="#d07a7a"/><path d="M14 40h9M14 44h9M41 40h9M41 44h9" stroke="#fff" stroke-width=".9" opacity=".8"/></svg>`;

const CHAPTERS=[
 {id:1,title:'第一章　巷弄篇',sub:'阿嬤的託付',blurb:'秀英阿嬤要住院一陣子，把巷子裡的五隻街貓託付給你。'},
 {id:2,title:'第二章　收容中心篇',sub:'大貓的信任',blurb:'南部的野生動物收容中心需要人手：幫被救出來的大貓做醫療訓練。'},
 {id:3,title:'終章',sub:'回家',blurb:'三個月後，你回到港邊小鎮。'},
];

// 目標：main 全部完成即過關；bonus 各給一顆星（主目標也給一顆，共三顆）。
// maxBites：被咬到這個次數就失敗；night：此關固定夜晚。
const LEVELS=[
{id:'1-1',ch:1,animal:'orange',nick:'阿橘',title:'第一次見面',maxBites:3,
 intro:[['narr','搬到港邊小鎮的第一個週末，你推開了「秀英雜貨」的玻璃門。'],
  ['granny','啊你就是動物醫院介紹來的志工喔？來來來，先坐。'],
  ['granny','阿嬤下個月要去開膝蓋，要住院一陣子。巷子裡這幾隻貓，我餵了二十年，放不下心啦。'],
  ['granny','林醫師說要幫牠們做健康檢查、打預防針。可是貓仔不給生人摸，抓不到就沒辦法。'],
  ['granny','先從阿橘開始。牠最好相處，你就當作練習。'],
  ['granny','記住喔——從頭往尾巴，順著毛，慢慢摸。按住拖曳就可以摸，鍵盤按住空白鍵也行。'],
  ['cat','喵～']],
 goals:[{type:'zone',zone:'back',n:5,label:'順著毛摸背 5 秒'},{type:'happy',n:75,label:'讓阿橘的舒服值達到 75'}],
 bonus:[{type:'squint',n:3,label:'讓牠瞇眼 3 秒'},{type:'noBite',label:'一次都沒被咬'}],
 tips:['逆毛摸（由尾巴往頭）毛會翹起來，牠會不舒服。','摸太久會累積煩躁，放手讓牠休息一下再摸。'],
 outro:[['granny','你看你看，牠在呼嚕了！'],['granny','阿橘這款的，摸久就會黏你。明天開始，巷子裡的就拜託你了。'],['me','我會好好照顧牠們的。']]},

{id:'1-2',ch:1,animal:'tabby',nick:'虎妞',title:'廟口的守門員',maxBites:3,
 intro:[['narr','廟口的石階是虎妞的地盤。香客來來去去，牠只懶洋洋地抬了一下眼皮。'],
  ['granny','虎妞喔，愛人家摸頭、摸下巴，拍拍尾巴根，屁股就翹起來。'],
  ['granny','但是肚子不行。牠翻過來給你看，不代表給你摸。'],
  ['me','頭、下巴、尾巴根……肚子不行。記住了。'],
  ['granny','下巴在頭的下方，鍵盤按住 C 也可以摸。']],
 goals:[{type:'zone',zone:'chin',n:4,label:'摸下巴 4 秒'},{type:'zone',zone:'head',n:3,label:'摸頭 3 秒'}],
 bonus:[{type:'butt',n:1.5,label:'拍尾巴根，讓屁股翹起來'},{type:'noBite',label:'一次都沒被咬'}],
 tips:['頭在臉上方，下巴在嘴巴下面。','尾巴根是背的最後面、尾巴開始的地方。'],
 outro:[['narr','虎妞把頭往你手心一頂，像是在說：「還算及格。」'],['granny','廟公說虎妞比他還準時，每天早上都來報到。哈哈。']]},

{id:'1-3',ch:1,animal:'black',nick:'小墨',title:'夜市的影子',maxBites:3,night:true,
 intro:[['narr','晚上九點，夜市的燈全亮了。騎樓下，有一雙金色的眼睛。'],
  ['granny','小墨黑嚕嚕的，毛炸起來你也看不出來。要看耳朵，看尾巴。'],
  ['granny','還有喔，摸到牠開始不耐煩，就要先停手，等牠冷靜，再繼續。這叫做「看臉色」。'],
  ['me','讓牠有點煩、再讓牠冷靜下來……是要我練習停手？'],
  ['granny','對啦！會停手的人，貓仔才會信任你。']],
 goals:[{type:'calm',hi:50,lo:20,label:'練習停手：煩躁超過 50 後，讓牠冷靜到 20 以下'},{type:'happy',n:70,label:'舒服值達到 70'}],
 bonus:[{type:'noBite',label:'一次都沒被咬'},{type:'rub',n:2,label:'讓牠用頭蹭你的手 2 秒'}],
 tips:['看到「背上的皮在抖」就放手，煩躁值會慢慢下降。','摸臉頰，牠會用頭蹭你的手。'],
 outro:[['narr','小墨跳上攤車旁的紙箱，慢慢瞇起了眼睛。'],['granny','鹽酥雞的老闆說，小墨今天沒有去偷吃，因為忙著給你摸。']]},

{id:'1-4',ch:1,animal:'tux',nick:'紳士',title:'翻肚的陷阱',maxBites:3,
 intro:[['narr','便利商店的自動門「叮咚」一聲打開。紳士躺在腳踏墊上，像一位等人開門的管家。'],
  ['me','聽說紳士很愛翻肚？'],
  ['granny','不要被騙！那是陷阱！紳士翻肚是要你伸手，然後——啊嗚。'],
  ['granny','讓牠舒服到自己翻過來，然後忍住，不要摸肚子。摸頭、摸下巴就好。']],
 goals:[{type:'flip',n:1,label:'讓紳士舒服到翻肚'},{type:'flipCalm',n:8,label:'翻肚時忍住不摸肚子 8 秒'}],
 bonus:[{type:'noBite',label:'一次都沒被咬'},{type:'under',n:60,label:'60 秒內完成'}],
 tips:['翻肚需要很舒服、又一點都不煩躁。摸一陣子就停一下。','翻肚以後，手離開肚子就好，等時間到。'],
 outro:[['narr','紳士四腳朝天，打了一個大呵欠。你的手，乖乖停在牠的下巴。'],['granny','厲害！你是第一個沒被紳士騙到的人。']]},

{id:'1-5',ch:1,animal:'calico',nick:'三妹',title:'三合院的女王',maxBites:3,
 intro:[['narr','小鎮盡頭的三合院，住著一位脾氣很大的女王。'],
  ['granny','三妹是我第一隻餵的貓生的。牠媽媽脾氣就很大，牠更大。'],
  ['vet','你好，我是林醫師。阿嬤一直跟我誇你。'],
  ['vet','下禮拜要幫三妹打預防針。如果牠肯讓你連續摸滿二十秒，打針就不會那麼難。'],
  ['vet','三花幾乎都是母貓，個性鮮明。下巴是她的最愛，其他地方要很小心。']],
 goals:[{type:'run',n:20,label:'連續撫摸 20 秒不被咬'},{type:'happy',n:70,label:'舒服值達到 70'}],
 bonus:[{type:'noBite',label:'一次都沒被咬'},{type:'squint',n:5,label:'讓牠瞇眼 5 秒'}],
 tips:['「連續撫摸」中途放手不會歸零，被咬才會。','三妹最愛下巴，背也可以，尾巴根和肚子不要碰。'],
 outro:[['narr','三妹把下巴擱在你的手背上，打起了呼嚕。'],
  ['vet','……我在這裡照顧她三年，她從來沒讓我這樣摸過。'],
  ['vet','你有沒有興趣幫一個比較……特別的忙？南部的野生動物收容中心需要人手。'],
  ['granny','去啦去啦！阿嬤住院這段時間，巷子我拜託里長幫忙看。']]},

{id:'2-1',ch:2,animal:'puma',nick:'小美',title:'山岩上的新住民',maxBites:2,
 intro:[['narr','南部的山裡，有一座專門收容被查扣野生動物的中心。'],
  ['keeper','歡迎！我是保育員阿凱。林醫師說你很會跟貓相處？'],
  ['keeper','先說清楚：這裡的孩子都是從非法飼養、走私案救出來的。牠們不是寵物，一輩子都不會是。'],
  ['keeper','我們做的是「醫療訓練」：讓牠們習慣人的手，抽血、檢查的時候才不會那麼害怕。每一步都有保護措施。'],
  ['keeper','（小聲）現實裡看到野生動物，千萬不要伸手喔。這裡是遊戲，才讓你摸。'],
  ['keeper','小美是美洲獅，會呼嚕的貓科裡最大的。個性溫和，但每一下都要慢。']],
 goals:[{type:'zone',zone:'back',n:6,label:'慢慢摸背 6 秒'},{type:'happy',n:75,label:'舒服值達到 75'}],
 bonus:[{type:'noBite',label:'一次都沒被咬'},{type:'noRough',label:'全程不要太快太用力'}],
 tips:['大貓的煩躁值看不到了，要看尾巴和表情。','手移動太快會被當成攻擊，慢慢摸。'],
 outro:[['keeper','牠在呼嚕！你聽到了嗎？剛來的時候，牠連看都不敢看人。'],['narr','小美的尾巴尖，輕輕捲了一下。']]},

{id:'2-2',ch:2,animal:'serval',nick:'大耳',title:'草叢裡的雷達',maxBites:2,
 intro:[['keeper','大耳是藪貓，非洲草原的跳高選手，耳朵大到聽得見地底下的老鼠。'],
  ['keeper','牠會呼嚕，可是對碰觸超級敏感。看牠的耳朵：耳朵往後壓，就是不爽了。'],
  ['keeper','還有，尾巴絕對不要碰。']],
 goals:[{type:'squint',n:6,label:'讓大耳瞇眼累積 6 秒'}],
 bonus:[{type:'noBite',label:'一次都沒被咬'},{type:'noZone',zone:'tail',label:'完全不碰尾巴'}],
 tips:['大耳最喜歡下巴。頭反而普通。','瞇眼要一邊摸、一邊舒服才會出現；牠轉頭盯你時就放手。'],
 outro:[['keeper','耳朵是放鬆的！牠真的喜歡你。'],['narr','夕陽把大耳的耳朵照得像兩片透光的葉子。']]},

{id:'2-3',ch:2,animal:'tiger',nick:'阿虎',title:'溪邊的噗噗聲',maxBites:2,
 intro:[['keeper','阿虎是從私人動物園查扣來的。剛來的時候瘦得只剩骨頭。'],
  ['keeper','老虎不會呼嚕。牠開心的時候，會用鼻子「噗噗」噴氣，英文叫 chuff。'],
  ['keeper','聽到噗噗聲，就是牠在跟你打招呼。'],
  ['me','那我要讓牠多打幾次招呼。']],
 goals:[{type:'chuff',n:3,label:'聽到阿虎噴氣 3 次'}],
 bonus:[{type:'noBite',label:'一次都沒被咬'},{type:'noZone',zone:'paw',label:'不碰腳掌'}],
 tips:['要先讓牠舒服，噴氣才會出現。','背和下巴最安全；肚子、尾巴、腳掌都不要碰。'],
 outro:[['keeper','三次！牠對我也才噴兩次而已，我有點吃醋。'],['narr','溪水嘩啦嘩啦。阿虎閉上了眼睛。']]},

{id:'2-4',ch:2,animal:'leopard',nick:'影子',title:'月光下的考驗',maxBites:2,night:true,
 intro:[['narr','夜裡的收容中心很安靜，只剩下蟲鳴。'],
  ['keeper','影子是最難的一隻。花豹煩躁的時候幾乎不動聲色，警告又小又短。'],
  ['keeper','尾巴尖抽一下、身體僵住，就停。'],
  ['keeper','明天獸醫要幫牠做健康檢查。如果牠今晚能放鬆讓你摸，明天就不用麻醉。']],
 goals:[{type:'run',n:20,label:'連續撫摸 20 秒不被咬'},{type:'happy',n:60,label:'舒服值達到 60'}],
 bonus:[{type:'noBite',label:'一次都沒被咬'},{type:'under',n:150,label:'150 秒內完成'}],
 tips:['每次只摸幾秒就停一下，讓牠一直保持冷靜。','訊息出現「尾巴尖輕輕抽了一下」就是警告。'],
 outro:[['narr','影子把頭靠在岩石上，金色的眼睛慢慢閉起來。'],['keeper','……成功了。明天的檢查，不用麻醉了。'],['keeper','謝謝你。對牠們來說，少一次麻醉，就少一次風險。']]},

{id:'3-1',ch:3,animal:'orange',nick:'阿橘',title:'阿嬤回來了',maxBites:3,
 intro:[['narr','三個月後，你回到港邊小鎮。'],
  ['granny','啊！你回來啦！阿嬤的膝蓋換好了，可以自己走到巷口了！'],
  ['granny','林醫師說，巷子的貓都檢查完、打完針了。虎妞還被廟公收養了喔。'],
  ['granny','阿橘一直在等你。你看，牠躺在老位置。'],
  ['granny','貓仔只讓最信任的人摸肚子。去吧。']],
 goals:[{type:'flip',n:1,label:'讓阿橘翻肚'},{type:'bellyPet',n:5,label:'摸阿橘的肚子 5 秒'}],
 bonus:[{type:'noBite',label:'一次都沒被咬'},{type:'squint',n:4,label:'讓牠瞇眼 4 秒'}],
 tips:['翻肚需要很舒服、又不煩躁。','阿橘是少數肚子可以摸的貓，慢慢摸。'],
 outro:[['narr','阿橘翻過身，軟綿綿的肚子在陽光下一起一伏。'],['granny','牠在說「歡迎回家」啦。'],['granny','以後啊，巷子這些貓，就交給你了。'],['narr','——全劇終。謝謝你陪牠們走完這段路。']]},
];

export { PEOPLE, CHAPTERS, LEVELS, catFace };
