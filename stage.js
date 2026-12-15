'use strict';
// The audio element stays in the media pipeline even when only the canvas is visible.
window.createKtvStage = function(video, select) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  video.after(canvas);
  const g=canvas.getContext('2d');
  const themes={stars:'星空銀河',aurora:'深海極光',beat:'音樂律動',petals:'浪漫花瓣',live:'演唱會',black:'經典 KTV'};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let preferred='stars', analyser, spectrum, frame=0, last=0;
  try {preferred=localStorage.getItem('ktv-stage') || preferred;} catch {}
  if(!Object.hasOwn(themes,preferred))preferred='stars';
  const dots=Array.from({length:220},()=>({
    x:Math.random(), y:Math.random(), size:Math.random(), phase:Math.random()*Math.PI*2
  }));
  function glow(x,y,r,color){
    const gradient=g.createRadialGradient(x,y,0,x,y,r);
    gradient.addColorStop(0,color);
    gradient.addColorStop(1,'transparent');
    g.fillStyle=gradient;
    g.fillRect(x-r,y-r,r*2,r*2);
  }
  function draw(){
    const w=canvas.width,h=canvas.height, theme=select.value;
    const t=reduced.matches ? 0 : video.currentTime;
    g.fillStyle=theme==='black'?'#000':'#070d24';
    g.fillRect(0,0,w,h);
    if(theme==='black')return;
    if(theme==='stars'){
      glow(w*.32,h*.35,w*.53,'#412970');
      glow(w*.8,h*.28,w*.45,'#154b72');
      for(const d of dots){
        const x=(d.x+t*.003)%1*w, y=d.y*h;
        const radius=.5+1.6*d.size;
        g.globalAlpha=.68+.3*Math.sin(t+d.phase);
        if(d.size>.92)glow(x,y,10,'#adcaff');
        g.fillStyle='#ecf5ff';
        g.beginPath();g.arc(x,y,radius,0,Math.PI*2);g.fill();
      }
      g.globalAlpha=1;
    }else if(theme==='aurora'){
      glow(w*.6,h*.4,w*.7,'#074356');
      for(let i=0;i<32;i++){
        g.beginPath();
        for(let x=0;x<=w+6;x+=6){
          const y=h*(.27+i*.009+.12*Math.sin(x/w*6+t*.43+i*.06)+.07*Math.cos(x/w*10-t*.7));
          g.lineTo(x,y);
        }
        g.lineWidth=h*.055;
        g.strokeStyle=i<16?'#4df6c715':'#70adff14';
        g.stroke();
      }
    }else if(theme==='beat'){
      glow(w*.5,h*.35,w*.5,'#23345f');
      if(analyser)analyser.getByteFrequencyData(spectrum);
      const color=g.createLinearGradient(0,h*.12,0,h*.65);
      color.addColorStop(0,'#fc8bc2');color.addColorStop(1,'#57e5da');
      g.fillStyle=color;
      for(let i=0;i<64;i++){
        const power=analyser&&!reduced.matches ? spectrum[Math.floor(Math.pow(i/63,2)*110)]/255 : 0;
        const height=h*(.012+power*.43);
        g.fillRect(w*(.1+i*.0125),h*.42-height/2,w*.008,height);
      }
    }else if(theme==='petals'){
      glow(.35*w,.3*h,.74*w,'#813e68');
      glow(.84*w,.2*h,.5*w,'#47386f');
      for(const d of dots.slice(0,42)){
        const x=(d.x+.05*Math.sin(t*.65+d.phase))*w;
        const y=((d.y+t*(.035+d.size*.035))%1)*h;
        g.save();g.translate(x,y);g.rotate(t*.7+d.phase);
        g.scale(.4+d.size,.5+.4*Math.cos(t+d.phase));
        g.fillStyle='#ffbdd5bc';
        g.beginPath();g.moveTo(0,0);g.bezierCurveTo(-18,-4,-10,-21,0,-16);
        g.bezierCurveTo(10,-20,12,-5,0,0);g.fill();g.restore();
      }
    }else if(theme==='live'){
      glow(w*.5,h*.5,w*.48,'#361b59');
      for(let i=0;i<6;i++){
        const x=w*(i+.5)/6, end=x+w*.23*Math.sin(t*.68+i*1.3);
        const beam=g.createLinearGradient(0,0,0,h*.85);
        beam.addColorStop(0,i%2?'#9d75ffb0':'#4ddeddb0');
        beam.addColorStop(1,'transparent');
        g.fillStyle=beam;g.beginPath();g.moveTo(x,0);
        g.lineTo(end-w*.12,h);g.lineTo(end+w*.12,h);g.fill();
        glow(x,0,w*.05,'#fff');
      }
    }
  }
  function tick(now){
    frame=0;
    if(document.hidden || canvas.hidden || video.paused || video.ended || reduced.matches || select.value==='black')return;
    if(now-last>=40){draw();last=now;}
    frame=requestAnimationFrame(tick);
  }
  function refresh(){
    cancelAnimationFrame(frame);
    canvas.hidden=select.value==='mv';
    video.style.opacity=canvas.hidden?'1':'0';
    if(!canvas.hidden)draw();
    frame=requestAnimationFrame(tick);
  }
  function setSong(audioOnly){
    select.replaceChildren();
    if(!audioOnly)select.add(new Option('原始 MV','mv'));
    for(const [value,label] of Object.entries(themes))select.add(new Option(label,value));
    select.value=audioOnly?preferred:'mv';
    refresh();
  }
  select.onchange=()=>{
    if(select.value!=='mv'){
      preferred=select.value;
      try{localStorage.setItem('ktv-stage',preferred);}catch{}
    }
    refresh();
  };
  new ResizeObserver(()=>{
    canvas.width=Math.min(1440,Math.max(640,video.parentElement.clientWidth*1.5));
    canvas.height=Math.round(canvas.width*video.parentElement.clientHeight/Math.max(1,video.parentElement.clientWidth)) || 360;
    refresh();
  }).observe(video.parentElement);
  for(const event of ['play','pause','seeked','loadedmetadata'])video.addEventListener(event,refresh);
  document.addEventListener('visibilitychange',refresh);
  reduced.addEventListener('change',refresh);
  setSong(true);
  return {setSong,connect(context,source){
    analyser=context.createAnalyser();
    analyser.fftSize=512;
    spectrum=new Uint8Array(analyser.frequencyBinCount);
    source.connect(analyser);
  }};
};
