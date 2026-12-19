// 定義九隻動物的個性及部位提示。
// 其他模組用動物代號取得設定，用部位名稱取得文字。

// hand：玩家的手相對於動物的大小。依真實頭身長換算（家貓約 46 公分），
// 稍微壓縮差距讓老虎關的手仍看得清楚：0.8 ×（46 ÷ 頭身長）^0.85。
const AN=[
{id:'orange',hand:0.8,g:1,name:'橘貓',stars:1,sw:'#e8913a,#b5601b',pref:{head:1,chin:1.4,back:1,rump:1,belly:.4,tail:-.8,paw:-.4},tol:14,over:.8,irr:.7,hap:1.3,warn:1,sound:'purr',look:3,tip:'台灣街頭最常見的親人代表。脾氣好，連肚子都願意讓你摸一下。'},
{id:'tabby',hand:0.8,g:1,name:'虎斑',stars:2,sw:'#9b8670,#3f3226',pref:{head:1,chin:1.4,back:.9,rump:.8,belly:-1.2,tail:-1,paw:-.6},tol:10,tip:'米克斯經典花色。喜歡被摸頭、摸下巴、拍尾巴根，肚子先不要。'},
{id:'calico',hand:0.86,g:1,name:'三花',stars:3,sw:'#f5efe6,#e2873a',pref:{head:.9,chin:1.5,back:.6,rump:-.4,belly:-1.6,tail:-1.1,paw:-.7},tol:7,over:1.3,irr:1.2,hap:.9,tip:'幾乎都是母貓，個性鮮明、說翻臉就翻臉。下巴是她的最愛。'},
{id:'black',hand:0.82,g:1,name:'黑貓',stars:2,sw:'#2b2623,#151210',pref:{head:1.2,chin:1.3,back:1,rump:.6,belly:-1.2,tail:-1,paw:-.6},tol:10,tip:'安靜又黏人。黑毛看不出炸毛，要多注意耳朵和尾巴。'},
{id:'tux',hand:0.69,g:1,name:'賓士',stars:3,sw:'#26221f,#f6f2ec',pref:{head:1,chin:1.3,back:.9,rump:.5,belly:-1.8,tail:-1.1,paw:-.8},tol:8,over:1.2,irr:1.1,tip:'黑白「穿西裝」的貓。很愛翻肚——但那幾乎都是陷阱。'},
{id:'serval',hand:0.47,g:2,name:'藪貓',stars:4,sw:'#dcac5e,#1e1712',pref:{head:.4,chin:1.3,back:.7,rump:-.6,belly:-1.8,tail:-1.5,paw:-1},tol:6,over:1.5,irr:1.4,hap:.85,warn:.8,look:2.5,flipAt:90,tip:'非洲草原的大耳朵貓，會呼嚕，但對碰觸很敏感。盯緊那對大耳朵。'},
{id:'puma',hand:0.31,g:2,name:'美洲獅',stars:3,sw:'#b98b5d,#3a2a1f',pref:{head:1,chin:1.2,back:.9,rump:.3,belly:-1.1,tail:-1.2,paw:-.9},tol:8,over:1.1,warn:.7,tip:'最大的「會呼嚕」的貓。脾氣比外表溫和，但每一下都要慢。'},
{id:'tiger',hand:0.24,g:2,name:'老虎',stars:4,sw:'#e07c22,#1a120d',pref:{head:.8,chin:1.1,back:1,rump:.2,belly:-2,tail:-1.6,paw:-1.2},tol:6,over:1.5,irr:1.3,hap:.9,warn:.6,sound:'chuff',look:2.5,tip:'老虎不會呼嚕。開心時會用鼻子「噗噗」噴氣（chuff）——聽到就是好事。'},
{id:'leopard',hand:0.33,g:2,name:'花豹',stars:5,sw:'#d8a54f,#2a1d12',pref:{head:.6,chin:1.2,back:.6,rump:-.5,belly:-2.2,tail:-2,paw:-1.4},tol:4.5,over:1.8,irr:1.6,hap:.75,warn:.35,sound:'chuff',look:2,flipAt:92,tip:'最難的一隻：煩躁時幾乎不動聲色，警告訊號又小又短。'}
].map(a=>Object.assign({hand:.8,tol:10,over:1,irr:1,hap:1,warn:1,sound:'purr',look:3,flip:true,flipAt:78},a));
const ZN={head:'頭',chin:'下巴',back:'背',rump:'尾巴根',belly:'肚子',tail:'尾巴',paw:'腳掌'};
const BAD={belly:'肚子是禁區！',tail:'別抓尾巴！',paw:'腳掌很敏感，別碰。',rump:'尾巴根不喜歡被碰。',head:'摸頭不太喜歡。',back:'背不太想給摸。',chin:'下巴不行。'};
const GOOD={head:'摸摸頭～',chin:'下巴好舒服～',back:'順毛摸背，毛都亮了',rump:'拍拍尾巴根',belly:'肚子也可以摸！'};

export { AN, ZN, BAD, GOOD };
