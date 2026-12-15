'use strict';
// Queue and transport belong only to this peer. Ordered channel boundaries delimit tracks.
function createHome(channel){
  const video=$('track'),scene=$('scene');
  let ctx,master,shift,stage,timer,closed=false;
  let serial=0,incoming=0,url,source,buffer,pending=[],size=0,done=false,meta,previous;
  let ticket=0,failed=false;
  const streamable=window.MediaSource?.isTypeSupported('audio/mpeg');
  const transmit=data=>{if(channel.readyState==='open')channel.send(JSON.stringify(data));};
  const status=text=>$('transfer').textContent=text;
  function reset(){
    serial++;
    incoming=0;
    meta=previous=source=buffer=null;
    size=0;pending=[];done=failed=false;
    video.pause();video.removeAttribute('src');video.load();
    if(url)URL.revokeObjectURL(url);
    url=null;
    $('lyric').replaceChildren();$('following').textContent='';
    $('retry').hidden=true;status('');
    $('seek').disabled=true;
  }
  function fail(){
    if(closed||failed)return;
    reset();failed=true;room.playing=false;
    transmit({op:'cancel'});render();
    $('retry').hidden=false;status('傳送中斷或檔案無法播放');
  }
  function request(){
    reset();
    room.position=0;room.playing=!!room.current;
    if(room.current){
      status('正在取得音訊…');
      transmit({op:'track',id:room.current.id,n:serial});
    }else transmit({op:'cancel'});
    render();
  }
  function next(){
    room.current=room.queue.shift()||null;
    request();
  }
  function play(){
    if(closed||!url||!room.playing||video.ended||!video.paused)return;
    const id=serial;
    video.play().catch(e=>{
      if(id!==serial||e.name==='AbortError')return;
      if(e.name!=='NotAllowedError')return fail();
      room.playing=false;render();notice('請按播放啟用聲音');
    });
  }
  function pump(){
    if(!buffer||buffer.updating||source?.readyState!=='open')return;
    try{
      if(pending.length)buffer.appendBuffer(pending.shift());
      else if(done)source.endOfStream();
    }catch{fail();}
  }
  function begin(msg){
    meta=msg;incoming=msg.n;
    if(!msg.lines.length)$('lyric').textContent='此曲沒有可用的同步文字歌詞';
    if(!streamable)return;
    const ms=source=new MediaSource();
    ms.onsourceopen=()=>{
      if(source!==ms||buffer)return;
      try{
        buffer=ms.addSourceBuffer('audio/mpeg');
        buffer.onupdateend=()=>{if(ms===source)pump();};
        buffer.onerror=()=>{if(ms===source)fail();};
        pump();
      }catch{fail();}
    };
    video.src=url=URL.createObjectURL(ms);
  }
  function bytes(data){
    if(incoming!==serial||!meta||done)return;
    size+=data.byteLength;
    if(size>128*1024*1024)return fail();
    pending.push(data);
    if(streamable)pump();
    status('接收中 · '+(size/1048576).toFixed(1)+' MB');
  }
  function receive(msg){
    if(msg.type==='home'&&!me){
      me={role:'host',user:'self',songs:msg.songs};
      $('pair').hidden=true;$('createHome').hidden=false;
      notice('配對成功 · '+me.songs.length+' 首');
      return;
    }
    if(msg.n!==serial||!room?.current)return;
    if(msg.type==='busy'){
      const n=serial;
      setTimeout(()=>{if(!closed&&serial===n)request();},750);
    }else if(msg.type==='begin')begin(msg);
    else if(msg.type==='failed')fail();
    else if(msg.type==='end'){
      if(!meta||msg.size!==size)return fail();
      done=true;
      if(streamable)pump();
      else{
        video.src=url=URL.createObjectURL(new Blob(pending,{type:'audio/mpeg'}));
        pending=[];
      }
      status('已接收 · '+(size/1048576).toFixed(1)+' MB');
    }
  }
  function command(op,{value,id,entry}){
    ctx.resume().catch(()=>{});
    if(op==='add'){
      const song=me.songs.find(s=>s.id===id);
      if(!song||room.queue.some(s=>s.id===id))return;
      room.queue.push({...song,owner:'self',entry:++ticket});
      notice(song.title+' 已點播');
      if(!room.current)return next();
    }else if(op==='first'||op==='remove'){
      const i=room.queue.findIndex(s=>s.entry===entry);
      if(i<0)return;
      const song=room.queue.splice(i,1)[0];
      if(op==='first')room.queue.unshift(song);
    }else if(op==='volume'){
      master.gain.value=value/100;room.settings.volume=value;
    }else if(op==='key'){
      shift(value);room.settings.key=value;
    }else if(!room.current)return;
    else if(op==='skip')return next();
    else if(op==='pause'){room.playing=false;video.pause();}
    else if(op==='seek'){
      if(video.readyState)video.currentTime=Math.min(value,video.buffered.length?video.buffered.end(video.buffered.length-1):0);
    }else if(op==='play'||op==='restart'){
      if(failed)return request();
      if(op==='restart'&&video.readyState)video.currentTime=0;
      room.playing=true;play();
    }
    render();
  }
  const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
  function paint(){
    if(closed||!room)return;
    const pos=room.position=video.currentTime;
    const duration=Number.isFinite(video.duration)&&done?video.duration:room.current?.duration||0;
    $('elapsed').textContent=clock(pos)+' / '+clock(duration);
    $('seek').max=duration||1;
    if(document.activeElement!==$('seek'))$('seek').value=pos;
    if(!meta?.lines.length)return;
    const t=(pos-meta.offset)/meta.scale;
    const i=meta.lines.findLastIndex(l=>l.start<=t);
    const line=meta.lines[Math.max(0,i)];
    if(previous!==line){
      previous=line;
      const el=$('lyric');
      el.textContent=line.text;
      if(line.words?.length)el.replaceChildren(...line.words.map(w=>{
        const span=document.createElement('span');span.textContent=w.text;return span;
      }));
      el.classList.remove('sung');requestAnimationFrame(()=>el.classList.add('sung'));
      $('following').textContent=meta.lines[Math.max(0,i)+1]?.text||'';
    }
    line.words?.forEach((w,j)=>{
      const end=w.end??line.words[j+1]?.start??line.end??w.start+.5;
      $('lyric').children[j].style.setProperty('--fill',Math.min(100,Math.max(0,100*(t-w.start)/Math.max(.01,end-w.start)))+'%');
    });
  }
  $('leaveHome').onclick=()=>{
    if(confirm('離開後會清空待播，再次加入需要新邀請。確定離開？')){
      channel.close();disconnected();
    }
  };
  $('openHome').onclick=async()=>{
    if(closed||room)return;
    $('openHome').disabled=true;
    try{
      ctx=new AudioContext();await ctx.resume();
      if(closed)return;
      document.querySelector('main').classList.add('solo');
      $('createHome').hidden=true;$('homeStage').hidden=false;
      stage=createKtvStage(video,$('theme'));
      const input=ctx.createMediaElementSource(video),mix=ctx.createGain();
      input.connect(mix);stage.connect(ctx,input);
      master=ctx.createGain();master.gain.value=.8;master.connect(ctx.destination);
      shift=pitchShift(ctx,mix,master);shift(0);
      room={name:$('homeName').value.trim()||'我的練唱室',online:true,playing:false,current:null,queue:[],position:0,
        settings:{volume:80,key:0,guide:0,mode:'music'}};
      $('retry').onclick=request;
      $('expand').onclick=async()=>{
        if(document.fullscreenElement)return document.exitFullscreen();
        try{await scene.requestFullscreen();}catch{scene.classList.toggle('large');}
      };
      video.oncanplay=()=>{$('seek').disabled=false;play();};
      video.onended=()=>{if(done&&room?.current)next();};
      video.onerror=()=>{if(url)fail();};
      timer=setInterval(paint,70);
      render();notice('已開房 · 點選歌曲開始演唱');
    }catch{notice('音訊啟用失敗，請使用新版 Chrome 或 Safari');$('openHome').disabled=false;}
  };
  function close(){
    if(closed)return;
    closed=true;clearInterval(timer);reset();
    ctx?.close();scene.classList.remove('large');
    if(document.fullscreenElement===scene)document.exitFullscreen();
    $('now').textContent=$('artist').textContent='';
  }
  return {bytes,receive,command,close};
}
