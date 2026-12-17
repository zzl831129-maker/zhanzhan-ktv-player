'use strict';
// Never forward the pasted URL, playlist, tracking parameters or timestamp.
function youtubeVideoId(input){
  try{
    const raw=input.trim();
    if(/[\\\s]/.test(raw))return null;
    const url=new URL(raw);
    if(!['https:','http:'].includes(url.protocol)||url.username||url.password||url.port)return null;
    let id;
    if(url.hostname==='youtu.be')id=url.pathname.slice(1).replace(/\/$/,'');
    else if(['www.youtube.com','youtube.com','m.youtube.com','music.youtube.com'].includes(url.hostname)){
      if(url.pathname==='/watch'&&url.searchParams.getAll('v').length===1)id=url.searchParams.get('v');
      else id=url.pathname.match(/^\/(?:shorts|embed)\/([^/]+)\/?$/)?.[1];
    }
    return typeof id==='string'&&/^[a-zA-Z0-9_-]{11}$/.test(id)?id:null;
  }catch{return null;}
}
function enableYoutubeForm(submit,notify){
  $('ytForm').onsubmit=event=>{
    event.preventDefault();
    const id=youtubeVideoId($('ytLink').value);
    if(!id){notify('請貼上單支 YouTube 影片的完整網址');$('ytLink').focus();return;}
    submit(id);
    $('ytLink').value='';
  };
}
