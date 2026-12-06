/* Animates the engineering workflow diagram. */
(() => {
  'use strict';
  const demo=document.querySelector('.framework-demo');
  const sequence=window.My3FeaturedSequence;
  if(!demo||!sequence)return;
  const {stages,duration,frameAt}=sequence;
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const pause=demo.querySelector('[data-demo-pause]');
  const replay=demo.querySelector('[data-demo-replay]');
  const title=demo.querySelector('[data-scene-title]');
  const description=demo.querySelector('[data-scene-description]');
  const number=demo.querySelector('[data-scene-number]');
  const nodes=[...demo.querySelectorAll('[data-node]')];
  const wires=[...demo.querySelectorAll('[data-wire]')];
  const symbols={waiting:'○',running:'◌',passed:'✓',failed:'✗',spawned:'+'};
  const diagramCaptions = {
    0: ['Define the specification.', 'Capture the behavior and constraints every agent works from.'],
    5: ['A failed test blocks the handoff.', 'The quality gate returns the failed assertion to the implementation workflow.'],
    6: ['Diagnose and repair the failure.', 'The debugger isolates the cause and the developer agent repairs the change.'],
    7: ['Rerun the quality gates.', 'Passing tests attach fresh evidence to the repaired change.']
  };
  let elapsed=0,previous=null,raf=null,visible=false,paused=false,lastStage=-1;
  function render() {
    const frame=frameAt(elapsed),stage=stages[frame.index];
    if(lastStage!==frame.index){
      const [heading, summary] = diagramCaptions[frame.index] ?? [stage.title, stage.description];
      title.textContent=heading;description.textContent=summary;
      number.textContent=`${String(frame.index+1).padStart(2,'0')} / ${stages.length}`;
      demo.dataset.scene=String(frame.index);lastStage=frame.index;
    }
    demo.dataset.phase=frame.phase;
    nodes.forEach(node=>{
      const state=frame.nodes[node.dataset.node];
      if(node.dataset.state!==state.state)node.dataset.state=state.state;
      // Keep diagram labels readable while the diagram is in motion.
      const detail=state.state==='running'?({spec:'Reading requirements…',plan:'Mapping requirements…',dispatch:'Assigning agents…',build:'Working on the change…',test:'Running checks…',build2:'Writing behavior tests…',debug:'Diagnosing failure…',review:'Checking evidence…',human:'Awaiting decision'})[node.dataset.node]:state.detail.replace('Retry test failed', 'Behavior test failed').replace('Implementing handler', 'Implementing change').replace('Repairing retry guard', 'Repairing change');
      node.querySelector('[data-node-status]').textContent=detail;
      node.querySelector('.node-indicator').textContent=symbols[state.state];
    });
    wires.forEach(wire=>{const state=frame.wires[wire.dataset.wire];wire.classList.toggle('is-live',state==='live');wire.classList.toggle('is-done',state==='done');wire.classList.toggle('is-error',state==='error');});
    demo.style.setProperty('--demo-progress',`${elapsed/duration*100}%`);
  }
  function playing(){return visible&&!paused&&!document.hidden&&!motion.matches&&elapsed<duration;}
  function sync(){
    const active=playing();demo.classList.toggle('is-idle',!active);demo.classList.toggle('is-paused',paused);
    pause.textContent=paused?'Resume':'Pause';pause.disabled=elapsed>=duration||motion.matches;
    if(active&&raf===null){previous=null;raf=requestAnimationFrame(tick);}
    else if(!active){if(raf!==null)cancelAnimationFrame(raf);raf=null;previous=null;}
  }
  function tick(now){raf=null;if(!playing()){sync();return;}if(previous!==null)elapsed=Math.min(duration,elapsed+now-previous);previous=now;render();if(elapsed<duration)raf=requestAnimationFrame(tick);else sync();}
  function preference(){elapsed=motion.matches?duration:0;lastStage=-1;paused=false;demo.querySelector('.demo-controls').hidden=motion.matches;render();sync();}
  pause.addEventListener('click',()=>{paused=!paused;sync();});
  replay.addEventListener('click',()=>{elapsed=0;previous=null;lastStage=-1;paused=false;render();sync();});
  document.addEventListener('visibilitychange',sync);motion.addEventListener('change',preference);
  new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync();},{threshold:.15}).observe(demo);
  demo.classList.add('is-enhanced');preference();
})();
