'use strict';
// Exchange the initial descriptions out of band. No room secret or catalog goes into the URL.
function createPeer(){
  return new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});
}
async function pairingCode(peer,description){
  await peer.setLocalDescription(description);
  if(peer.iceGatheringState!=='complete'){
    await new Promise(resolve=>{
      const timer=setTimeout(resolve,5000);
      peer.onicegatheringstatechange=()=>{
        if(peer.iceGatheringState==='complete'){clearTimeout(timer);resolve();}
      };
    });
  }
  const bytes=new TextEncoder().encode(peer.localDescription.sdp);
  const compressed=new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
  return btoa(String.fromCharCode(...new Uint8Array(await new Response(compressed).arrayBuffer())))
    .replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
}
async function readPair(code,type){
  const raw=code.trim().split('#').at(-1);
  if(!raw || raw.length>24000)throw Error('請貼上完整的配對碼');
  const bytes=Uint8Array.from(atob(raw.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const sdp=await new Response(stream).text();
  if(!sdp.startsWith('v=0')||sdp.length>60000)throw Error('配對碼格式錯誤');
  return {type,sdp};
}
async function copyField(input){
  input.focus();input.select();
  try{await navigator.clipboard.writeText(input.value);}
  catch{if(!document.execCommand('copy'))throw Error('請長按已選取的文字，選擇複製');}
}
