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
  function switchTo(id){if(id==='table'&&tab!==id)activeEntry=false;tab=id;selected.clear();render();}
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
  emoji.forEach((f,i)=>bar.append(button(f,()=>act('emoji',i))));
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
      '麻將每家付底＋台數 × 每台點數，放銃一家付，自摸三家付。大老二剩 1–7 張照算、8–9 張兩倍、10–12 張三倍、13 張四倍。';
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
    ['原唱先別唱，我來','rage'],['高音離家出走','panic'],['走音是我的特色','roll'],['好聽到忘記摸牌','sweat']
  ];
  const stickers=node('div','c161-stickers'),stickerZone=node('div','c161-zone');
  stickers.hidden=true;
  function sticker(i){
    const [text,mood]=jokes[i];
    const face=row('c161-face',node('i'),node('i'),node('b'));
    return row('c161-joke '+mood,face,node('strong','',text));
  }
  const pick=button('貼圖',()=>{stickers.hidden=!stickers.hidden;});
  jokes.forEach(([text],i)=>{
    const b=button('',()=>{stickers.hidden=true;act('sticker',i);});
    b.setAttribute('aria-label',text);b.append(sticker(i));stickers.append(b);
  });
  bar.append(pick);
  function showSticker(m){
    if(!Number.isInteger(m.sticker)||!jokes[m.sticker])return;
    const bubble=row('c161-bubble',node('small','',m.name),sticker(m.sticker));
    stickerZone.replaceChildren(bubble);setTimeout(()=>bubble.remove(),2900);
    const log=$('chatLog');
    if(log){
      const line=node('p');line.append(node('strong','',m.name+'　'),sticker(m.sticker));
      log.append(line);if(log.children.length>80)log.firstChild.remove();log.scrollTop=log.scrollHeight;
    }
  }
  root.replaceChildren(title,seatBox,tabs,scoreBox,content,notice,icons,stickers,bar,stickerZone,voice,reactions);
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
  function jade(g,message){
    const mine=g.me>=0,base=mine?g.me:0;
    const table=node('div','mj161-board');
    const head=row('mj161-head',node('strong','','十六張麻將'),node('small','',state.score?'東風圈 · 底 '+state.score.rules.base+' 台 '+state.score.rules.tai:'東風圈 · 東家莊'),button(soundOn?'牌聲 開':'牌聲 關',toggleSound));
    const wall=row('mj161-wall');
    const fresh=g.last&&lastDiscard!==JSON.stringify([g.last,g.seats.map(s=>s.river.length)]);
    if(fresh){
      lastDiscard=JSON.stringify([g.last,g.seats.map(s=>s.river.length)]);
      clack(.95);
    }
    for(let rel=0;rel<4;rel++){
      const i=(base+rel)%4,s=g.seats[i],wind='東南西北'[i];
      const side=node('div','mj161-edge side'+rel+(i===g.turn?' lit':''));
      const tag=row('mj161-tag',node('b','',wind),node('strong','',s.name+(i===g.me?' · 我':'')),node('small','',s.online?(i===0?'莊 ':'')+(s.flowers.length?'花'+s.flowers.length:''): '離線'));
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
      center.append(node('b','wind'+i+(who===g.turn?' active':''),'東南西北'[who]));
    }
    table.append(wall,center);
    const tip=row('mj161-strip',node('strong','',message));
    if(g.last)tip.append(row('mj161-last',node('small','',g.note),card(g.last.cards[0],true)));
    else tip.append(node('small','',g.note));
    const top=row('c16-felt mj161',head,table,tip);
    content.append(top);
    if(!activeEntry){
      activeEntry=true;
      requestAnimationFrame(()=>{if(top.isConnected)top.scrollIntoView({block:'start'});});
    }
  }
  function card(x,mj,click){
    const suit=mj?Math.floor(x/9):x%4;
    const text=!mj?['3','4','5','6','7','8','9','10','J','Q','K','A','2'][x>>2]+'♦♣♥♠'[suit]:x<0?'背':x<27?
      String(x%9+1)+'萬筒條'[suit]:Array.from('東南西北中發白春夏秋冬梅蘭竹菊')[x-27];
    const cls='c16-card '+(mj?'tile ':'')+(mj?(suit===0||x===31?'red':suit===2||x===32?'green':''):suit%2===0?'red':'');
    const piece=click?button(text,click,cls):node('span',cls,text);
    if(mj){
      piece.setAttribute('aria-label',tileName(x));piece.title=tileName(x);
      const hint=node('span','',tileName(x));hint.hidden=true;
      piece.replaceChildren(hint,tileFace161(x));
    }
    return piece;
  }
  function rules(mj){
    const e=node('details');e.append(node('summary','','本桌規則'),node('p','',mj?
      '台灣十六張・東家起手 17 張，五組面子一對將。可吃、碰、明暗槓、加槓、搶槓胡、自摸，花牌自動補牌。胡優先，再碰槓、吃，同級依座次。尾留 16 張。東風單局簡易計台。莊家、自摸、門清、搶槓、每張正花、圈風刻、門風刻及每組三元刻各一台，槓視同刻。無特殊胡型、過水及連莊。':
      '方塊 3 先出，3 最小、2 最大。花色由小到大為 ♦ ♣ ♥ ♠。可出單張、對子、三條或五張。五張由小到大為順子、葫蘆、鐵支、同花順。順子限 3 至 A。須同張數壓牌，連過三家重新領出。'));
    return e;
  }
  function drawGame(g){
    const mj=g.kind==='mahjong',mine=g.me>=0,offline=g.seats.find(s=>!s.online);
    const message=g.over||(offline?'等待 '+offline.name+' 回座':g.waiting?(g.moves.length?'請選擇回應':'等待其他玩家回應'):
      g.me===g.turn?'輪到你了':'輪到 '+g.seats[g.turn].name);
    if(mj)jade(g,message);
    else{
      const top=node('div','c16-felt');
      top.append(node('strong','','大老二'));
      const seats=row('c16-seats');
      g.seats.forEach((s,i)=>{
        const seat=node('div',i===g.turn?'hot':'');
        seat.append(node('b','',s.name+(i===g.me?'（我）':'')),node('small','',s.online?s.count+' 張':'離線'));
        seats.append(seat);
      });
      const center=row('c16-cards');
      if(g.last)center.append(node('small','',g.seats[g.last.by].name),...g.last.cards.map(x=>card(x,false)));
      top.append(seats,center,node('small','',g.note),node('div','c16-turn',message));content.append(top);
    }
    if(g.over&&state.score?.latest)content.append(record(state.score.latest));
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
        b.disabled=!!offline;actions.append(b);
      }
      refresh();content.append(hand,actions);
      if(mj){
        const log=node('details');log.append(node('summary','','四家牌河與花牌'));
        for(const s of g.seats)log.append(node('p','',s.name+'　'+s.river.map(tileName).join(' ')+'　'+s.flowers.map(tileName).join(' ')));
        content.append(log);
      }
    }else content.append(node('p','','觀戰中 · 下一局可入座'));
    content.append(rules(mj));
    if(host)content.append(button(g.over?'回到牌桌':'結束本局',()=>{
      if(g.over||confirm('結束這一局並清空所有手牌？'))act('reset');
    }));
  }
  function render(){
    if(!state)return;
    root.hidden=false;
    const {people,me,game}=state;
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
    }else if(game)drawGame(game);
    else{
      content.append(node('strong','','四人桌 · '+seated+' / 4'));
      content.append(node('p','','先入座，房主選遊戲開局。空位由電腦補齊，其餘朋友可以觀戰。'));
      content.append(button(people[me].ready?'離座':'入座準備',()=>act('seat'),'primary'));
      if(host)content.append(row('c16-play',button('開局 · 大老二',()=>act('start','big')),button('開局 · 麻將',()=>act('start','mahjong'))));
      content.append(rules(false),rules(true));
    }
  }
  function show(m){
    if(m.error){notice.textContent=m.error;return;}
    if(m.sticker!=null){showSticker(m);return;}
    if(m.ledger){if(state){state.score=m.ledger;renderScore();}return;}
    if(m.emoji!=null){
      const e=node('span','',m.name+' '+emoji[m.emoji]);reactions.append(e);
      if(reactions.children.length>3)reactions.firstChild.remove();
      setTimeout(()=>e.remove(),2300);return;
    }
    notice.textContent='';
    if(rev!==m.revision){selected.clear();rev=m.revision;}
    if(!state?.game&&m.game){tab='table';lastDraw=lastDiscard='';activeEntry=false;}
    state=m;renderScore();render();
  }
  return {show,close(){sound?.close().catch(()=>{});observer.disconnect();restore();root.replaceChildren();root.hidden=true;}};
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
