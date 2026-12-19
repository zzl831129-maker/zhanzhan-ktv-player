'use strict';
function partyPanel16(host,dispatch){
  const root=document.getElementById('club16');
  const faces=['🦊','🐼','🐱','🐳','🐨','🐣','🦉','🐰','🐸','🐯'];
  const emoji=['👏','❤️','😂','🔥','🎉','😮'];
  const $=id=>document.getElementById(id);
  function node(tag,cls,text){
    const e=document.createElement(tag);e.className=cls||'';
    if(text!=null)e.textContent=text;
    return e;
  }
  const row=(cls,...children)=>{const e=node('div',cls);e.append(...children);return e;};
  function button(text,click,cls=''){
    const b=node('button',cls,text);b.type='button';b.onclick=click;return b;
  }
  let state,tab='home',selected=new Set(),rev=-1;
  const tools=row('tools163'),extra=node('div','extra163');
  function drawer(name=''){
    root.dataset.drawer=root.dataset.drawer===name?'':name;
    stickers.hidden=root.dataset.drawer!=='stickers';
  }
  const act=(op,value)=>dispatch(op,value,state?.revision);
  const seatBox=node('div','c16-members'),content=node('div','c16-pane'),notice=node('small','c16-error');
  notice.setAttribute('role','status');
  const reactions=node('div','c16-float'),icons=node('div','c16-icons');
  icons.hidden=true;
  faces.forEach((f,i)=>icons.append(button(f,()=>{icons.hidden=true;act('avatar',i);})));
  const avatar=button('換頭像',()=>icons.hidden=!icons.hidden);
  const badge=node('small'),title=row('c16-title',node('strong','','聚會大廳'),badge,avatar);
  const tabs=row('c16-tabs'),bar=row('c16-reactions');
  const talk=button('語音',()=>$(host?'shareVoice':'mic').click());
  const ear=button('收聽',()=>$('listen').click());
  const enable=button('開放語音',()=>act('voice'));
  const voice=row('c16-voice',talk,host?enable:ear);
  const chat=$('chatBox'),anchor=document.createComment('party-chat');
  if(chat)chat.before(anchor);
  function restore(){if(chat&&anchor.parentNode&&anchor.nextSibling!==chat)anchor.after(chat);}
  function switchTo(id){if(id==='table'&&tab!==id)activeEntry=false;drawer();tab=id;selected.clear();render();}
  for(const [key,label] of [['home','聚會'],['chat','聊天'],['table','牌桌'],['song','KTV']]){
    const b=button(label,()=>{
      if(key==='song'){
        switchTo('home');
        $(host?'screen':'current').scrollIntoView({block:'start'});return;
      }
      switchTo(key);
    });
    b.dataset.view=key;tabs.append(b);
  }
  emoji.forEach((f,i)=>bar.append(button(f,()=>{drawer();act('emoji',i);})));
  const scoreBox=node('div','points161'),scoreInfo=node('div','score161-info'),scoreDetail=node('div','score161-detail');
  const board=node('div'),history=node('div'),rulesBox=node('div'),settings=node('form','score161-settings');
  const digits=n=>n.toLocaleString('zh-TW'),diff=n=>(n>0?'+':'')+digits(n);
  const toggleScore=button('排行榜・戰績',()=>{
    scoreDetail.hidden=!scoreDetail.hidden;
    toggleScore.setAttribute('aria-expanded',String(!scoreDetail.hidden));
  });
  const balance=node('strong','score161-balance');
  scoreDetail.hidden=true;
  scoreBox.append(row('score161-head',balance,toggleScore),scoreInfo,scoreDetail);
  scoreDetail.append(node('small','','純娛樂點數 · 不兌現 · 可負分 · 關房清空'),rulesBox,board,history);
  const fields={};
  if(host){
    for(const [k,title] of [['start','起始點數'],['big','大老二每張'],['base','麻將底分'],['tai','每台點數']]){
      const label=node('label','',title),input=node('input');
      input.type='number';input.min=1;input.max=k==='start'?1000000:10000;
      input.id='score161-'+k;input.step=1;input.required=true;input.inputMode='numeric';
      fields[k]=input;label.append(input);settings.append(label);
    }
    const save=node('button','primary','套用設定');save.type='submit';settings.append(save);
    settings.onsubmit=e=>{
      e.preventDefault();
      act('settings',Object.fromEntries(Object.entries(fields).map(([k,f])=>[k,f.valueAsNumber])));
    };
    rulesBox.append(settings);
  }
  const explain=node('p');rulesBox.append(explain);
  function record(entry){
    const box=node('div','score161-record');
    box.append(node('strong','','第 '+entry.number+' 局 · '+(entry.kind==='big'?'大老二':'麻將')),
      node('p','',entry.title),node('small','',entry.formula));
    for(const r of entry.rows)box.append(row('score161-line',node('span','',r.name+' '+r.why),
      node('b',r.change<0?'lost':'',diff(r.change)),node('small','','餘 '+digits(r.balance))));
    return box;
  }
  let previousRules='';
  function renderScore(){
    const s=state.score;
    scoreBox.hidden=!s;
    if(!s)return;
    const r=s.rules,txt=JSON.stringify(r);
    balance.textContent='我的籌碼　'+digits(s.balance);
    scoreInfo.textContent='麻將 底 '+digits(r.base)+' ／ 台 '+digits(r.tai)+'　大老二 每張 '+digits(r.big);
    if(host){
      settings.hidden=!!state.game;
      if(txt!==previousRules)for(const k in fields)fields[k].value=r[k];
      fields.start.disabled=s.count>0;
    }
    previousRules=txt;
    explain.textContent='起始 '+digits(r.start)+' 點。'+(state.game?'本局設定已鎖定。':s.count?'首局結算後起始點數固定。':'')+
      '麻將每家付底＋台數 × 每台點數，放銃一家付，自摸三家付。大老二依個人起手張數，剩 8/13 起兩倍、10/13 起三倍，全剩四倍。';
    board.replaceChildren(node('strong','','即時排行 · '+s.count+' 局'));
    s.ranking.forEach((a,i)=>board.append(row('score161-line',node('span','',(i+1)+'　'+a.name+(a.me?'（我）':'')+(a.online?'':' · 離席')),
        node('small','',a.wins+' 勝 / '+a.rounds+' 局'),node('b',a.net<0?'lost':'',digits(a.balance)+' ('+diff(a.net)+')'))));
    history.replaceChildren(node('strong','','本房戰績'));
    if(!s.count)history.append(node('p','','第一局結束後會顯示結算明細。'));
    for(const h of s.rounds)history.append(record(h));
    if(s.pages>1){
      const prev=button('較新',()=>act('history',s.page-1)),next=button('較早',()=>act('history',s.page+1));
      prev.disabled=s.page===0;next.disabled=s.page+1===s.pages;
      history.append(row('c16-play',prev,node('small','',(s.page+1)+' / '+s.pages),next));
    }
  }
  const jokes=[
    ['我就爛','roll'],['這張誰打的啦','rage'],['我在聽牌，你在聽歌','sweat'],['先別胡，我媽來電','panic'],
    ['口袋只剩空氣','sweat'],['我沒放銃，是手滑','panic'],['這副牌想離職','roll'],['再一把就睡，真的','rage'],
    ['原唱先別唱，我來','rage'],['高音離家出走','panic'],['走音是我的特色','roll'],['好聽到忘記摸牌','sweat'],
    ['笑到翻桌','hop163','😂'],['氣到冒火','fire163','😡'],['小丑竟是我','spin163','🤡'],
    ['又放槍了','cry163','🥲'],['這什麼爛牌','drop163','💩'],['就是這麼強','cool163','😎']
  ];
  const stickers=node('div','c161-stickers'),stickerZone=node('div','c161-zone');
  stickers.hidden=true;
  function sticker(i){
    const [text,mood,icon]=jokes[i];
    if(icon)return row('c161-joke '+mood,node('span','face163',icon),node('strong','',text));
    const face=row('c161-face',node('i'),node('i'),node('b'));
    return row('c161-joke '+mood,face,node('strong','',text));
  }
  const pick=button('貼圖',()=>drawer('stickers'));
  jokes.forEach(([text],i)=>{
    const b=button('',()=>{drawer();act('sticker',i);});
    b.setAttribute('aria-label',text);b.append(sticker(i));stickers.append(b);
  });
  bar.append(pick);
  let ticker,until=0,lastTurn='',lastResult='',lastOne='';
  function flash(target,bubble){
    bubble.classList.add('pop163');
    (target===reactions?stickerZone:reactions).replaceChildren();
    target.replaceChildren(bubble);
    setTimeout(()=>bubble.remove(),1500);
  }
  function autoSwitch(){
    const on=state.auto!==false;
    return button(on?'暫停續局':'開啟續局',()=>act('auto',!on));
  }
  function endPanel(g){
    const final=state.score.latest;
    const box=node('section','end163');
    const heading=g.winner==null?'流局':g.kind==='big'?'出完手牌！':g.me===g.payer?'放槍！':g.payer==null?'自摸！':'胡牌！';
    const title=node('strong','win163',heading);
    const result=record(final),left=node('strong','left163');
    const tick=()=>{
      const away=g.seats.find(s=>!s.online);
      left.textContent=away?'等候 '+away.name+' 回座':state.counting?'下一局倒數 '+Math.max(0,Math.ceil((until-performance.now())/1000))+' 秒':'房主已暫停續局';
    };
    tick();
    if(state.counting)ticker=setInterval(tick,200);
    box.append(title,result,left);
    if(host){
      const go=button('立即開始',()=>act('next'),'primary');
      go.disabled=g.seats.some(s=>!s.online);
      box.append(row('c16-play',go,autoSwitch()),button('回到牌桌',()=>act('reset')));
    }
    box.append(button('回聚會大廳',()=>switchTo('home')));
    content.append(row('shade163',box));
    const rows=[...result.querySelectorAll('.score161-line')];
    if(rows[g.winner])rows[g.winner].classList.add('won163');
    if(lastResult===final.number)return;
    lastResult=final.number;
    box.classList.add('settle163');
    if(g.winner!=null){
      clack(1.45);
      requestAnimationFrame(()=>{
        if(!box.isConnected||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
        const dest=rows[g.winner];
        rows.forEach((r,i)=>{
          if(final.rows[i].change>=0)return;
          for(let k=0;k<4;k++){
            const coin=node('i','chip163');r.append(coin);
            const dy=dest.offsetTop-r.offsetTop;
            const a=coin.animate([{transform:'translate(0,0) scale(.65)',opacity:0},
              {transform:'translate(-45px,'+(dy*.48-28)+'px)',opacity:1,offset:.45},
              {transform:'translate(-4px,'+dy+'px) scale(.9)',opacity:0}],{duration:740,delay:210+90*k+i*65});
            a.onfinish=()=>coin.remove();
          }
        });
      });
    }
  }
  function showSticker(m){
    if(!Number.isInteger(m.sticker)||!jokes[m.sticker])return;
    const bubble=row('c161-bubble',node('small','',m.name),sticker(m.sticker));
    flash(stickerZone,bubble);
    const log=$('chatLog');
    if(log){
      const line=node('p');line.append(node('strong','',m.name+'　'),sticker(m.sticker));
      log.append(line);if(log.children.length>80)log.firstChild.remove();log.scrollTop=log.scrollHeight;
    }
  }
  tools.append(button('表情',()=>drawer('bar')),button('貼圖',()=>drawer('stickers')),button('語音',()=>drawer('voice')),button('選單',()=>drawer('menu')));
  root.replaceChildren(title,seatBox,tabs,scoreBox,content,notice,icons,stickers,bar,stickerZone,voice,reactions,extra,tools);
  function syncVoice(){
    const mic=$(host?'shareVoice':'mic');
    talk.textContent=mic.textContent.includes('關閉')?'關麥':'開麥';
    talk.disabled=mic.disabled||state?.people.filter(x=>x.online).length<2;
    enable.textContent=state?.chorus?'改為輪唱':'開放多人語音';
    ear.textContent=$('track')?.paused?'開始收聽':'重新收聽';
  }
  const observer=new MutationObserver(syncVoice);
  observer.observe($(host?'shareVoice':'mic'),{attributes:true,childList:true,subtree:true});
  let sound=null,soundOn=false,lastDraw='',lastDiscard='',activeEntry=false;
  const tileName=x=>x<0?'牌背':x<27?(x%9+1)+'萬筒條'[Math.floor(x/9)]:'東南西北中發白春夏秋冬梅蘭竹菊'[x-27];
  function clack(pitch=1){
    if(!soundOn||sound?.state!=='running')return;
    for(const [hz,amp,delay] of [[1320,.052,0],[760,.035,.005],[2750,.021,.012],[420,.04,.016]]){
      const t=sound.currentTime+delay,osc=sound.createOscillator(),gain=sound.createGain();
      osc.type='triangle';osc.frequency.setValueAtTime(hz*pitch,t);
      osc.frequency.exponentialRampToValueAtTime(hz*pitch*.69,t+.043);
      gain.gain.setValueAtTime(amp,t);gain.gain.exponentialRampToValueAtTime(.0001,t+.065);
      osc.connect(gain).connect(sound.destination);osc.start(t);osc.stop(t+.07);
    }
  }
  async function toggleSound(){
    try{
      if(!soundOn){sound??=new AudioContext();await sound.resume();}
      soundOn=!soundOn;clack();render();
    }catch{notice.textContent='這個瀏覽器未能啟用牌聲';}
  }
  let lastPlay='',deal=false,showTips=false;
  function rustle(count=1){
    if(!soundOn||sound?.state!=='running')return;
    const size=Math.floor(sound.sampleRate*.082),noise=sound.createBuffer(1,size,sound.sampleRate);
    const buf=noise.getChannelData(0);
    for(let i=0;i<size;i++)buf[i]=(Math.random()*2-1)*Math.pow(1-i/size,2);
    for(let k=0;k<count;k++){
      const src=sound.createBufferSource(),hp=sound.createBiquadFilter(),gain=sound.createGain();
      src.buffer=noise;src.playbackRate.value=.8+Math.random()*.4;hp.type='highpass';hp.frequency.value=1850;
      gain.gain.value=count===1?.115:.055;src.connect(hp).connect(gain).connect(sound.destination);
      src.start(sound.currentTime+k*.052);
    }
  }
  function poker(g,message){
    const n=g.seats.length,base=Math.max(0,g.me);
    const top=row('c16-felt p162'+(deal?' dealing':''));
    const head=row('mj161-head',node('strong','','大老二'),node('small','',n+' 人桌 · 每張 '+state.score.rules.big+' 點'),button(soundOn?'牌聲 開':'牌聲 關',toggleSound));
    const board=row('p162-board');
    g.seats.forEach((s,i)=>{
      const rel=(i-base+n)%n,pos=([[],[],[0,2],[0,1,3],[0,1,2,3]])[n][rel];
      const tag=row('p162-id',node('span','',s.bot?'🤖':faces[s.avatar??i]),
        node('b','',s.name+(g.me===i?' · 我':'')),node('em','',s.online?s.count+' 張':'離線'),node('small','',digits(s.points??0)+' 點'));
      const seat=row('p162-seat pos'+pos+(g.turn===i&&!g.over?' current':''),tag);
      if(i!==g.me){
        const pile=row('p162-back'+(s.count>17?' many':''));
        for(let j=0;j<s.count;j++)pile.append(node('i'));
        seat.append(pile);
      }
      if(s.count===1)seat.classList.add('one163');
      board.append(seat);
    });
    const middle=row('p162-center');
    if(g.last){
      const key=JSON.stringify(g.last);
      const pile=row('p162-pile',...g.last.cards.map(x=>card(x,false)));
      if(key!==lastPlay){
        pile.classList.add('land');if(lastPlay||!deal)rustle();lastPlay=key;
      }
      const type=['','單張','對子','三條','','五張牌'][g.last.cards.length];
      middle.append(node('small','',g.seats[g.last.by].name+' · '+type),pile);
      if(g.passed)middle.append(node('small','',g.passed+' 家過牌'));
    }else{
      lastPlay='';
      middle.append(node('b','','♣ ♦ ♥ ♠'),node('strong','','大老二'),node('small','',g.note));
    }
    board.append(middle);
    top.append(head,board,row('mj161-strip',node('strong','',message),node('small','',g.last?g.note:'手牌依大小排列')));
    content.append(top);
    if(deal){rustle(10);deal=false;}
    if(!activeEntry&&!compact163()){activeEntry=true;requestAnimationFrame(()=>{if(top.isConnected)top.scrollIntoView({block:'start'});});}
  }
  function mahjongActions(g,actions,hand,offline){
    const dock=row('m162-dock'),drawer=row('m162-options'),tipList=row('m162-waits');
    const group=[...actions.children].filter(b=>!b.classList.contains('primary'));
    const opts=g.tips||[];
    const present=()=>{
      tipList.replaceChildren();
      if(!showTips)return;
      tipList.append(node('small','','僅自己可見 · 牌型提示，不鎖牌、不加台'));
      for(const t of opts){
        const line=row('m162-row');
        if(t.discard!==null)line.append('打',card(t.discard,true));
        line.append('聽',...t.wait.map(v=>card(v,true)));tipList.append(line);
      }
    };
    for(const [label,kind] of [['吃',/^chi/],['碰',/^pong$/],['槓',/^(kong|dark|add)/],['聽',null],['胡',/^(hu|self)$/],['過',/^pass$/]]){
      const choices=group.filter(b=>kind?.test(b.dataset.move));
      const name=choices[0]?.dataset.move==='self'?'自摸':label;
      const b=button(name,()=>{
        if(!kind){showTips=!showTips;drawer.replaceChildren();b.setAttribute('aria-pressed',String(showTips));present();return;}
        if(choices.length===1){choices[0].click();return;}
        drawer.replaceChildren(...(drawer.children.length?[]:choices));
      },'m162-bubble');
      b.disabled=kind?offline||!choices.length:!opts.length;
      if(!kind)b.setAttribute('aria-pressed',String(showTips));
      b.dataset.label=label;
      dock.append(b);
    }
    for(const b of group)b.remove();
    hand.before(dock,drawer,tipList);
    present();
  }
  function jade(g,message){
    const mine=g.me>=0,base=mine?g.me:0;
    const table=node('div','mj161-board');
    const head=row('mj161-head',node('strong','','十六張麻將'),node('small','',state.score?'東南西北'[g.wind||0]+'風'+(g.streak?' 連'+g.streak+'拉'+g.streak:'')+' · 底 '+state.score.rules.base+' 台 '+state.score.rules.tai:'東風圈 · 東家莊'),button(soundOn?'牌聲 開':'牌聲 關',toggleSound));
    const wall=row('mj161-wall');
    const fresh=g.last&&lastDiscard!==JSON.stringify([g.last,g.seats.map(s=>s.river.length)]);
    if(fresh){
      lastDiscard=JSON.stringify([g.last,g.seats.map(s=>s.river.length)]);
      clack(.95);
    }
    for(let rel=0;rel<4;rel++){
      const i=(base+rel)%4,s=g.seats[i],wind='東南西北'[(i+4-(g.dealer||0))%4];
      const side=node('div','mj161-edge side'+rel+(i===g.turn?' lit':''));
      const tag=row('mj161-tag',node('b','',wind),node('strong','',s.name+(i===g.me?' · 我':'')),node('small','',s.online?(i===(g.dealer||0)?'莊 ':'')+(s.flowers.length?'花'+s.flowers.length:''): '離線'));
      const portrait=node('span','mj161-portrait',s.bot?'🤖':faces[s.avatar??i]);
      tag.prepend(portrait);
      if(s.points!=null)tag.append(node('em','',digits(s.points)));
      const back=row('mj161-hidden');
      if(rel!==0||!mine)for(let j=0;j<s.count;j++)back.append(node('i',j===s.count-1&&g.turn===i&&s.count%3===2?'extra':''));
      const melds=row('mj161-open');
      for(const group of s.melds)melds.append(row('mj161-set',...group.map(x=>card(x,true))));
      if(s.flowers.length)melds.append(row('mj161-set flowers',...s.flowers.map(x=>card(x,true))));
      side.append(tag,back,melds);table.append(side);
      const river=row('mj161-river river'+rel);
      river.setAttribute('aria-label',wind+'家牌河');
      if(s.river.length>18)river.classList.add('packed');
      s.river.forEach((x,j)=>{
        const c=card(x,true);
        if(g.last?.by===i&&j===s.river.length-1&&g.last.cards[0]===x&&g.note.endsWith('打出')){
          c.classList.add('last');if(fresh)c.classList.add('flight');
        }
        river.append(c);
      });
      table.append(river);
      const run=row('mj161-stack side'+rel);
      for(let j=0;j<Math.ceil((g.remaining-rel*2)/8);j++)run.append(node('i'));
      wall.append(run);
    }
    const center=row('mj161-compass',node('small','','餘牌'),node('strong','',String(g.remaining)));
    for(let i=0;i<4;i++){
      const who=(base+i)%4;
      center.append(node('b','wind'+i+(who===g.turn?' active':''),'東南西北'[(who+4-(g.dealer||0))%4]));
    }
    table.append(wall,center);
    const tip=row('mj161-strip',node('strong','',message));
    if(g.last)tip.append(row('mj161-last',node('small','',g.note),card(g.last.cards[0],true)));
    else tip.append(node('small','',g.note));
    const top=row('c16-felt mj161',head,table,tip);
    content.append(top);
    if(!activeEntry&&!compact163()){
      activeEntry=true;
      requestAnimationFrame(()=>{if(top.isConnected)top.scrollIntoView({block:'start'});});
    }
  }
  function card(x,mj,click){
    const suit=mj?Math.floor(x/9):x%4;
    const text=!mj?['3','4','5','6','7','8','9','10','J','Q','K','A','2'][x>>2]+'♣♦♥♠'[suit]:x<0?'背':x<27?
      String(x%9+1)+'萬筒條'[suit]:Array.from('東南西北中發白春夏秋冬梅蘭竹菊')[x-27];
    const cls='c16-card '+(mj?'tile ':'')+(mj?(suit===0||x===31?'red':suit===2||x===32?'green':''):suit%2===1?'red':'');
    const piece=click?button(text,click,cls):node('span',cls,text);
    if(!mj){
      piece.classList.add('p162-face');piece.setAttribute('aria-label',text);piece.title=text;
      piece.replaceChildren(face162(x));
    }
    if(mj){
      piece.setAttribute('aria-label',tileName(x));piece.title=tileName(x);
      const hint=node('span','',tileName(x));hint.hidden=true;
      piece.replaceChildren(hint,tileFace161(x));
    }
    return piece;
  }
  function rules(mj){
    const e=node('details');e.append(node('summary','','本桌規則'),node('p','',mj?
      '台灣十六張・東家起手 17 張，五組面子一對將。可吃、碰、明暗槓、加槓、搶槓胡、自摸，花牌自動補牌。胡優先，再碰槓、吃，同級依座次。尾留 16 張。莊家胡牌或流局就續莊，其他人胡牌就換下家坐莊。每換四次換圈風。莊家收付加 1 台，每連一次再加 2 台。自摸、門清、搶槓、每張正花、圈風刻、門風刻及每組三元刻各一台，槓視同刻。無特殊胡型及過水。':
      '梅花 3 先出，首手須含梅花 3。三人各發 17 張，梅花 3 持有人拿暗補牌。若補牌是梅花 3 則由方塊 3 持有人拿取，3 最小、2 最大。花色由小到大為 ♣ ♦ ♥ ♠。可出單張、對子、三條或五張。五張由小到大為順子、葫蘆、鐵支、同花順。順子限 3 至 A。須同張數壓牌，其他人都過牌後重新領出。每局發完 52 張。起手 13、17、18、26 張的兩倍門檻為 8、11、12、16 張，三倍門檻為 10、14、14、20 張，全剩四倍。'));
    return e;
  }
  function drawGame(g){
    const mj=g.kind==='mahjong',mine=g.me>=0,offline=g.seats.find(s=>!s.online);
    const message=g.over||(offline?'等待 '+offline.name+' 回座':g.waiting?(g.moves.length?'請選擇回應':'等待其他玩家回應'):
      g.me===g.turn?'輪到你了':'輪到 '+g.seats[g.turn].name);
    if(mj)jade(g,message);else poker(g,message);
    if(g.over&&state.score?.latest){endPanel(g);return;}
    const current=g.me>=0&&g.moves.length>0&&!offline;
    if(current){
      content.querySelector('.mj161-strip').classList.add('turn163');
      if(!lastTurn)clack(1.65);
    }
    lastTurn=current;
    if(!mj&&g.last&&g.seats[g.last.by].count===1){
      const who=g.seats[g.last.by];
      content.querySelector('.mj161-strip small').textContent=who.name+' 剩最後一張！';
      if(lastOne!==g.last.by){lastOne=g.last.by;clack(1.35);}
    }
    if(mine){
      const hand=row('c16-cards c16-hand');
      const actions=row('c16-play');
      const movable=g.moves.includes(mj?'discard':'play');
      const refresh=()=>{
        [...hand.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(selected.has(order[i]))));
        const go=actions.querySelector('.primary');
        if(go&&movable)go.disabled=!selected.size||!!offline;
      };
      const drawn=mj?g.hand.lastIndexOf(g.drawn):-1;
      const order=g.hand.map((_,i)=>i);
      if(mj){
        hand.classList.add('mj161-hand');
        if(drawn>=0)order.push(order.splice(drawn,1)[0]);
      }
      const key=JSON.stringify([g.remaining,g.drawn,g.hand]);
      if(!mj){
        const limit=g.hand.length>13?Math.ceil(g.hand.length/2):g.hand.length;
        hand.classList.add('p162-hand','cols'+Math.max(7,limit));
      }
      order.forEach(i=>{
        const x=g.hand[i];
        const b=card(x,mj,()=>{
          if(selected.has(i))selected.delete(i);
          else{if(mj)selected.clear();selected.add(i);}
          refresh();
        });
        if(drawn===i){
          b.classList.add('drawn');
          if(key!==lastDraw){b.classList.add('arrived');if(soundOn)setTimeout(()=>clack(1.2),150);lastDraw=key;}
        }
        b.disabled=!movable||!!offline;hand.append(b);
      });
      const labels={play:'出牌',discard:'打出',self:'自摸',hu:'胡牌',pass:'過',pong:'碰',kong:'明槓'};
      for(const move of g.moves){
        const x=Number(move.match(/\d+/)?.[0]);
        const text=labels[move]||(move.startsWith('chi')?'吃 '+[x,x+1,x+2].map(v=>tileName(v)).join(''):
          (move.startsWith('dark')?'暗槓 ':'加槓 ')+tileName(x));
        const b=button(text,()=>{
          const cards=[...selected].map(i=>g.hand[i]);
          act(move,move==='play'?cards:move==='discard'?cards[0]:null);
        },move==='play'||move==='discard'?'primary':'');
        b.dataset.move=move;b.disabled=!!offline;actions.append(b);
      }
      refresh();content.append(hand,actions);
      if(mj&&!g.over)mahjongActions(g,actions,hand,offline);
      if(mj){
        const log=node('details');log.append(node('summary','','四家牌河與花牌'));
        for(const s of g.seats)log.append(node('p','',s.name+'　'+s.river.map(tileName).join(' ')+'　'+s.flowers.map(tileName).join(' ')));
        content.append(log);
      }
    }else content.append(node('p','','觀戰中 · 下一局可入座'));
    content.append(rules(mj));
    if(host)content.append(autoSwitch(),button('結束本局',()=>{
      if(g.over||confirm('結束這一局並清空所有手牌？'))act('reset');
    }));
  }
  function compact163(){return matchMedia('(max-width:760px), (max-height:540px) and (max-width:1024px)').matches;}
  function render(){
    if(!state)return;
    clearInterval(ticker);
    root.hidden=false;
    const {people,me,game}=state;
    const playing=tab==='table'&&!!game;
    root.classList.toggle('play163',playing);
    root.classList.toggle('mj163',playing&&game.kind==='mahjong');
    if(!playing)extra.replaceChildren();
    badge.textContent=people.filter(p=>p.online).length+' 人 · 私人房';
    const roster=JSON.stringify(people);
    if(roster!==seatBox.dataset.roster){
    seatBox.dataset.roster=roster;
    seatBox.replaceChildren();
    people.forEach((p,i)=>{
      const seat=row('c16-person',node('span','',faces[p.icon]),node('small','',(p.host?'♛ ':'')+p.name+(i===me?' · 我':'')+(!p.online?' · 離線':p.ready?' · 入座':'')));
      seatBox.append(seat);
    });
    }
    for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.view===tab));
    tabs.children[2].textContent=game?.moves.length?'牌桌 ●':'牌桌';
    syncVoice();
    if(tab==='chat'&&content.contains(chat))return;
    restore();content.replaceChildren();
    if(tab==='chat'){content.append(chat);chat.hidden=false;return;}
    const seated=people.filter(p=>p.ready).length;
    if(tab==='home'){
      const go=button(game?(game.kind==='big'?'回到大老二':'回到麻將'):'大老二 · 麻將',()=>switchTo('table'),'c16-feature');
      content.append(row('c16-menu',button('語音聊天室',()=>switchTo('chat'),'c16-feature'),go));
    }else if(game){
      drawGame(game);
      extra.replaceChildren(...content.querySelectorAll(':scope > details,:scope > button'));
    }
    else{
      content.append(node('strong','','已入座 '+seated+' / 4'));
      const cap=state.bigSize||4;
      const choices=row('p162-size',node('strong','','大老二人數'));
      for(const count of [2,3,4]){
        const b=button(count+' 人',()=>act('capacity',count));
        b.disabled=!host;b.setAttribute('aria-pressed',String(count===cap));choices.append(b);
      }
      content.append(choices,node('small','',cap===2?'各 26 張 · 兩人對坐':cap===3?'各 17 張 · 梅花 3 拿補牌，補牌是梅花 3 則給方塊 3':'每人 13 張'));
      content.append(node('p','','房主設定大老二人數，空位由電腦補到指定人數。麻將固定四人。未入座可觀戰。'));
      content.append(button(people[me].ready?'離座':'入座準備',()=>act('seat'),'primary'));
      if(host)content.append(row('c16-play',button('開局 · 大老二',()=>act('start','big')),button('開局 · 麻將',()=>act('start','mahjong'))));
      if(host)content.append(button(state.auto===false?'自動續局 關':'自動續局 開',()=>act('auto',state.auto===false)));
      content.append(button(soundOn?'牌聲 開':'牌聲 關',toggleSound),rules(false),rules(true));
    }
  }
  function show(m){
    if(m.error){notice.textContent=m.error;return;}
    if(m.sticker!=null){showSticker(m);return;}
    if(m.ledger){if(state){state.score=m.ledger;renderScore();}return;}
    if(m.emoji!=null){
      if(emoji[m.emoji])flash(reactions,row('react163',node('small','',m.name),node('b','',emoji[m.emoji])));
      return;
    }
    notice.textContent='';
    if(rev!==m.revision){selected.clear();showTips=false;rev=m.revision;}
    if(m.game&&(!state?.game||m.round!==state.round)){
      deal=m.game.kind==='big';lastPlay='';lastTurn=false;lastOne='';drawer();
      if(!state?.game){tab='table';activeEntry=false;}
      lastDraw=lastDiscard='';
    }
    if(m.game?.over)drawer();
    until=performance.now()+(m.nextMs??8000);
    state=m;renderScore();render();
  }
  return {show,close(){clearInterval(ticker);sound?.close().catch(()=>{});observer.disconnect();restore();root.replaceChildren();root.classList.remove('play163');root.hidden=true;}};
}


// Original engraved tile faces. Only numeric tile identities enter this renderer.
const tileArt161=new Map();
function tileFace161(id){
  if(tileArt161.has(id))return tileArt161.get(id).cloneNode(true);
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 64 88');svg.setAttribute('aria-hidden','true');
  const ink='#122949',blue='#174886',red='#bd2030',jade='#007553',gold='#c48826',bone='#fff9e7';
  function add(tag,attrs){
    const e=document.createElementNS(svg.namespaceURI,tag);
    for(const [key,value] of Object.entries(attrs))e.setAttribute(key,value);
    svg.append(e);return e;
  }
  const line=(d,stroke,w=2,fill='none')=>add('path',{d,stroke,fill,'stroke-width':w,'stroke-linecap':'round','stroke-linejoin':'round'});
  const circle=(cx,cy,r,fill)=>add('circle',{cx,cy,r,fill});
  function letter(text,x,y,size,fill){
    const e=add('text',{x,y,fill,'font-size':size,'text-anchor':'middle','font-weight':900,
      'font-family':'DFKai-SB, BiauKai, KaiTi, PMingLiU, Noto Serif CJK TC, serif',stroke:fill,'stroke-width':.8});
    e.textContent=text;
  }
  function flower(x,y,r,color){
    for(let i=0;i<6;i++)circle(x+Math.cos(i*Math.PI/3)*r*.61,y+Math.sin(i*Math.PI/3)*r*.61,r*.34,color);
    circle(x,y,r*.36,gold);circle(x,y,r*.16,bone);
  }
  const n=id%9+1;
  if(id<0){
    add('rect',{x:1,y:1,width:62,height:86,rx:5,fill:jade});
    line('M32 14L54 44 32 74 10 44Z','#9cdeaf');flower(32,44,12,'#b7ebc9');
  }else if(id<9){
    letter('一二三四五六七八九'[id],32,39,43,ink);letter('萬',32,79,42,red);
  }else if(id<27){
    const dots=id<18;
    const dot=(x,y,r,c)=>{
      circle(x,y,r,c);circle(x,y,r*.76,bone);circle(x,y,r*.61,c);
      if(r>10)flower(x,y,r*.52,bone);else circle(x,y,r*.23,bone);
      circle(x,y,r*.13,red);
    };
    const bamboo=(x,y,h,c)=>{
      const w=h*.44;
      add('rect',{x:x-w*.42,y:y-h/2,width:w*.84,height:h,rx:w*.32,fill:c});
      for(const d of [-.39,0,.39])add('rect',{x:x-w*.6,y:y+h*d-h*.052,width:w*1.2,height:h*.105,rx:1.2,fill:c});
      line('M'+(x-w*.12)+' '+(y-h*.33)+'v'+h*.25+'m0 '+h*.14+'v'+h*.24,bone,1.25);
    };
    if(n===1&&dots){
      dot(32,44,27,jade);dot(32,44,16,blue);circle(32,44,9,bone);flower(32,44,8,red);
    }else if(n===1){
      // A kingfisher perched on a bamboo shoot.
      line('M10 75Q34 73 51 48M24 68Q10 62 6 51M20 70Q4 70 4 64',jade,3);
      line('M26 56L27 68M35 57L37 62',gold,3);
      line('M23 30Q14 35 21 49Q28 66 46 55L56 74L50 45Q48 30 35 25Z',jade,2,jade);
      line('M25 33Q12 38 25 53Q35 61 40 53Q36 35 25 33',red,1,red);
      line('M29 35Q42 28 50 56Q34 54 29 35Z',blue,2,blue);
      line('M34 38Q39 45 45 50',bone,1.8);
      circle(29,23,13,blue);circle(25,23,5,bone);circle(24,23,3,ink);
      line('M17 22L3 28L19 28Z',gold,2,gold);
      line('M32 15Q47 12 46 5M35 17Q51 18 54 12',jade,3);
    }else{
      const patterns=[[],[],[[1,0],[1,2]],[[0,0],[1,1],[2,2]],[[0,0],[2,0],[0,2],[2,2]],[[0,0],[2,0],[1,1],[0,2],[2,2]],
        [[0,0],[2,0],[0,1],[2,1],[0,2],[2,2]],
        [[1,0],[0,1],[1,1],[2,1],[0,2],[1,2],[2,2]],
        [[0,0],[1,0],[2,0],[0,1],[2,1],[0,2],[1,2],[2,2]],
        [[0,0],[1,0],[2,0],[0,1],[1,1],[2,1],[0,2],[1,2],[2,2]]];
      const gap=n>6?19:n===6?14:n===4?14:n===2?0:18;
      for(const [a,b] of patterns[n]){
        const c=n===5&&a===1?red:n===4?(a===b?blue:jade):n===7&&!b?red:n===6?(b?red:jade):[jade,red,blue][b];
        const x=32+(a-1)*gap,y=44+(b-1)*(n===2?19:n===4?18:26);
        if(dots)dot(x,y,n===2?16:n===4?13:n>6?9:11,c);
        else bamboo(x,y,n===2||n===4?31:22,c);
      }
    }
  }else if(id===33){
    for(const [x,y,w] of [[9,13,4],[15,19,1.5]])add('rect',{x,y,width:64-2*x,height:88-2*y,rx:2,fill:'none',stroke:blue,'stroke-width':w});
    for(const y of [13,75])for(const x of [9,55])circle(x,y,3.5,blue);
  }else if(id<33)letter('東南西北中發'[id-27],32,63,55,id===31?red:id===32?jade:ink);
  else{
    letter('春夏秋冬梅蘭竹菊'[id-34],19,32,28,id<38?red:blue);
    line('M20 80Q38 64 44 35M31 68Q11 61 13 49Q23 53 31 68M36 61Q55 59 56 49Q43 51 36 61',jade,2.4,jade);
    flower(44,34,14,[red,gold,blue,jade][(id-34)%4]);flower(19,47,8,red);
  }
  tileArt161.set(id,svg);return svg.cloneNode(true);
}


// Original vector playing cards, independent of installed emoji and card fonts.
const deckArt162=new Map();
function face162(x){
  if(deckArt162.has(x))return deckArt162.get(x).cloneNode(true);
  const suit=[1,0,2,3][x%4],rank='3456789TJQKA2'[x>>2].replace('T','10');
  const red='#be223d',navy='#152d48',gold='#d29a43',teal='#117c77',cream='#fff9eb';
  const ink=suit%2?navy:red;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 100 140');svg.setAttribute('aria-hidden','true');
  function mark(parent,tag,attrs={}){
    const e=document.createElementNS(svg.namespaceURI,tag);
    for(const [key,value] of Object.entries(attrs))e.setAttribute(key,value);
    parent.append(e);return e;
  }
  const path=(p,d,fill,more)=>mark(p,'path',{d,fill,...more});
  const shapes=[
    'M0 -11 L8 0 0 11 -8 0Z',
    'M-1 2C-2 11 -14 6 -9 -1Q-7 -4 -4 -3C-12 -14 12 -14 4 -3C15 -4 10 13 1 2Q1 8 5 10H-5Q-1 8 -1 2',
    'M0 10C-2 7 -12 1 -10 -6Q-7 -14 0 -6Q7 -14 10 -6C12 1 2 7 0 10',
    'M0 -11C-2 -8 -12 -2 -10 3Q-7 10 -1 4Q-1 8 -5 10H5Q1 8 1 4Q7 10 10 3C12 -2 2 -8 0 -11'
  ];
  function pip(p,x,y,size,flip=false,c=ink){
    path(p,shapes[suit],c,{transform:'translate('+x+' '+y+') scale('+size+' '+(flip?-size:size)+')'});
  }
  for(const flip of [false,true]){
    const g=mark(svg,'g',{transform:flip?'rotate(180 50 70)':'translate(0 0)'});
    mark(g,'text',{x:15,y:27,'text-anchor':'middle','font-size':rank==='10'?23:29,'font-family':'Georgia,serif','font-weight':900,fill:ink}).textContent=rank;
    pip(g,15,42,.88);
    if('JQK'.includes(rank)){
      const cape=rank==='K'?navy:rank==='Q'?red:teal;
      path(g,'M28 70V17H72V70Z',cape);
      path(g,'M28 64L41 50H58L72 63V70H28Z',gold);
      path(g,'M31 64L45 54L51 69L58 54L69 64V70H31Z',ink);
      path(g,'M35 35L41 29H62V43L66 47H60V53L49 58L38 47Z','#f7d1a2');
      path(g,'M36 33H54L45 43L48 55L37 51Z',navy);
      path(g,'M53 40L60 41L55 44Z',navy);
      if(rank==='K')path(g,'M45 45L53 49L62 47L57 57L50 62L44 54Z',navy);
      if(rank==='Q')path(g,'M33 37Q34 22 54 31L44 42Q36 50 42 57Q27 55 33 37',gold);
      if(rank==='J')path(g,'M32 34Q40 18 65 26L59 34Z',gold);
      else path(g,'M34 23L44 29L50 19L56 29L66 23L62 35H38Z',gold);
      path(g,'M37 34H63V37H37Z',cream);pip(g,50,29,.35,false,red);
      path(g,'M31 67L67 55L69 58L33 70Z',gold);
    }
  }
  if(rank==='A'){
    mark(svg,'circle',{cx:50,cy:70,r:28,fill:'none',stroke:gold,'stroke-width':1.5,'stroke-dasharray':'2 3'});
    pip(svg,50,70,2.25);pip(svg,50,70,.74,false,gold);
  }else if(!'JQK'.includes(rank)){
    const n=Number(rank),ys=n<6?[25,115]:n<9?[25,70,115]:[25,55,85,115];
    if(n>=4)for(const y of ys)for(const a of [37,63])pip(svg,a,y,1,y>70);
    for(const y of ({2:[28,112],3:[28,70,112],5:[70],7:[47],8:[47,93],9:[70],10:[40,100]})[n]||[])pip(svg,50,y,1,y>70);
  }
  deckArt162.set(x,svg);return svg.cloneNode(true);
}
