'use strict';
// Two overlapping delay ramps shift pitch while keeping the transport clock unchanged.
function pitchShift(ctx,input,output){
  let modulators=[],effects=[];
  return semitones=>{
    input.disconnect();
    for(const node of effects)node.disconnect();
    effects=[];
    for(const node of modulators){node.stop();node.disconnect();}
    modulators=[];
    if(!semitones){input.connect(output);return;}
    const delta=2**(semitones/12)-1;
    const period=.065/Math.abs(delta);
    for(const phase of [0,.5]){
      const delay=ctx.createDelay(.15),fade=ctx.createGain();
      effects.push(delay,fade);
      delay.delayTime.value=0;
      fade.gain.value=0;
      input.connect(delay).connect(fade).connect(output);
      for(const param of [delay.delayTime,fade.gain]){
        const buffer=ctx.createBuffer(1,Math.round(ctx.sampleRate*period),ctx.sampleRate);
        const samples=buffer.getChannelData(0);
        for(let i=0;i<samples.length;i++){
          const x=(i/samples.length+phase)%1;
          samples[i]=param===fade.gain ? Math.sin(Math.PI*x)**2 : .065*(delta>0?1-x:x);
        }
        const source=ctx.createBufferSource();
        source.buffer=buffer;
        source.loop=true;
        source.connect(param);
        source.start();
        modulators.push(source);
      }
    }
  };
}

