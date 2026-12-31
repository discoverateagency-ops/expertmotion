// Neither player captures input from the device or sends data off the page.
function timecode(cs) {
  return [Math.floor(cs / 6000),Math.floor(cs / 100) % 60,Math.floor(cs % 100 * .3)]
    .map(n => String(n).padStart(2,'0')).join(':');
}

function setPlayback(button,playing,what) {
  button.classList.toggle('running',playing);
  button.setAttribute('aria-label',(playing ? 'Jeda ' : 'Putar ') + what);
}

function watch(node,change) {
  // Delay expensive work for a page reached through a deep link.
  let onScreen = !('IntersectionObserver' in window);
  const update = () => change(onScreen && !document.hidden);
  document.addEventListener('visibilitychange',update);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      update();
    }).observe(node);
  }
  update();
}

function titleSequence(hero,reduce) {
  const stage=hero.querySelector('.stage');
  const poster=stage.querySelector('.still');
  const canvas=stage.querySelector('canvas');
  const bar=hero.querySelector('.transport');
  const seek=bar.querySelector('input');
  const button=bar.querySelector('button');
  const counter=bar.querySelector('.counter');
  // Remember play/pause only in this tab. Playback also works without storage.
  const key='expertmotion:hero';
  let choice;
  try { choice=sessionStorage.getItem(key); } catch {}
  function remember(value) {
    choice=value;
    try { sessionStorage.setItem(key,value); } catch {}
  }
  const url=new URL(location.href);
  const command=url.searchParams.get('motion');
  if (command==='play' || command==='pause') {
    remember(command);
    url.searchParams.delete('motion');
    try { history.replaceState(history.state,'',url); } catch {}
  }
  let playing=choice==='play' || (choice!=='pause' && !navigator.connection?.saveData);
  let active=false,view=null,loading=false,failed=false;
  let current=0,last=0,request=0,x=0,y=0,tx=0,ty=0,progress=0;
  const lowPower=matchMedia('(max-width:700px)').matches;
  const period=1000/(lowPower?24:30);
  function paint() {
    view.draw(current/1200,x,y,progress);
    const cs=Math.floor(current);
    seek.value=cs;
    seek.setAttribute('aria-valuetext',(cs / 100).toLocaleString('id-ID')+' detik');
    bar.style.setProperty('--played',cs/12+'%');
    counter.textContent=timecode(cs);
  }
  function resize() {
    if (!view) return;
    view.resize(Math.min(lowPower?840:1430,Math.round(canvas.clientWidth*Math.min(1.55,devicePixelRatio))));
    paint();
  }
  function step(now) {
    request=requestAnimationFrame(step);
    if (!last) last=now-period;
    const delta=now-last;
    if (delta<period-.5) return;
    last=now;
    current=(current+Math.min(delta,320)*.1)%1200;
    const a=1-Math.exp(-delta/165);
    x+=(tx-x)*a;
    y+=(ty-y)*a;
    if (!reduce.matches) {
      const bounds=hero.getBoundingClientRect();
      progress+=(Math.min(1,Math.max(0,-bounds.top/bounds.height))-progress)*a;
    }
    paint();
  }
  function refresh() {
    cancelAnimationFrame(request);
    last=0;
    setPlayback(button,playing,'animasi');
    button.title=button.getAttribute('aria-label');
    if (playing && active && view) request=requestAnimationFrame(step);
  }
  function stop() {
    failed=true;
    view=null;
    refresh();
    stage.classList.remove('ready');
    button.hidden=seek.hidden=true;
    bar.dataset.state='static';
  }
  async function mount() {
    if (view || loading || failed || !active || !playing) return;
    loading=true;
    try {
      await poster.decode().catch(()=>{});
      if (!active || !playing) return;
      const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
      if (!gl) return stop();
      const {createStage}=hero.dataset.scene
        ? await import('./sections.js?v=1')
        : await import('./stage.js?v=2');
      view=await createStage(canvas,gl,hero.dataset.scene);
      if (gl.isContextLost()) return stop();
      resize();
      stage.classList.add('ready');
      bar.dataset.state='ready';
      button.hidden=seek.hidden=false;
      refresh();
    } catch { stop(); } finally { loading=false; }
  }
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();stop()});
  canvas.addEventListener('webglcontextrestored',()=>{failed=false;button.hidden=false;mount()});
  hero.addEventListener('pointermove',e=>{
    if (!playing || reduce.matches || e.pointerType!=='mouse') return;
    const b=hero.getBoundingClientRect();
    tx=(e.clientX-b.left)/b.width*2-1;
    ty=(e.clientY-b.top)/b.height*2-1;
  },{passive:true});
  hero.addEventListener('pointerleave',()=>{tx=ty=0});
  // Keep a paused visitor's play button available, but only show pause
  // when an autoplay frame can actually be displayed.
  button.hidden=playing;
  if (playing) bar.dataset.state='loading';
  button.addEventListener('click',()=>{
    playing=!playing;
    remember(playing?'play':'pause');
    refresh();
    if (playing) mount();
  });
  seek.addEventListener('input',()=>{
    playing=false;
    refresh();
    current=Number(seek.value);
    paint();
  });
  addEventListener('resize',resize);
  // Reduced motion keeps the loop, without pointer or scroll parallax.
  reduce.addEventListener('change',()=>{x=y=tx=ty=progress=0});
  refresh();
  // The hero also contains the headline and CTA. Observe only the visual stage
  // so short mobile viewports do not allocate or render WebGL below the fold.
  watch(stage,visible=>{active=visible;refresh();if (active) mount()});
}

// Timings are illustrative and in centiseconds. A clip starts with its
// first visible frame and pauses on its last so it can be inspected.
function exercise(root) {
  const desk=root.querySelector('.desk');
  const caption=desk.querySelector('.example-type');
  const cut=root.querySelector('.toggle-row button');
  const play=desk.querySelector('.play');
  const seek=desk.querySelector('input');
  const counter=desk.querySelector('.counter');
  const skins=desk.querySelectorAll('[data-style]');
  const wave=desk.querySelector('.audio-wave');
  for(let i=0;i<57;i++){
    const bar=document.createElement('i');
    bar.style.height=15+84*Math.abs(Math.sin(i*.24)*Math.cos(i*1.1))+'%';
    wave.append(bar);
  }
  let trim=false,playing=false,position=0,frame=0,prev='',last=0;
  function render() {
    const t=position+(trim?320:0);
    const part=t<106?0:t<214?1:t<320?2:t<458?3:4;
    const index=desk.dataset.theme+'-'+part;
    if(prev!==index){
      const sale=desk.dataset.theme==='sale';
      const line=[
        ['Hari','ini','paketnya'],['tiga','puluh…'],['ulang','ya.'],
        ['Hari','ini','paketnya'],sale?['Rp25.000']:['dua','puluh','lima','ribu.']
      ][part];
      const nodes=line.map((word,i)=>{
        const item=document.createElement(part===4 && sale?'b':'span');
        item.textContent=word;
        return i ? [' ',item] : [item];
      }).flat();
      caption.replaceChildren(...nodes);
      desk.classList.remove('change');
      void desk.offsetWidth;
      desk.classList.add('change');
      prev=index;
    }
    const start=[0,106,214,320,458][part];
    const finish=[106,214,320,458,660][part];
    const active=Math.min(caption.children.length-1,Math.floor((t-start)/(finish-start)*caption.children.length));
    [...caption.children].forEach((word,i)=>word.classList.toggle('spoken',i===active));
    seek.value=Math.floor(position);
    seek.setAttribute('aria-valuetext',(Number(seek.value)/100).toLocaleString('id-ID')+' detik');
    counter.textContent=timecode(position);
  }
  function tick(now) {
    if(last) position=Math.min(Number(seek.max),position+(now-last)/10);
    last=now;
    render();
    if (position>=Number(seek.max)) run(false);
    else frame=requestAnimationFrame(tick);
  }
  function run(on) {
    cancelAnimationFrame(frame);
    playing=on;
    setPlayback(play,on,'contoh');
    if (on) {
      if (position>=Number(seek.max)) position=0;
      last=0;
      frame=requestAnimationFrame(tick);
    }
  }
  play.addEventListener('click',()=>run(!playing));
  // Home at frame zero and End at the last frame can leave the native
  // value unchanged. Explicitly stop playback even if no input event fires.
  seek.addEventListener('keydown',event=>{
    if (event.key!=='Home' && event.key!=='End') return;
    event.preventDefault();
    run(false);
    position=event.key==='Home'?0:Number(seek.max);
    render();
  });
  seek.addEventListener('input',()=>{run(false);position=Number(seek.value);render()});
  cut.addEventListener('click',()=>{
    trim=!trim;
    root.classList.toggle('trimmed',trim);
    cut.setAttribute('aria-pressed',String(trim));
    cut.querySelector('span').textContent=trim?'Kembalikan take pertama':'Potong pengulangan';
    seek.max=trim?340:660;
    position=0;
    render();
    run(true);
  });
  for (const button of skins) button.addEventListener('click',()=>{
    for (const item of skins) item.setAttribute('aria-pressed',String(item===button));
    desk.dataset.theme=button.dataset.style;
    position=trim?0:320;
    render();
    run(true);
  });
  root.querySelector('.toggle-row').hidden=false;
  desk.querySelector('.tracks').hidden=false;
  // Start with the complete price treatment, ready to inspect or replay.
  position=660;
  seek.value=660;
  seek.setAttribute('aria-valuetext','6,6 detik');
  counter.textContent=timecode(position);
  watch(root,visible=>{if(!visible)run(false)});
}

// This is a local typography illustration. Never send, store or parse its text as markup.
function gallery(root,reduce) {
  const form=root.querySelector('form');
  const field=form.querySelector('input');
  const limit=form.querySelector('#caption-limit');
  const play=form.querySelector('button');
  const presets=root.querySelector('.theme-pick');
  const selector=[...presets.querySelectorAll('button')];
  const strip=root.querySelector('.samples');
  const cards=[...strip.querySelectorAll('figure')];
  let timer=0,total=0,shown=false;
  function stop() {
    clearTimeout(timer);
    timer=0;
    strip.classList.remove('showtime');
    play.classList.remove('running');
    play.firstElementChild.textContent='Putar';
  }
  function start() {
    stop();
    if (reduce.matches) return;
    shown=true;
    void strip.offsetWidth;
    strip.classList.add('showtime');
    play.classList.add('running');
    play.firstElementChild.textContent='Hentikan';
    timer=setTimeout(stop,total);
  }
  function render() {
    stop();
    const value=field.value.trim() || field.placeholder;
    const words=value.split(/\s+/u);
    limit.textContent=field.value.length+'/40';
    const beat=Math.min(460,3000/words.length);
    const end=beat*(words.length-1);
    total=Math.round(end+1250);
    strip.style.setProperty('--beat',beat+'ms');
    strip.style.setProperty('--end',end+210+'ms');
    strip.style.setProperty('--total',total+'ms');
    for (const card of cards) {
      const line=card.querySelector('.words');
      line.classList.toggle('long',value.length>23 || words.some(word=>word.length>10));
      line.classList.toggle('tight',value.length>33 || words.some(word=>word.length>16));
      line.replaceChildren();
      words.forEach((word,i)=>{
        const node=document.createElement(i===words.length-1?'em':'span');
        node.textContent=word;
        node.style.setProperty('--at',i*beat+'ms');
        if (i) line.append(' ');
        line.append(node);
      });
    }
  }
  function select(index) {
    selector.forEach((button,i)=>{
      button.setAttribute('aria-pressed',String(i===index));
      cards[i].classList.toggle('selected',i===index);
    });
  }
  selector.forEach((button,i)=>button.addEventListener('click',()=>{select(i);start()}));
  field.addEventListener('input',render);
  form.addEventListener('submit',event=>{
    event.preventDefault();
    if (timer) stop(); else start();
  });
  function preferences() {
    stop();
    play.hidden=reduce.matches;
  }
  reduce.addEventListener('change',preferences);
  preferences();
  render();
  select(0);
  strip.classList.add('gallery-ready');
  form.hidden=presets.hidden=false;
  watch(strip,visible=>{
    if (!visible) stop();
    else if (!shown && !reduce.matches && strip.getBoundingClientRect().top<innerHeight) start();
  });
}

export function init(hero,reduce) {
  const designs=document.getElementById('galeri');
  if (designs) gallery(designs,reduce);
  const sample=document.querySelector('.studio');
  if(sample) exercise(sample);
  titleSequence(hero,reduce);
}
