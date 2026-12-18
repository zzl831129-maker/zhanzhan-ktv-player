'use strict';
// All stamps are monotonic milliseconds, never wall clock readings.
function sharedClock(){
  const samples=[];
  let offset=0,rtt=null;
  return {
    add(t,a,b,end){
      const delay=end-t-(b-a);
      if(![t,a,b,end].every(Number.isFinite)||delay<0||delay>2000)return;
      rtt=delay;
      samples.push({delay,delta:((a-t)+(b-end))/2});
      if(samples.length>17)samples.shift();
      const best=[...samples].sort((x,y)=>x.delay-y.delay).slice(0,7).map(s=>s.delta).sort((x,y)=>x-y);
      offset=best[Math.floor(best.length/2)];
    },
    now:()=>performance.now()+offset,
    get rtt(){return rtt;},
    get count(){return samples.length;},
    get offset(){return offset;}
  };
}
// Use one low-latency audio graph per element, including after automatic reconnect.
const outputs=new WeakMap();
function accompanimentOutput(audio,prepared){
  if(!outputs.has(audio)){
    const ctx=prepared||new AudioContext({latencyHint:'interactive'});
    const split=ctx.createChannelSplitter(2),out=ctx.createGain();
    const left=ctx.createGain(),right=ctx.createGain(),direct=ctx.createGain();
    const source=ctx.createMediaElementSource(audio);
    source.connect(split);source.connect(direct);
    split.connect(left,0);split.connect(right,1);
    left.gain.value=right.gain.value=0;
    for(const node of [left,right,direct])node.connect(out);
    out.connect(ctx.destination);
    // One decoder, one clock. Switch stems without touching src, play or currentTime.
    let previous='';
    out.route=(layout,mode,guide,initial)=>{
      const vocal=layout==='instrumental_vocals';
      const dual=vocal||layout==='instrumental_original';
      const a=dual&&mode!=='vocal'&&(mode!=='original'||vocal)?1:0;
      const b=!dual?0:mode==='guide'?Math.max(0,Math.min(100,guide||0))/100:
        mode==='original'||mode==='vocal'?1:0;
      const key=[a,b,dual].join('/');
      if(!initial&&key===previous)return;
      previous=key;
      for(const [node,target] of [[left,a],[right,b],[direct,dual?0:1]]){
        const param=node.gain,now=ctx.currentTime;
        param.cancelScheduledValues(now);
        if(initial)param.setValueAtTime(target,now);
        else param.setTargetAtTime(target,now,.009);
      }
    };
    outputs.set(audio,out);
  }
  return outputs.get(audio);
}
function followStage(channel){
  const clock=sharedClock(),assets=new Map(),audio=$('syncAudio');
  const yt=followYoutube(clock,post,request);
  let lastStats=-Infinity,err=null,lastTune=0,drift=[],launchAt=0,manual=false;
  // Native iOS remains available for single-track rooms until a split track is required.
  const native=/iPhone|iPad|iPod/.test(navigator.userAgent)||
    (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const mode=$('mode152'),panel=$('local152');
  let sustained=0,direction=0,cooldown=0,lastSample=0,corrections=0;
  const counts={seeking:0,ratechange:0,waiting:0,stalled:0,interrupt:0};
  const observe=e=>{if(playing&&started)counts[e.type]++;};
  for(const key of Object.keys(counts))audio.addEventListener(key,observe);
  const interrupted=()=>{if(playing&&started&&latest?.running&&!audio.ended)counts.interrupt++;};
  audio.addEventListener('pause',interrupted);
  function resetTune(now){
    sustained=direction=lastSample=0;drift=[];lastTune=now;
    if(audio.playbackRate!==1)audio.playbackRate=1;
  }
  mode.onchange=()=>{resetTune(performance.now());lastStats=-Infinity;};
  const group=$('transport151'),slider=$('groupSeek');
  function request(action,value){
    if(!latest?.control151||!latest.entry)return;
    post({op:'control151',entry:latest.entry,seek:latest.seek,action,value});
  }
  $('groupPlay').onclick=()=>{
    const playing=latest?.playing;
    if(!playing){unlock();blocked=false;yt.enable();}
    request(playing?'pause':'play');
  };
  $('groupRestart').onclick=()=>request('restart');
  $('groupSkip').onclick=()=>request('skip');
  slider.onchange=()=>{request('seek',Number(slider.value));slider.blur();};
  $('resync151').onclick=()=>{
    context?.resume().catch(()=>{});blocked=false;manual=true;
    if(latest?.videoId){manual=false;yt.resync();}
    else if(latest)transport(latest);
  };
  function display(m){
    const now=performance.now();
    group.hidden=!m.control151||!m.entry;
    $('groupPlay').textContent=m.playing?'暫停':'播放';
    $('groupPlay').disabled=$('groupRestart').disabled=!!m.needsWindow;
    slider.disabled=!m.duration||!!m.needsWindow;
    if(document.activeElement!==slider){
      slider.max=m.duration||1;slider.value=m.time||0;
    }
    panel.hidden=!playing||!!m.videoId;
    $('resync151').hidden=!playing||!!m.videoId;
    const start=m.youtubeStart||m.startAt;
    $('syncHint').textContent=!m.entry?'':start>clock.now()?'同步倒數 '+Math.ceil((start-clock.now())/1000)+' 秒':m.needsWindow?'請房主先在電腦開啟 YouTube 播放器':
      m.control151?'共同控制 · 會同步至全房':'由房主控制播放';
    if(now-lastStats<850)return;
    lastStats=now;
    if(!panel.hidden)$('events152').textContent=(context?'Web Audio':'原生')+
      ' · 自動跳轉 '+corrections+' · 定位 '+counts.seeking+' · 變速 '+counts.ratechange+
      ' · 等待 '+counts.waiting+' · 停滯 '+counts.stalled+' · 中斷 '+counts.interrupt;
    const d=m.videoId?yt.error():playing?err:null;
    const driftMs=Number.isFinite(d)&&!m.pending&&m.running?Math.round(Math.abs(d)*1000):null;
    const rtt=clock.rtt===null?null:Math.round(clock.rtt);
    $('syncMetrics').textContent='網路來回 '+(rtt===null?'量測中':rtt+' ms')+
      ' · '+(driftMs===null?'播放誤差 —':'誤差 '+driftMs+' ms')+
      (driftMs===null?'':driftMs<100?' · 已同步':m.videoId?' · 校正中':
        mode.value==='off'?' · 手動同步':audio.playbackRate!==1?' · 微調中':' · 有時間差');
    if(rtt!==null&&m.entry)post({op:'stats151',entry:m.entry,rtt,drift:driftMs});
  }
  let output=outputs.get(audio),context=output?.context,prepared;
  // Unlock iOS audio on a gesture without re-routing a playing single-track song.
  function unlock(){
    if(native&&!context&&capable){
      try{prepared??=new AudioContext({latencyHint:'interactive'});}catch{}
    }
    (context||prepared)?.resume().catch(()=>{});
  }
  const capable=typeof AudioContext==='function';
  function enableGraph(){
    if(!output&&capable){
      try{
        output=accompanimentOutput(audio,prepared);prepared=null;context=output.context;
        context.onstatechange=checkSound;
      }catch{return false;}
    }
    context?.resume().catch(()=>{});
    return !!output;
  }
  if(!native||output)enableGraph();
  function checkSound(){
    if(context&&context.state!=='running'&&playing&&!closed){
      interrupted();$('listen').hidden=false;
    }
  }
  if(context)context.onstatechange=checkSound;
  let closed=false,incoming,playing,latest,started,schedule,seek,blocked=false,lastPacket=0;
  function post(data){
    if(!closed&&channel.readyState==='open')channel.send(JSON.stringify(data));
  }
  function ping(){
    if(closed)return;
    post({op:'ping15',version:151,dual154:capable,t:performance.now()});
    timer=setTimeout(ping,clock.count<7?100:3000);
  }
  let timer=setTimeout(ping,0);
  let stoppedAt=null,held=false;
  function stop(){
    stoppedAt=null;held=false;
    clearTimeout(schedule);schedule=launchAt=0;started=false;playing=null;err=null;drift=[];
    audio.pause();audio.removeAttribute('src');audio.load();audio.playbackRate=1;
  }
  function trim(keep){
    for(const [key,item] of assets)if(!keep.includes(key)){
      if(item===playing)stop();
      if(item.url)URL.revokeObjectURL(item.url);
      assets.delete(key);
      if(incoming===item)incoming=null;
    }
  }
  function receive(msg){
    if(msg.type==='pong15'){
      clock.add(msg.t,msg.at,msg.out,performance.now());return true;
    }
    const {entry}=msg;
    if(msg.type==='asset'){
      if(msg.size>128*1024*1024||msg.size<256||!Number.isSafeInteger(msg.size))return true;
      incoming={entry,bytes:[],size:msg.size,got:0,meta:''};
      assets.set(entry,incoming);
    }else if(msg.type==='lines'){
      if(incoming?.entry===entry&&incoming.meta.length<4000000)incoming.meta+=msg.part;
    }else if(msg.type==='complete'){
      const item=incoming;incoming=null;
      let ok=false;
      if(item&&item.entry===entry&&item.got===item.size){
        try{
          item.data=JSON.parse(item.meta);
          if(item.data.layout&&!capable)throw Error('No local mixer');
          item.url=URL.createObjectURL(new Blob(item.bytes,{type:'audio/mpeg'}));
          item.bytes=[];item.meta='';ok=true;
        }catch{}
      }
      if(!ok&&item?.entry===entry)assets.set(entry,{fallback:true});
      post({op:'loaded',entry,ok});
    }else if(msg.type==='fallback'){
      assets.set(entry,{fallback:true});
    }else return false;
    return true;
  }
  function bytes(block){
    if(!incoming||!(block instanceof ArrayBuffer)||incoming.got+block.byteLength>incoming.size)return;
    incoming.bytes.push(block);incoming.got+=block.byteLength;
  }
  function play(){
    if(blocked||!audio.paused||!playing||closed)return;
    checkSound();audio.play().catch(e=>{
      if(e.name!=='AbortError'&&playing&&!closed){blocked=true;$('listen').hidden=false;}
    });
  }
  audio.onerror=()=>{
    if(!playing)return;
    const entry=playing.entry;
    URL.revokeObjectURL(playing.url);stop();assets.set(entry,{fallback:true});post({op:'loaded',entry,ok:false});
  };
  // The host's pipe MP3 has no Xing gapless header. Compensate encoder + decoder priming.
  const priming=1105/44100;
  function position(){return Math.max(0,audio.currentTime-priming);}
  function transport(m){
    const asset=assets.get(m.entry);
    if(!m.localReady||!asset?.url){if(playing)stop();return;}
    const initial=playing!==asset;
    if(initial&&asset.data.layout&&!enableGraph()){
      if(playing)stop();
      URL.revokeObjectURL(asset.url);assets.set(m.entry,{fallback:true});
      post({op:'loaded',entry:m.entry,ok:false});return;
    }
    output?.route(asset.data.layout,m.mode154,m.guide154,initial);
    if(initial){
      stop();corrections=cooldown=0;
      for(const key in counts)counts[key]=0;
      playing=asset;audio.src=asset.url;audio.load();seek=null;blocked=false;
    }
    if(audio.readyState<1)return;
    if(m.pending){stoppedAt=null;held=false;clearTimeout(schedule);schedule=launchAt=0;if(!audio.paused)audio.pause();return;}
    const now=performance.now();
    if(m.running&&clock.now()-m.stamp>1000){err=null;return;}
    const target=m.time+(m.running?Math.max(0,clock.now()-m.stamp)/1000:0);
    err=target-position();
    // Tolerate brief underruns, then hold once at the last authoritative position.
    const stalled=m.playing&&!m.running&&!m.startAt&&started&&seek===m.seek&&!manual;
    if(stalled){
      stoppedAt??=now;
      if(held||now-stoppedAt<2000)return;
      held=true;clearTimeout(schedule);schedule=launchAt=0;
      if(!audio.paused)audio.pause();
      audio.currentTime=Math.min(target+priming,audio.duration||Infinity);
      resetTune(now);return;
    }
    const jump=held||manual||seek!==m.seek||!started;
    stoppedAt=null;held=false;
    if(jump||(!m.running&&!audio.paused&&Math.abs(err)>.05&&!audio.seeking)){
      audio.currentTime=Math.min(target+priming,audio.duration||Infinity);
      seek=m.seek;started=true;manual=false;resetTune(now);
     }else if(!m.running||audio.seeking||audio.paused||audio.readyState<3||mode.value==='off'){
      sustained=direction=0;drift=[];
    }else if(mode.value==='smooth'){
      // A discontinuity must persist in the same direction across fresh packets.
      if(Math.abs(err)<1.2||now<cooldown||clock.count<3||document.hidden){
        direction=sustained=0;
      }else if(direction!==Math.sign(err)||now-lastSample>750){
        direction=Math.sign(err);sustained=now;
      }else if(now-sustained>=5000){
        audio.currentTime=Math.min(target+priming,audio.duration||Infinity);
        corrections++;cooldown=now+30000;resetTune(now);
      }
      lastSample=now;
    }else{
      drift.push(err);if(drift.length>5)drift.shift();
      if(drift.length===5&&now-lastTune>=2500){
        const median=[...drift].sort((a,b)=>a-b)[2];
        const gap=Math.abs(median);
        // Only a sustained discontinuity warrants a hard reposition.
        if(now>=cooldown&&gap>.65&&drift.every(d=>Math.sign(d)===Math.sign(median)&&Math.abs(d)>.6)){
          corrections++;cooldown=now+15000;
          audio.currentTime=Math.min(target+priming,audio.duration||Infinity);
          audio.playbackRate=1;
        }else{
          const rate=gap<.025 ? 1 : 1+Math.sign(median)*(gap>.045 ? .02 : .01);
          if(audio.playbackRate!==rate)audio.playbackRate=rate;
        }
        lastTune=now;drift=[];
      }
    }
    if(m.startAt){
      if(m.startAt!==launchAt){
        clearTimeout(schedule);launchAt=m.startAt;
        schedule=setTimeout(()=>{schedule=0;play();},Math.max(0,m.startAt-clock.now()));
      }
    }else{
      clearTimeout(schedule);schedule=launchAt=0;
      if(!m.running){if(!audio.paused)audio.pause();}
      else if(!audio.ended)play();
    }
  }
  function update(m){
    if(!m.v15)return;
    if(m.entry!==latest?.entry){lastStats=-Infinity;manual=false;err=null;}
    latest=m;lastPacket=performance.now();
    trim(m.keep);
    yt.update(m);
    transport(m);display(m);
    const item=assets.get(m.entry);
    const label={music:'伴奏',original:'原唱',guide:'導唱',vocal:'清唱'}[m.mode154]||'伴奏';
    $('source154').textContent=!m.entry||m.videoId?'':label+' · '+
      (playing?.data.layout?'本機雙軌':playing?'本機播放':'主機混音');
    $('recover154').hidden=!m.entry||!!m.videoId;
    $('mix154').hidden=!playing?.data.layout;
    const next=assets.get(m.keep.find(e=>e!==m.entry));
    const progress=x=>Math.floor(x.got/x.size*100)+'%';
    $('syncState').textContent=m.videoId?'YouTube 嵌入播放':!m.entry?'':
      (blocked||playing&&context&&context.state!=='running')?'請點「恢復收聽」':item?.fallback?'主機混音備援':
      item?.bytes&&!item.url?'下載中 '+progress(item):
      held?'等待主機恢復 · '+(m.fault153||'播放暫停'):
      m.pending?'等待同步開播':playing?'本機同步 · 下載 100%'+(next?.bytes&&!next.url?' · 下一首 '+progress(next):''):'主機混音';
  }
  $('mix154').onclick=()=>{
    if(!playing?.data.layout)return;
    post({op:'loaded',entry:playing.entry,ok:false});
  };
  const watch=setInterval(()=>{
    if(latest&&performance.now()-lastPacket>5000){audio.pause();yt.stall();}
  },1000);
  function caption(){
    const {lines,scale,offset}=playing.data,t=(position()-offset)/scale;
    const i=Math.max(0,lines.findLastIndex(l=>l.start<=t)),line=lines[i];
    if(!line||line.start-t>4)return null;
    const c={text:line.text,next:lines[i+1]?.text||''};
    if(line.words?.length)c.fill=line.words.map((w,j)=>{
      const end=w.end??line.words[j+1]?.start??line.end??w.start+.5;
      return [w.text,Math.min(100,Math.max(0,100*(t-w.start)/Math.max(.01,end-w.start)))];
    });
    return c;
  }
  return {volume(v){audio.volume=v/100;yt.volume(v);},update,receive,bytes,position,caption,get local(){return !!playing;},
    listen(){unlock();blocked=false;if(latest?.running&&!held)play();},
    close(){$('source154').textContent='';$('recover154').hidden=$('mix154').hidden=true;
      $('mix154').onclick=null;group.hidden=true;$('syncMetrics').textContent=$('syncHint').textContent='';closed=true;panel.hidden=true;mode.onchange=null;
      for(const key in counts)audio.removeEventListener(key,observe);
      audio.removeEventListener('pause',interrupted);
      prepared?.close().catch(()=>{});
      if(context){context.onstatechange=null;context.suspend().catch(()=>{});}
      clearTimeout(timer);clearInterval(watch);stop();trim([]);yt.close();audio.onerror=null;$('syncState').textContent='';}};
}

// The official API exposes buffering, but no reliable ad boundary.
function followYoutube(clock,post,request=()=>{}){
  let intentUntil=0,playerError=null,manualSeek=false,expected=null;
  function intent(playing){
    if(!msg?.control151||msg.needsWindow||msg.holding||ad||broken||document.hidden||msg.youtubeStart)return;
    if(msg.playing===playing||performance.now()<settleUntil)return;
    expected=playing;intentUntil=performance.now()+1500;
    request(playing?'play':'pause');
  }
  let launch=0,launchTimer;
  let retries=0,lastFault=0,retryAt=0,settleUntil=0;
  let msg,player,enabled=false,ready=false,waiting='',ad=false,changedAt=0,lastSeek,requested,broken=false;
  const status=$('ytState'),box=$('ytPlayer');
  function wait(reason,text){
    status.textContent=text;
    if(reason!==waiting){waiting=reason;post({op:'wait15',entry:msg?.entry,text:reason});}
  }
  function destroy(retrying=false){
    clearTimeout(launchTimer);launch=0;
    if(!retrying){retries=lastFault=retryAt=0;}
    changedAt=settleUntil=intentUntil=0;expected=playerError=null;manualSeek=false;
    const old=player;
    player=null;ready=false;broken=false;ad=false;lastSeek=requested=undefined;waiting='';
    old?.destroy();box.replaceChildren();
    $('ytAd').textContent='我在看廣告';
  }
  function mount(){
    if(!msg?.videoId||player||!enabled||broken||document.hidden||performance.now()<retryAt||(msg.holding&&!msg.waitingYT))return;
    if(!window.YT?.Player){
      if($('youtubeApi'))return;
      window.onYouTubeIframeAPIReady=mount;
      const script=document.createElement('script');
      script.id='youtubeApi';script.src='https://www.youtube.com/iframe_api';
      script.referrerPolicy='strict-origin-when-cross-origin';
      script.onerror=()=>{script.remove();wait('無法播放','YouTube 載入失敗，請重試');};
      document.head.append(script);return;
    }
    const el=document.createElement('div');box.append(el);
    const valid=e=>player&&e.target===player;
    wait('緩衝','正在載入影片…');
    player=new YT.Player(el,{videoId:msg.videoId,width:'100%',height:'100%',
      playerVars:{origin:location.origin,controls:1,playsinline:1,start:Math.floor(msg.time||0)},
      events:{
        onReady(e){if(valid(e)){ready=true;post({op:'ready151',entry:msg.entry});player.setVolume(Number($('listenVolume').value));
          if(msg.running&&msg.time>1.8){
            player.seekTo(msg.time+Math.max(0,clock.now()-msg.stamp)/1000,true);
            changedAt=performance.now();settleUntil=changedAt+600;
          }
          align();}},
        onStateChange(e){
          if(!valid(e)||ad||broken)return;
          if(e.data===3)wait('緩衝','緩衝中，其他人繼續播放');
          if(e.data===1){if(requested===false)intent(true);wait('','同步播放');requested=true;}
          if(e.data===2){if(requested===true&&waiting==='')intent(false);requested=false;wait(msg.running?'待啟用':'',msg.running?'請按影片播放鍵或重新同步':'已暫停');}
        },
        onAutoplayBlocked(){if(player)wait('待啟用','請按影片中的播放鍵');},
        onError(e){
          if(!valid(e))return;
          if(performance.now()-lastFault>90000)retries=0;
          if(e.data===5&&retries<2&&!ad){
            lastFault=performance.now();
            retryAt=lastFault+[900,3200][retries++];
            destroy(true);
            wait('緩衝','YouTube 播放錯誤，正在重新連線…');
            return;
          }
          broken=true;
          wait('無法播放',({100:'私人、已下架或不存在',101:'影片禁止嵌入',150:'影片禁止嵌入',153:'播放來源識別失敗'})[e.data]||'無法播放（'+e.data+'），請重試或請房主跳過');
        }
      }});
  }
  function align(){
    if(!ready||ad||broken||document.hidden||!msg.videoId)return;
    if(msg.waitingYT){
      if(player.getPlayerState()===1)player.pauseVideo();
      status.textContent='播放器就緒，等待其他人';return;
    }
    if(msg.youtubeStart&&!msg.running&&!msg.holding){
      if(launch!==msg.youtubeStart){
        clearTimeout(launchTimer);
        launch=msg.youtubeStart;
        launchTimer=setTimeout(()=>{
          if(!document.hidden&&ready&&!broken&&!ad&&launch===msg.youtubeStart){
            requested=true;player.playVideo();
          }
        },Math.max(0,launch-clock.now()));
      }
      return;
    }
    if(launch){clearTimeout(launchTimer);launch=0;}
    if(expected!==null&&msg.playing!==expected&&performance.now()<intentUntil)return;
    expected=null;
    const running=msg.running&&!msg.holding&&clock.now()-msg.stamp<850;
    if(requested!==running){
      requested=running;
      if(requested)player.playVideo();else player.pauseVideo();
    }
    const state=player.getPlayerState();
    if(performance.now()<settleUntil)return;
    if(!running||state!==1){
      playerError=null;
      if(!running&&!msg.holding&&state===2&&lastSeek!==msg.seek){
        lastSeek=msg.seek;
        if(Math.abs(player.getCurrentTime()-msg.time)>.15)player.seekTo(msg.time,true);
      }
      return;
    }
    const speed=msg.speed||1;
    const target=msg.time+speed*Math.max(0,clock.now()-msg.stamp)/1000;
    const diff=target-player.getCurrentTime(),now=performance.now();
    playerError=diff;
    const jumped=manualSeek||(lastSeek!==undefined&&lastSeek!==msg.seek);
    manualSeek=false;
    lastSeek=msg.seek;
    // A repeated seek may land on the preceding keyframe. Reserve seeks for
    // transport changes and large gaps. Use only rates offered by this video.
    if(jumped||(Math.abs(diff)>1.8&&now-changedAt>1800)){
      player.seekTo(target,true);changedAt=now;settleUntil=now+600;return;
    }

    const rates=player.getAvailablePlaybackRates().filter(r=>Math.abs(r-speed)<=.5);
    const current=player.getPlaybackRate();
    const error=diff-(current-speed)*.09;
    const rate=Math.abs(error)>.032?rates.filter(r=>(r-speed)*error>0)
      .sort((a,b)=>(Math.abs(error)>.4?-1:1)*(Math.abs(speed-a)-Math.abs(speed-b)))[0]||speed:speed;
    if(current!==rate)player.setPlaybackRate(rate);
  }
  $('ytEnable').onclick=()=>{
    if(ad)return;
    enabled=true;
    if(broken)destroy();
    retryAt=0;
    $('ytEnable').textContent='重新同步';
    lastSeek=requested=undefined;manualSeek=true;intentUntil=0;mount();align();
  };
  $('ytAd').onclick=()=>{
    ad=!ad;
    $('ytAd').textContent=ad?'已回到影片':'我在看廣告';
    wait(ad?'廣告':'',ad?'等待廣告結束':'重新同步中');
    if(!ad){lastSeek=requested=undefined;align();}
  };
  function update(m){
    if(m.entry!==msg?.entry){
      destroy();
      $('ytStage').hidden=!m.videoId;
      $('scene').hidden=!!m.videoId;
      status.textContent='';
    }
    msg=m;
    if(!m.videoId)return;
    if(!enabled){wait('待啟用','請按「啟用 YouTube」');return;}
    mount();align();
  }
  function stall(){if(ready&&!ad){player.pauseVideo();requested=undefined;}}
  function visible(){if(document.hidden)stall();else if(msg?.videoId){mount();align();}}
  document.addEventListener('visibilitychange',visible);
  return {update,stall,
    error:()=>ready&&!broken&&!ad&&!waiting?playerError:null,
    enable(){if(msg?.videoId&&!enabled)$('ytEnable').click();},
    resync(){if(msg?.videoId)$('ytEnable').click();},
    volume(v){if(ready)player.setVolume(v);},close(){
    document.removeEventListener('visibilitychange',visible);
    enabled=false;msg=null;destroy();$('ytStage').hidden=true;$('scene').hidden=false;
    $('ytEnable').textContent='啟用 YouTube';
  }};
}
