'use strict';
function sharedStage(channel){
  const sync=followStage(channel);
  const panel=partyPanel16(false,(action,value,revision)=>send('club16',{action,value,revision}));
  const video=$('track'),scene=$('scene');
  let allowed=false,previous,closed=false;
  document.querySelector('main').classList.add('together');
  $('homeStage').hidden=$('stageControls').hidden=false;
  $('leaveHome').hidden=true;
  $('micHint').textContent='請戴耳機。開麥後房主與線上唱友會聽到你的歌聲，房主可以錄音。合唱時換歌不會關麥，唱完請手動關閉。';
  $('mic').disabled=true;
  $('chatBox').hidden=false;
  chatForm(text=>send('chat',{text}));
  if(!video.dataset.stage){createKtvStage(video,$('theme'));video.dataset.stage='on';}
  $('listen').onclick=async()=>{
    try{
      sync.listen();await video.play();
      $('listen').hidden=true;
    }catch{notice('請確認連線，重新按下收聽');}
  };
  $('recover154').onclick=$('listen').onclick;
  let lastRoute='';
  video.onplaying=()=>$('listen').hidden=true;
  video.onpause=()=>{if(!closed)$('listen').hidden=false;};
  $('listenVolume').oninput=()=>{const v=Number($('listenVolume').value);video.volume=v/100;sync.volume(v);};
  $('expand').onclick=async()=>{
    if(document.fullscreenElement)return document.exitFullscreen();
    try{await scene.requestFullscreen();}catch{scene.classList.toggle('large');}
  };
  $('exitLive').onclick=()=>{automatic?.stop();connection.close();disconnected();};
  $('boost153').oninput=()=>{
    const value=Number($('boost153').value);
    $('gain153').textContent=value+'%';
    send('gain153',{value});
  };
  function muted(){
    microphone?.getTracks().forEach(t=>t.stop());microphone=null;
    $('mic').textContent='啟用手機麥克風';
    $('mic').setAttribute('aria-pressed','false');
  }
  function show(msg){
    if(closed)return;
    allowed=msg.allowed;
    if(!allowed&&microphone)muted();
    $('mic').disabled=!allowed;
    $('who').textContent=msg.you+' · '+(msg.chorus?'全員合唱':allowed?'輪到你主唱':msg.lead+' 主唱');
    $('transfer').textContent=msg.count+' 位在線 · '+(msg.running?'演唱中':'等待播放');
    $('elapsed').textContent=Math.floor(msg.time/60)+':'+String(Math.floor(msg.time%60)).padStart(2,'0');
    $('voice153').hidden=!allowed||msg.level153==null;
    const track=microphone?.getAudioTracks()[0];
    const enabled=track?.readyState==='live';
    $('meter153').value=enabled?msg.level153||0:0;
    $('mic153').textContent=!enabled?'尚未開麥':track.muted?'裝置暫停收音':
      '主機收到 '+msg.level153+'% · '+(msg.level153>=95?'請降低增益':msg.level153?'收音中':'等待聲音');
    sync.update(msg);
    const route=[msg.entry,msg.mode154,sync.local,msg.running].join('/');
    // The incoming stream can be paused independently by a mobile browser.
    if(route!==lastRoute&&msg.running&&!msg.videoId&&!sync.local&&video.paused&&video.srcObject){
      video.play().catch(()=>{if(!closed)$('listen').hidden=false;});
    }
    lastRoute=route;
    if(!sync.local)paint(msg.entry,msg.caption);
  }
  const repaint=setInterval(()=>{if(sync.local)paint(room?.current?.entry,sync.caption());},20);
  function paint(entry,c){
    const el=$('lyric');
    const key=JSON.stringify([entry,c?.text,c?.fill?.length,c?.next]);
    if(previous!==key){
      previous=key;
      el.textContent=c?.text||(entry?'♪':'等待點歌');
      if(c?.fill)el.replaceChildren(...c.fill.map(([text])=>{
        const span=document.createElement('span');span.textContent=text;return span;
      }));
      $('following').textContent=c?.next||'';
    }
    c?.fill?.forEach(([,v],i)=>el.children[i].style.setProperty('--fill',v+'%'));
  }
  function close(){
    panel.close();$('voice153').hidden=true;$('boost153').value=125;$('gain153').textContent='125%';
    $('recover154').onclick=null;clearInterval(repaint);sync.close();closed=true;muted();$('chatLog').replaceChildren();video.pause();video.srcObject=null;
    scene.classList.remove('large');
    if(document.fullscreenElement===scene)document.exitFullscreen();
    for(const id of ['lyric','following','now','artist','who'])$(id).textContent='';
  }
  return {sync,show,close,panel,canSing:()=>allowed&&!closed};
}
