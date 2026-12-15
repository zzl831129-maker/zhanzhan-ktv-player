'use strict';
const $ = id => document.getElementById(id), video = $('video');
const offsets=new Map();
const stageView=createKtvStage(video,$('stageTheme'));
const state = {songs:[],queue:[],current:null,lyrics:[],generation:0};
let context, gains, source, lyricAbort, loadAbort, libraryGeneration=0;
const preload = document.createElement('video');
preload.crossOrigin='anonymous'; preload.preload='metadata'; preload.muted=true;
function message(text){$('status').textContent=text;}
function saved(key,fallback=''){try{return localStorage.getItem('ktv-lite:'+key)??fallback;}catch{return fallback;}}
function save(key,value){try{localStorage.setItem('ktv-lite:'+key,value);}catch{}}
function button(text,handler){const b=document.createElement('button');b.textContent=text;b.onclick=handler;return b;}
let preparing = null;
const songButtons = new Map();
function updateRanks(){
  const ranks = new Map(state.queue.map((song,index)=>[song.id,index+1]));
  for(const [id,btn] of songButtons){
    const rank = ranks.get(id);
    const busy = preparing?.id===id;
    const label = busy ? '準備中…' : rank ? '✓ 第 '+rank+' 首' :
      state.current?.id===id ? '再點一次' : '＋ 點歌';
    if(btn.textContent!==label){
      btn.textContent=label;
      btn.disabled=busy || !!rank;
      btn.classList.toggle('queued',!!rank);
    }
  }
  $('skip').disabled=!!preparing || !state.queue.length;
  $('jumpQueue').textContent='待播 '+state.queue.length;
  $('queueCount').textContent=state.queue.length;
}
function enqueue(song){
  if(preparing?.id===song.id || state.queue.some(item=>item.id===song.id))return;
  state.queue.push(song);
  if((!state.current || video.ended) && !preparing && state.queue.length===1){
    chooseNext(false);
  }else{
    renderQueue();
    message(song.title+' 已加入待播，第 '+state.queue.length+' 首');
  }
}
function renderSongs(){
  const query=$('search').value.trim().toLowerCase();
  $('songs').replaceChildren();
  songButtons.clear();
  for(const song of state.songs){
    if(!(song.title+' '+song.artist).toLowerCase().includes(query))continue;
    const row=document.createElement('div');
    row.className='song';
    const info=document.createElement('div');
    const title=document.createElement('strong');
    const artist=document.createElement('small');
    title.textContent=song.title;
    artist.textContent=song.artist;
    info.append(title,artist);
    const add=button('',()=>enqueue(song));
    songButtons.set(song.id,add);
    row.append(info,add);
    $('songs').append(row);
  }
  if(query && !songButtons.size){
    $('songs').append('找不到符合的歌曲 ',button('清除搜尋',()=>{
      $('search').value='';
      renderSongs();
      $('search').focus();
    }));
  }
  updateRanks();
}
function renderQueue(){
  updateRanks();
  $('queue').replaceChildren();
  state.queue.forEach((song,index)=>{
    const row=document.createElement('div');
    row.className='song';
    const title=document.createElement('span');
    title.textContent=(index+1)+'　'+song.title;
    row.append(title,button('移除',()=>{
      state.queue.splice(index,1);
      renderQueue();
      message('已移除 '+song.title);
    }));
    $('queue').append(row);
  });
  if(!state.queue.length)$('queue').append('還沒有待播歌曲 ',button('去點歌',()=>$('search').focus()));
  const next=state.queue[0]?.video_url;
  if(next && preload.src!==next){
    preload.src=next;
    preload.load();
  }else if(!next && preload.hasAttribute('src')){
    preload.removeAttribute('src');
    preload.load();
  }
}
function mix(){if(!gains||!state.current)return;const layout=state.current.stem_layout,mode=$('mode').value,volume=Number($('volume').value)/100;let left=0,right=0,direct=0;if(layout==='instrumental_vocals'){left=mode==='vocal'?0:1;right=mode==='music'?0:mode==='guide'?.25:1;}else if(layout==='instrumental_original'){left=mode==='original'?0:1;right=mode==='music'?0:mode==='guide'?.25:1;}else direct=1;[left,right,direct].forEach((x,i)=>gains[i].gain.setTargetAtTime(x*volume,context.currentTime,.02));}
async function audio(){if(!context){context=new(window.AudioContext||window.webkitAudioContext)();source=context.createMediaElementSource(video);const splitter=context.createChannelSplitter(2);gains=[context.createGain(),context.createGain(),context.createGain()];source.connect(splitter);splitter.connect(gains[0],0);splitter.connect(gains[1],1);stageView.connect(context,source);source.connect(gains[2]);gains.forEach(g=>g.connect(context.destination));mix();}await context.resume();}
async function play(){try{await audio();await video.play();}catch(e){message('請點播放重試；若仍無法播放，請檢查影片格式、存取權限與 CORS。');}}
async function chooseNext(autoplay=true){
  if(preparing)return;
  if(!state.queue.length){
    if(autoplay)message('已唱完待播清單');
    return;
  }
  const song=state.queue.shift();
  preparing=song;
  renderQueue();
  await choose(song,autoplay);
}
async function choose(song,autoplay){const ticket=++state.generation;lyricAbort?.abort();lyricAbort=new AbortController();video.pause();
  preparing=null;
  state.current=song;
  stageView.setSong(!!song.audio_only || /[.](m4a|mp3|wav|aac|flac|ogg)($|[?#])/i.test(song.video_url));
  $('mode').querySelector('[value=vocal]').disabled=song.stem_layout!=='instrumental_vocals';
  document.body.classList.add('has-song');
  state.lyrics=[];$('lyrics').replaceChildren();$('line').textContent='';$('nextLine').textContent='';$('now').textContent=[song.title,song.artist].filter(Boolean).join(' · ');$('play').disabled=false;$('seek').disabled=false;const split=['instrumental_vocals','instrumental_original'].includes(song.stem_layout);$('mode').disabled=!split;$('mode').value=split?'music':'original';$('audioNote').textContent=split?'可切換演唱音軌':'單一音軌，使用原始聲音';$('offset').value=Number((offsets.get(song.id)??song.lyric_offset??0))||0;$('showLyrics').checked=song.lyrics_display!=='video'&&song.lyrics_reviewed!==0&&song.lyrics_source!=='draft';video.src=song.video_url;video.load();mix();renderQueue();message(autoplay ? '正在載入 '+song.title : '已選取 '+song.title+'，按播放開始唱');if(autoplay)play();try{if(song.localLyrics){
    state.lyrics=song.localLyrics;
    renderLyrics();
    paint();
  }}catch(e){if(e.name!=='AbortError'&&ticket===state.generation)message('影片可繼續播放，字幕未載入：'+e.message);}}
function timed(){return state.current?.lyrics_source!=='draft'&&state.current?.lyrics_reviewed!==0;}
function renderLyrics(){$('lyrics').replaceChildren();for(const line of state.lyrics){const b=button(String(line.text||''),()=>{if(timed()&&Number.isFinite(line.start))video.currentTime=Math.max(0,line.start*(Number(state.current.lyric_scale)||1)+Number($('offset').value));});b.disabled=!timed();$('lyrics').append(b);}}
let frame=0;
let shownLine=null;
let activeIndex=-1;
let activeRows=null;
function fitLyrics(){
  const overlay=$('overlay'), line=$('line');
  if(overlay.hidden || !$('stage').clientHeight)return;
  const available=$('stage').clientHeight*.91;
  line.style.fontSize='';
  $('nextLine').hidden=false;
  if(overlay.offsetHeight>available)$('nextLine').hidden=true;
  let size=Number($('fontSize').value);
  while(overlay.offsetHeight>available && size>12){
    size-=2;
    line.style.fontSize=size+'px';
  }
}
function paint(){
  const t=(video.currentTime-Number($('offset').value))/(Number(state.current?.lyric_scale)||1);
  const rows=state.lyrics;
  if(activeRows!==rows || t<rows[activeIndex]?.start){
    activeRows=rows;
    activeIndex=-1;
  }
  while(activeIndex+1<rows.length){
    const start=rows[activeIndex+1].start;
    if(Number.isFinite(start) && start>t)break;
    activeIndex++;
  }
  const current=rows[activeIndex];
  const visible=$('showLyrics').checked && timed() && Number.isFinite(current?.start)
    && (!Number.isFinite(current.end) || t<current.end);
  const line=visible ? current : null;
  $('overlay').hidden=!line;
  if(line!==shownLine){
    shownLine=line;
    $('line').replaceChildren();
    $('nextLine').textContent=line ? rows[activeIndex+1]?.text||'' : '';
    if(Array.isArray(line?.words) && line.words.length){
      for(const word of line.words){
        const span=document.createElement('span');
        span.className='word';
        span.textContent=word.text;
        $('line').append(span);
      }
    }else $('line').textContent=line?.text||'';
    fitLyrics();
  }
  if(Array.isArray(line?.words))line.words.forEach((word,index)=>{
    const span=$('line').children[index];
    const progress=word.end>word.start ? Math.max(0,Math.min(100,(t-word.start)/(word.end-word.start)*100)) : 0;
    const fill=progress+'%';
    if(span.style.getPropertyValue('--fill')!==fill)span.style.setProperty('--fill',fill);
  });
  $('seek').value=Number.isFinite(video.duration)&&video.duration>0 ? video.currentTime/video.duration*100 : 0;
  const time=clock(video.currentTime)+' / '+clock(video.duration);
  if($('time').textContent!==time)$('time').textContent=time;
  if(!frame && !video.paused && !video.ended){
    frame=requestAnimationFrame(()=>{frame=0;paint();});
  }
}
for(const event of ['play','pause','seeked','loadedmetadata','emptied','ended'])video.addEventListener(event,paint);
new ResizeObserver(fitLyrics).observe($('stage'));
$('showLyrics').addEventListener('change',paint);
$('offset').addEventListener('input',paint);
$('jumpQueue').onclick=()=>$('queueCount').scrollIntoView({block:'center'});
$('jumpSongs').onclick=()=>$('search').focus();
$('openSubtitles').onclick=()=>$('subtitleSheet').showModal();
$('closeSubtitles').onclick=()=>$('subtitleSheet').close();
$('subtitleSheet').onclick=event=>{
  const sheet=$('subtitleSheet');
  const rect=sheet.getBoundingClientRect();
  if(event.target===sheet && (event.clientY<rect.top || event.clientY>rect.bottom ||
      event.clientX<rect.left || event.clientX>rect.right))sheet.close();
};
function clock(n){if(!Number.isFinite(n))return '00:00';return Math.floor(n/60).toString().padStart(2,'0')+':'+Math.floor(n%60).toString().padStart(2,'0');}
$('search').oninput=renderSongs;
$('play').onclick=()=>video.paused?play():video.pause();$('skip').onclick=()=>chooseNext();
video.onplay=()=>{
  $('play').textContent='暫停';
  if(state.current)message('正在播放 '+state.current.title);
};video.onpause=()=>$('play').textContent='播放';video.onended=()=>chooseNext();video.onerror=()=>message('影片無法載入，請確認網址有效、CORS 設定及 MP4 格式；更新臨時連結後重新點歌。');
$('seek').oninput=()=>{if(Number.isFinite(video.duration))video.currentTime=Number($('seek').value)/100*video.duration;};$('mode').onchange=mix;$('volume').oninput=mix;
$('offset').onchange=()=>{const n=Number($('offset').value);$('offset').value=Number.isFinite(n)?Math.max(-60,Math.min(60,n)):0;if(state.current)offsets.set(state.current.id,$('offset').value);paint();};
$('fontSize').value=saved('fontSize','36');
function setFontSize(){
  document.documentElement.style.setProperty('--lyric-size',$('fontSize').value+'px');
  $('sizeValue').textContent=$('fontSize').value;
  save('fontSize',$('fontSize').value);
  fitLyrics();
}
$('fontSize').oninput=setFontSize;
setFontSize();
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if($('stage').requestFullscreen)await $('stage').requestFullscreen();else $('stage').classList.add('theater');}catch{$('stage').classList.add('theater');}};video.onclick=()=>$('stage').classList.remove('theater');document.addEventListener('keydown',e=>{if(e.key==='Escape')$('stage').classList.remove('theater');});
paint();

// Only display preferences are persisted; song lyrics are never modified.
const lyricColorDefaults={lyricColor:'#ffffff',highlightColor:'#ffe24b',backgroundColor:'#000000',backgroundOpacity:53};
function applyLyricColors(persist=false){
  const values={};
  for(const [id,fallback] of Object.entries(lyricColorDefaults)){
    const raw=$(id).value;
    values[id]=id==='backgroundOpacity'?Math.max(0,Math.min(100,Number(raw)||0)):(/^#[0-9a-f]{6}$/i.test(raw)?raw:fallback);
    $(id).value=values[id];
    if(persist)save('appearance:'+id,values[id]);
  }
  const style=document.documentElement.style,bg=values.backgroundColor;
  style.setProperty('--lyric-color',values.lyricColor);
  style.setProperty('--lyric-highlight',values.highlightColor);
  style.setProperty('--lyric-background',`rgba(${parseInt(bg.slice(1,3),16)},${parseInt(bg.slice(3,5),16)},${parseInt(bg.slice(5,7),16)},${values.backgroundOpacity/100})`);
  $('backgroundOpacityValue').textContent=values.backgroundOpacity+'%';
}
for(const [id,fallback] of Object.entries(lyricColorDefaults)){
  const value=saved('appearance:'+id,String(fallback));
  $(id).value=id==='backgroundOpacity'?(Number.isFinite(Number(value))?Number(value):fallback):(/^#[0-9a-f]{6}$/i.test(value)?value:fallback);
  $(id).addEventListener('input',()=>applyLyricColors(true));
}
$('resetLyricColors').onclick=()=>{for(const [id,value] of Object.entries(lyricColorDefaults))$(id).value=value;applyLyricColors(true);};
applyLyricColors();
