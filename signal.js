'use strict';
// The broker carries only authenticated encrypted signaling, never media, names in clear or chat.
const Rendezvous=(()=>{
  const enc=new TextEncoder(),dec=new TextDecoder();
  const b64=buf=>btoa(String.fromCharCode(...new Uint8Array(buf))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
  const raw=str=>Uint8Array.from(atob(str.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
  const random=()=>b64(crypto.getRandomValues(new Uint8Array(16)));
  const curve={name:'ECDH',namedCurve:'P-256'};
  async function open(link,onPacket,status){
    const host=!link,sub=crypto.subtle;
    const pair=await sub.generateKey(curve,false,['deriveBits']);
    const pub=b64(await sub.exportKey('raw',pair.publicKey));
    const [salt,owner]=host?[random(),pub]:link.split('.');
    if(!/^[\w-]{22}$/.test(salt)||!/^[\w-]{87}$/.test(owner))throw Error('邀請不完整');
    const topic='zz14/'+b64(await sub.digest('SHA-256',enc.encode(salt+owner)));
    const inbox=topic+'/'+(host?'in':pub);
    const socket=mqtt.connect('wss://broker.emqx.io:8084/mqtt',{
      clientId:'z'+random(),clean:true,keepalive:45,reconnectPeriod:4000,connectTimeout:12000,
      queueQoSZero:false,resubscribe:false,timerVariant:'native'
    });
    let closed=false,ready=false,count=0;
    const reset=setInterval(()=>count=0,1000);
    async function key(id){
      const remote=await sub.importKey('raw',raw(host?id:owner),curve,false,[]);
      const bits=await sub.deriveBits({name:'ECDH',public:remote},pair.privateKey,256);
      const base=await sub.importKey('raw',bits,'HKDF',false,['deriveKey']);
      return sub.deriveKey({name:'HKDF',hash:'SHA-256',salt:raw(salt),info:enc.encode(owner+id)},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
    }
    async function send(id,message){
      if(!ready||closed)return;
      if(!host)id=pub;
      const iv=crypto.getRandomValues(new Uint8Array(12));
      const dest=topic+'/'+(host?id:'in');
      const data=await sub.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(dest)},await key(id),enc.encode(JSON.stringify(message)));
      if(!closed&&ready)socket.publish(dest,[id,b64(iv),b64(data)].join('.'),{qos:0,retain:false});
    }
    socket.on('connect',()=>socket.subscribe(inbox,(err,grants)=>{
      if(closed)return;
      ready=!err&&grants?.[0]?.qos===0;status(ready);
    }));
    socket.on('error',()=>{if(!closed)status(false);});
    socket.on('close',()=>{ready=false;if(!closed)status(false);});
    socket.on('message',async(name,bytes,packet)=>{
      if(closed||packet.retain||name!==inbox||bytes.length>36000||++count>60)return;
      try{
        const [id,iv,data]=dec.decode(bytes).split('.');
        if(!/^[\w-]{87}$/.test(id)||(!host&&id!==pub)||iv.length!==16)return;
        const clear=await sub.decrypt({name:'AES-GCM',iv:raw(iv),additionalData:enc.encode(name)},await key(id),raw(data));
        if(!closed)await onPacket(id,JSON.parse(dec.decode(clear)));
      }catch{/* Ignore forged or malformed public messages. */}
    });
    return {link:salt+'.'+owner,send,close(){closed=true;clearInterval(reset);socket.end(true);}};
  }
  return {open,random};
})();
function chatLine(name,body){
  const log=$('chatLog'),line=document.createElement('p'),who=document.createElement('strong');
  who.textContent=name+'　';line.append(who,body);log.append(line);
  if(log.children.length>80)log.firstChild.remove();
  log.scrollTop=log.scrollHeight;
}
function chatForm(deliver){
  $('chatForm').onsubmit=e=>{
    e.preventDefault();
    const text=$('chatText').value.trim().slice(0,180);
    if(text)deliver(text);
    $('chatText').value='';
  };
}
