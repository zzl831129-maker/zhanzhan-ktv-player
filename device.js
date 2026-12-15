'use strict';
const mediaPattern=/\.(mp3|m4a|wav|aac|ogg|flac|mp4|webm|mov)$/i;
const stem=name=>name.replace(/\.[^.]+$/,'');
function parseLocalLyrics(raw){
  const lines=raw.split(/\r?\n/).filter(line=>line.trim());
  const timedLines=[];
  for(const line of lines){
    const marks=[...line.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
    const text=line.replace(/\[\d+:\d+(?:\.\d+)?\]/g,'').trim();
    for(const mark of marks)timedLines.push({start:Number(mark[1])*60+Number(mark[2]),text});
  }
  return timedLines.length ? timedLines.sort((a,b)=>a.start-b.start) : lines.map(text=>({text}));
}
async function readSongs(files){
  const byPath=new Map(files.map(file=>[file.webkitRelativePath?.replace(/^[^/]+\//,'')||file.name,file]));
  const catalog=byPath.get('songs.json');
  const songs=[];
  if(catalog){
    const manifest=JSON.parse(await catalog.text());
    if(manifest.version!==1||!Array.isArray(manifest.songs))throw Error('請選擇完整的本機匯出資料夾。');
    for(const entry of manifest.songs){
      const media=byPath.get(entry.video_url);
      if(!media || !mediaPattern.test(media.name))throw Error('資料夾缺少音檔或影片，請重新選取完整的本機播放包。');
      const lyrics=byPath.get(entry.lyrics_url);
      const localLyrics=lyrics?JSON.parse(await lyrics.text()):[];
      if(!Array.isArray(localLyrics))throw Error('歌詞格式錯誤。');
      songs.push({title:String(entry.title||media.name),artist:String(entry.artist||''),
        stem_layout:entry.stem_layout,lyric_scale:Number(entry.lyric_scale)||1,
        lyric_offset:Number(entry.lyric_offset)||0,lyrics_source:entry.lyrics_source,
        lyrics_reviewed:entry.lyrics_reviewed,lyrics_display:entry.lyrics_display,media,localLyrics});
    }
  }else{
    for(const [path,media] of byPath){
      if(!mediaPattern.test(path))continue;
      const lyrics=byPath.get(stem(path)+'.lrc')||byPath.get(stem(path)+'.LRC')||byPath.get(stem(path)+'.txt');
      const localLyrics=lyrics?parseLocalLyrics(await lyrics.text()):[];
      songs.push({title:stem(media.name),artist:'',media,localLyrics,stem_layout:'ktv_direct',
        lyrics_source:localLyrics.length&&!Number.isFinite(localLyrics[0].start)?'draft':'uploaded'});
    }
  }
  if(!songs.length)throw Error('請選取音樂、影片或包含歌曲的資料夾。');
  return songs;
}
let selection=0;
async function openFiles(input){
  const files=Array.from(input.files);
  if(!files.length)return;
  input.value='';
  const ticket=++selection;
  try{
    const tracks=await readSongs(files);
    if(ticket!==selection)return;
    state.generation++;
    video.pause();
    video.removeAttribute('src');
    video.load();
    for(const song of state.songs)URL.revokeObjectURL(song.video_url);
    state.current=null;
    state.lyrics=[];
    state.queue=[];
    state.songs=tracks.map(({media,...song},index)=>({
      ...song,id:[media.name,media.size,media.lastModified,index].join('-'),
      video_url:URL.createObjectURL(media),audio_only:!/\.(mp4|webm|mov)$/i.test(media.name)
    }));
    $('search').value='';
    $('lyrics').replaceChildren();
    $('audioNote').textContent='';
    $('now').textContent='選一首歌，開始唱';
    $('play').disabled=$('seek').disabled=$('mode').disabled=true;
    document.body.classList.remove('has-song');
    stageView.setSong(true);
    renderSongs();
    renderQueue();
    paint();
    message('已讀取 '+tracks.length+' 首歌曲，檔案留在本機。');
    if(tracks.length===1)enqueue(state.songs[0]);
  }catch(error){
    if(ticket===selection)message(error instanceof SyntaxError?'歌庫或歌詞資料格式錯誤。':error.message);
  }
}
for(const input of [$('files'),$('folder')])input.onchange=()=>openFiles(input);
