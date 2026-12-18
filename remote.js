'use strict';
const $=id=>document.getElementById(id);
const roomId=new URLSearchParams(location.search).get('room');
const secret=location.hash.slice(1);
let resumeCache,automatic,shared,home,connection,peer,me,room,microphone,tab='browse',lastRows='';
const notice=text=>$('status').textContent=text;
function send(op,extra={}){
  if(!connection || ![1,'open'].includes(connection.readyState))return notice('連線已中斷，請重新加入');
  if(home)return home.command(op,extra);
  connection.send(JSON.stringify({op,entry:room?.current?.entry,...extra}));
}
function render(){
  if(!room || !me)return;
  $('name').textContent=room.name;
  $('role').textContent=shared?'線上歡唱':home?'在家獨唱':me.role==='host'?'房主遙控':'訪客點歌';
  $('pair').hidden=true;
  $('room').hidden=false;
  $('live').textContent=!room.online?'等待電視端連線':room.playing?'演唱中':'等待播放';
  const yt=room.current?.source==='youtube';
  $('youtube').hidden=!!home||!me.youtube;
  $('ytNotice').hidden=!yt;
  $('ytNotice').textContent=(shared?'':'僅在主機播放。')+'YouTube 影片無法調整升降調、導唱或去人聲。';
  for(const id of ['mode','guide','key','seek'])$(id).disabled=yt;
  $('now').textContent=room.current?.title||'選一首歌，開始唱';
  $('artist').textContent=room.current?.artist||'';
  $('list').textContent='待播 '+room.queue.length;
  $('host').hidden=me.role!=='host';
  $('toggle').textContent=room.playing?'暫停':'播放';
  $('seek').max=room.current?.duration||1;
  if(document.activeElement!==$('seek'))$('seek').value=room.position;
  for(const key of ['volume','key','guide','mode']){
    if(document.activeElement!==$(key))$(key).value=room.settings[key];
  }
  const query=$('search').value.trim().toLowerCase();
  const signature=JSON.stringify([tab,query,room.queue,room.current?.entry]);
  if(signature===lastRows)return;
  lastRows=signature;
  const rows=$('rows');
  rows.replaceChildren();
  if(tab==='youtube')return;
  const ranks=new Map(room.queue.map((item,i)=>[item.id,i+1]));
  const list=tab==='browse'?me.songs.filter(song=>(song.title+' '+song.artist).toLowerCase().includes(query)):
    room.queue.filter(song=>tab==='list'||song.owner===me.user);
  if(!list.length)rows.textContent=tab==='browse'?'沒有符合的歌曲':'尚未點歌';
  for(const song of list){
    const row=document.createElement('div');
    row.className='row';
    const info=document.createElement('div'),title=document.createElement('strong'),artist=document.createElement('small');
    const rank=tab==='browse'?ranks.get(song.id):room.queue.indexOf(song)+1;
    title.textContent=(tab==='browse'?'':rank+'　')+song.title;
    artist.textContent=(tab==='browse'||home||song.source==='youtube'?'':'本機 · ')+song.artist+(home&&song.direct?' · 原檔音訊':'');
    info.append(title,artist);row.append(info);
    function action(text,op){
      const button=document.createElement('button');
      button.textContent=text;
      button.onclick=()=>{
        button.disabled=true;
        send(op,{id:song.id,entry:song.entry});
        setTimeout(()=>{if(button.isConnected)button.disabled=false;},1500);
      };
      row.append(button);
      return button;
    }
    if(tab==='browse'){
      const button=action(rank?'✓ 第 '+rank+' 首':'＋ 點歌','add');
      button.className=rank?'done':'primary';
      button.disabled=!!rank;
    }else{
      if(me.role==='host')action('插播','first');
      if(song.owner===me.user || me.role==='host')action('取消','remove');
    }
    rows.append(row);
  }
}
let parts='';
function receive(event){
  if(shared&&typeof event.data!=='string')return shared.sync.bytes(event.data);
  if(home&&typeof event.data!=="string")return home.bytes(event.data);
  let msg=JSON.parse(event.data);
  if(msg.type==='part'){
    parts+=msg.part;
    if(!msg.last)return;
    msg=JSON.parse(parts);parts='';
  }
  if(msg.type==='club16'){shared?.panel.show(msg);return;}
  if(shared?.sync.receive(msg))return;
  if(msg.type==='resumeGrant'&&shared){resumeCache?.save(msg);return;}
  if(msg.type==='ended'&&automatic){automatic.stop();disconnected();return;}
  if(msg.type==='chat'&&shared){chatLine(msg.name,msg.text);return;}
  if(msg.type==='stage'){shared?.show(msg);return;}
  if(home)return home.receive(msg);
  if(msg.type==='error'){notice(msg.message);lastRows='';}
  if(msg.type==='hello'){$('apply').hidden=true;me=msg;lastRows='';notice('已連線 · 共 '+me.songs.length+' 首');}
  if(msg.type==='state'){
    const added=[msg.current,...msg.queue].find(x=>x && x.owner===me?.user &&
      ![room?.current,...(room?.queue||[])].some(old=>old?.entry===x.entry));
    if(added)notice(added.title+' 已點播');
    room=msg;
  }
  render();
}
function disconnected(){
  shared?.close();shared=null;
  home?.close();home=null;
  $('room').hidden=$('createHome').hidden=true;
  $('rows').replaceChildren();
  me=room=null;parts=lastRows='';
  peer?.close();$('track').srcObject=null;
  microphone?.getTracks().forEach(track=>track.stop());
  notice('連線已結束，請重新取得邀請。');
}
function bind(channel){
  connection=channel;
  if(channel.label==='live'){channel.binaryType='arraybuffer';shared=sharedStage(channel);}
  if(channel.label==='home'){channel.binaryType='arraybuffer';home=createHome(channel);}
  channel.onmessage=receive;
  channel.onclose=disconnected;
  channel.onerror=()=>notice('無法連線，請確認私人網路或重新配對。');
}
for(let i=-6;i<=6;i++)$('key').add(new Option(i===0?'原調':i>0?'+'+i:String(i),String(i)));
for(const key of ['volume','guide','key','mode','seek']){
  $(key).onchange=()=>{send(key,{value:key==='mode'?$(key).value:Number($(key).value)});$(key).blur();};
}
$('toggle').onclick=()=>send(room.playing?'pause':'play');
$('restart').onclick=()=>send('restart');
$('skip').onclick=()=>send('skip');
$('refresh').onclick=()=>send('refresh');
$('search').oninput=render;
enableYoutubeForm(id=>send('youtube',{id}),notice);
for(const key of ['browse','youtube','list','mine'])$(key).onclick=()=>{
  tab=key;
  for(const button of document.querySelectorAll('nav button'))button.setAttribute('aria-pressed',String(key===button.id));
  $('ytForm').hidden=tab!=='youtube';
  $('refresh').hidden=tab==='youtube';
  $('search').hidden=tab!=='browse';
  $('rows').classList.remove('enter');
  requestAnimationFrame(()=>$('rows').classList.add('enter'));
  render();
};
if(roomId && secret){
  const socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/party-socket/'+encodeURIComponent(roomId));
  bind(socket);
  socket.onopen=()=>socket.send(JSON.stringify({token:secret}));
}else{
  if(new URLSearchParams(location.search).has('live')){
    document.querySelector('#pair h1').textContent='線上歡唱 · 加入包廂';
    $('role').textContent='共用舞台';
  }else if(new URLSearchParams(location.search).has('home')){
    document.querySelector('#pair h1').textContent='在家獨唱 · 私人邀請';
    $('role').textContent='獨立包廂';
  }
  const quickInvite=new URLSearchParams(location.search).has('join');
  if(quickInvite){
    $('role').textContent='線上歡唱';
    async function joinApproved(nick){
      $('applyButton').disabled=true;
      notice(nick?'正在申請加入…':'正在恢復已核准的連線…');
      try{automatic=await autoJoin(nick,resumeCache);}
      catch{notice('無法啟用自動連線，請檢查邀請並使用新版瀏覽器');$('apply').hidden=false;$('applyButton').disabled=false;}
    }
    $('applyForm').onsubmit=e=>{
      e.preventDefault();
      const nick=$('nick').value.trim();
      if(nick&&!$('applyButton').disabled)joinApproved(nick);
    };
    roomResume(secret).catch(()=>null).then(cache=>{
      resumeCache=cache;
      if(cache?.saved)joinApproved('');
      else $('apply').hidden=false;
    });
  }
  $('pair').hidden=quickInvite;
  $('accept').disabled=!secret;
  notice(secret?'收到私人邀請':'請使用房主提供的邀請連結');
  $('accept').onclick=async()=>{
    $('accept').disabled=true;
    try{
      notice('正在建立回傳碼…');
      peer=createPeer();
      peer.ontrack=event=>{
        if(event.track.kind==='audio'){
          $('track').srcObject=new MediaStream([event.track]);
        }
      };
      peer.ondatachannel=event=>{
        bind(event.channel);
        $('micHint').hidden=$('mic').hidden=!peer.getSenders().some(sender=>sender.track?.kind==='audio') &&
          !peer.getTransceivers().some(t=>t.receiver.track.kind==='audio');
      };
      peer.onconnectionstatechange=()=>{
        if(peer.connectionState==='failed'&&connection)disconnected();
        if(peer.connectionState==='failed')notice('網路無法直連，請改用私人網路邀請');
      };
      await peer.setRemoteDescription(await readPair(secret,'offer'));
      for(const t of peer.getTransceivers())if(t.receiver.track.kind==='audio')t.direction=t.receiver.track.muted&&!$('track').srcObject?'sendonly':'sendrecv';
      $('answer').value=await pairingCode(peer,await peer.createAnswer());
      $('answer').hidden=$('copy').hidden=false;
      notice('請將回傳碼提供給房主，等待連線');
    }catch{
      peer?.close();$('accept').disabled=false;notice('配對失敗，請用新版 Chrome 或 Safari 開啟完整連結。');
    }
  };
  $('copy').onclick=async()=>{try{await copyField($('answer'));notice('已複製，請私下傳給房主');}catch(error){notice(error.message);}};
  $('mic').onclick=async()=>{
    try{
      const sender=peer.getTransceivers().find(t=>t.receiver.track.kind==='audio').sender;
      if(microphone){
        microphone.getTracks().forEach(track=>track.stop());microphone=null;
        $('mic').setAttribute('aria-pressed','false');await sender.replaceTrack(null);$('mic').textContent='啟用手機麥克風';
      }else{
        microphone=await navigator.mediaDevices.getUserMedia({audio:true});
        if(connection.readyState!=='open'||(shared&&!shared.canSing()))throw Error();
        await sender.replaceTrack(microphone.getAudioTracks()[0]);if(!microphone)return;$('mic').setAttribute('aria-pressed','true');$('mic').textContent='關閉手機麥克風';
      }
    }catch{microphone?.getTracks().forEach(t=>t.stop());microphone=null;notice('麥克風無法啟用，請確認瀏覽器權限');}
  };
}
