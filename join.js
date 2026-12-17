'use strict';
async function autoJoin(nick){
  let seq=1,signal,answer,working=false,online=false,stopped=false,timeout,lost,attempts=0;
  let deadline=Date.now()+60000;
  const join=()=>{
    if(!stopped&&!online&&Date.now()>deadline){
      stop();disconnected();notice('邀請無回應，請確認房主仍在線上或索取新連結');return;
    }
    if(!stopped&&!online)signal?.send('',{seq,type:'join',nick});};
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
    if(msg.type==='denied'){stop();disconnected();notice('房主已拒絕或中止連線');return;}
    if(online)return;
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
      online=true;attempts=0;clearTimeout(timeout);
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
  return {stop};
}
