'use strict';
// Only a reload in the same tab may recover this room's approval. The pointer
// is scoped to the full invitation fingerprint, never to a nickname or URL alone.
async function roomResume(link){
  const prefix='zzktv.resume.1.';
  const fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
    new TextEncoder().encode(link))),v=>v.toString(16).padStart(2,'0')).join('');
  const pointer=prefix+fingerprint;
  let key,saved,timer;
  function clear(){
    clearTimeout(timer);
    saved=null;
    try{
      if(key)localStorage.removeItem(key);
      sessionStorage.removeItem(pointer);
    }catch{}
    key=null;
  }
  function valid(record){
    return record&&/^[0-9a-f]{20}$/.test(record.roomId)&&/^[\w-]{22}$/.test(record.resume)
      &&Number.isSafeInteger(record.expires)&&record.expires>Date.now();
  }
  function expire(){
    clearTimeout(timer);
    timer=setTimeout(clear,Math.min(21600000,Math.max(0,saved.expires-Date.now())));
  }
  try{
    for(let i=localStorage.length-1;i>=0;i--){
      const k=localStorage.key(i);
      if(!k?.startsWith(prefix))continue;
      try{if(!valid(JSON.parse(localStorage.getItem(k))))localStorage.removeItem(k);}
      catch{localStorage.removeItem(k);}
    }
    // A newly opened tab can inherit a copy of its opener's sessionStorage.
    // Forget that pointer without deleting the original tab's local grant.
    if(performance.getEntriesByType('navigation')[0]?.type!=='reload'){
      sessionStorage.removeItem(pointer);
    }else{
      const k=sessionStorage.getItem(pointer);
      if(k?.startsWith(prefix)){
        const record=JSON.parse(localStorage.getItem(k));
        if(valid(record)&&k.startsWith(prefix+record.roomId+'.')&&record.fingerprint===fingerprint){
          saved=record;key=k;expire();
        }
      }
    }
  }catch{/* Storage may be unavailable. Manual approval remains usable. */}
  return {clear,get saved(){return valid(saved)?saved:null;},save({roomId,expires,resume}){
    if(!valid({roomId,expires,resume}))return;
    try{
      key??=prefix+roomId+'.'+Rendezvous.random();
      saved={roomId,expires,resume,fingerprint};
      sessionStorage.setItem(pointer,key);
      localStorage.setItem(key,JSON.stringify(saved));
      expire();
    }catch{clear();}
  }};
}
async function autoJoin(nick,cache){
  let recovering=!!cache?.saved;
  const invalidate=()=>{cache?.clear();stop();};
  let seq=1,signal,answer,working=false,online=false,stopped=false,timeout,lost,attempts=0;
  let deadline=Date.now()+60000;
  const join=()=>{
    if(!stopped&&!online&&Date.now()>deadline){
      invalidate();disconnected();notice('邀請無回應，請確認房主仍在線上或索取新連結');return;
    }
    if(stopped||online)return;
    if(recovering&&!cache.saved){invalidate();notice('續接已過期，請重新申請');return;}
    signal?.send('',recovering?{seq,type:'resumeProbe'}:{seq,type:'join',nick});
  };
  const repeat=setInterval(join,4500);
  function stop(){
    stopped=true;clearInterval(repeat);clearTimeout(timeout);clearTimeout(lost);signal?.close();
  }
  function retry(){
    if(stopped)return;
    deadline=Date.now()+60000;seq++;online=working=false;answer=null;clearTimeout(timeout);clearTimeout(lost);
    if(connection)connection.onclose=null;
    if(peer)peer.onconnectionstatechange=null;
    disconnected();connection=null;microphone=null;
    if(++attempts>5){stop();notice('無法恢復直連，請重新開啟邀請或改用其他網路');return;}
    notice('連線中斷，正在重新加入…');
    join();
  }
  async function packet(id,msg){
    if(stopped||msg.seq!==seq)return;
    if(msg.type==='denied'){invalidate();disconnected();notice('房主已拒絕或中止連線');return;}
    if(online)return;
    if(msg.type==='resumeChallenge'&&recovering){
      const record=cache.saved;
      if(record)signal.send('',{seq,type:'resumeProof',nonce:msg.nonce,roomId:record.roomId,resume:record.resume});
      return;
    }
    if(msg.type==='wait'){deadline=Date.now()+60000;notice('申請已送達，等待房主核准');return;}
    if(msg.type!=='offer')return;
    if(answer)return signal.send('',{seq,type:'answer',code:answer});
    if(working)return;
    working=true;
    const version=seq,pc=peer=createPeer();
    notice('已核准，正在連接舞台…');
    timeout=setTimeout(retry,24000);
    pc.ontrack=e=>{if(version===seq&&!stopped)$('track').srcObject=new MediaStream([e.track]);};
    pc.onconnectionstatechange=()=>{
      if(stopped||version!==seq)return;
      clearTimeout(lost);
      if(pc.connectionState==='failed')retry();
      else if(pc.connectionState==='disconnected')lost=setTimeout(retry,5500);
    };
    pc.ondatachannel=e=>{
      if(stopped||version!==seq||e.channel.label!=='live')return;
      recovering=false;online=true;attempts=0;clearTimeout(timeout);
      bind(e.channel);$('micHint').hidden=$('mic').hidden=false;
      e.channel.onclose=()=>{if(!stopped&&version===seq)retry();};
      $('track').play().catch(()=>{});
    };
    try{
      await pc.setRemoteDescription(await readPair(msg.code,'offer'));
      for(const t of pc.getTransceivers())t.direction='sendrecv';
      const code=await pairingCode(pc,await pc.createAnswer());
      if(!stopped&&version===seq){answer=code;signal.send('',{seq,type:'answer',code});}
    }catch{if(!stopped&&version===seq)retry();}
  }
  signal=await Rendezvous.open(secret,packet,ok=>{
    if(stopped||online)return;
    notice(ok?'正在申請加入…':'配對服務重新連線中…');
    if(ok)join();
  }).catch(e=>{stop();throw e;});
  window.addEventListener('pagehide',stop,{once:true});
  return {stop:invalidate};
}
