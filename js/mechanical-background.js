(() => {
  const main = document.querySelector('main');
  if (!main) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const layer = document.createElement('div');
  layer.className = 'mechanical-background';
  layer.setAttribute('aria-hidden', 'true');
  main.prepend(layer);
  const button = document.createElement('button');
  button.className = 'motion-toggle';
  button.type = 'button';
  document.querySelector('.footer')?.append(button);
  let paused = false;
  let frame = 0;
  let previous = 0;
  let width = main.clientWidth;
  let height = main.clientHeight;
  let pieces = [];
  const random = (min, max) => min + Math.random() * (max - min);
  const circle = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
  function gear(teeth) {
    const points = [];
    for (let i = 0; i < teeth * 4; i++) {
      const a = i / (teeth * 4) * Math.PI * 2;
      const r = i % 4 === 0 || i % 4 === 3 ? 35 : 43;
      points.push(`${50 + Math.cos(a) * r},${50 + Math.sin(a) * r}`);
    }
    return `<polygon points="${points.join(' ')}"/>${circle(50,50,27)}${circle(50,50,9)}` +
      [0,60,120,180,240,300].map(a => `<path transform="rotate(${a} 50 50)" d="M50 23V41"/>`).join('');
  }
  const drawings = [gear(14), gear(10), gear(18),
    // Jointed robot arm, with a two-finger gripper.
    '<path d="M17 84H73M25 84V74H65V84M43 73L25 48M35 40L61 23M69 29L77 46M74 48L65 58L69 65M81 46L90 55L86 63"/>' + circle(30,44,9) + circle(65,24,7) + circle(77,46,4),
    // Microcontroller and pins.
    '<rect x="27" y="27" width="46" height="46" rx="4"/><rect x="37" y="37" width="26" height="26" rx="2"/>' + [35,45,55,65].map(n => `<path d="M${n} 16V27M${n} 73V84M16 ${n}H27M73 ${n}H84"/>`).join(''),
    // Small wheeled robot.
    '<rect x="24" y="22" width="52" height="34" rx="10"/><path d="M50 22V12M34 56V63H66V56M24 63H76V80H24ZM17 65V77M83 65V77M40 47H60"/>' + circle(50,10,3) + circle(39,36,4) + circle(61,36,4) + circle(33,83,6) + circle(67,83,6),
    // Workshop wrench.
    '<path d="M64 12L56 27L66 39L80 32L88 18C95 36 86 51 70 51L37 84C26 94 13 79 23 70L56 39C44 28 49 15 64 12Z"/>' + circle(30,77,4)
  ];
  function setVelocity(piece, angle) {
    const speed = random(11, 21);
    piece.vx = Math.cos(angle) * speed;
    piece.vy = Math.sin(angle) * speed;
  }
  function build() {
    width = main.clientWidth; height = main.clientHeight;
    layer.replaceChildren();
    // Populate the entire document, roughly 10 sketches per desktop screen.
    const density = width < 650 ? 6 : 10;
    const count = Math.min(300, Math.max(density, Math.ceil(height / 900) * density));
    pieces = [];
    for (let i=0; i<count; i++) {
      const radius = width < 650 ? random(23,32) : random(34,52);
      const el = document.createElement('div');
      el.className = 'mechanical-piece';
      el.style.width = el.style.height = `${radius * 2}px`;
      const kind = i % drawings.length;
      el.innerHTML = `<svg viewBox="0 0 100 100" focusable="false" xmlns="http://www.w3.org/2000/svg">${drawings[kind]}</svg>`;
      layer.append(el);
      const piece = {el, radius, x:0, y:0, angle:random(0,360), spin:random(3,9)*(i%2?-1:1)};
      // Avoid starting with an overlapping cluster.
      for(let attempt=0; attempt<80; attempt++) {
        piece.x=random(radius,width-radius);
        // Spread initial positions over the page, not just the first screen.
        const bandTop = height * i / count;
        const bandBottom = height * (i + 1) / count;
        piece.y=Math.max(radius,Math.min(height-radius,random(bandTop,bandBottom)));
        if(!pieces.some(other => Math.hypot(piece.x-other.x,piece.y-other.y)<radius+other.radius+12)) break;
      }
      setVelocity(piece, random(0, Math.PI*2));
      pieces.push(piece);
    }
    paint();
  }
  function paint() {
    const top = main.getBoundingClientRect().top;
    for(const p of pieces) {
      const visible = p.y + p.radius + top > -150 && p.y - p.radius + top < innerHeight + 150;
      p.el.style.visibility = visible ? 'visible' : 'hidden';
      if (visible) p.el.style.transform = `translate3d(${p.x-p.radius}px,${p.y-p.radius}px,0) rotate(${p.angle}deg)`;
    }
  }
  function advance(dt) {
    for(const p of pieces) {
      p.x += p.vx*dt; p.y += p.vy*dt; p.angle += p.spin*dt;
      if(p.x<p.radius || p.x>width-p.radius) {
        p.x=Math.max(p.radius,Math.min(width-p.radius,p.x));
        const inward=p.x===p.radius?0:Math.PI;
        setVelocity(p,inward+random(-.9,.9));
      }
      if(p.y<p.radius || p.y>height-p.radius) {
        p.y=Math.max(p.radius,Math.min(height-p.radius,p.y));
        const inward=p.y===p.radius?Math.PI/2:-Math.PI/2;
        setVelocity(p,inward+random(-.9,.9));
      }
    }
    // Check nearby rows only, keeping a long page inexpensive to animate.
    const ordered = [...pieces].sort((a,b)=>a.y-b.y);
    const maxRadius = Math.max(...pieces.map(p=>p.radius));
    for(let i=0;i<ordered.length;i++) for(let j=i+1;j<ordered.length;j++) {
      const a=ordered[i], b=ordered[j];
      if (b.y-a.y > a.radius+maxRadius) break;
      const dx=b.x-a.x, dy=b.y-a.y;
      const distance=Math.hypot(dx,dy), minimum=a.radius+b.radius;
      if(distance>=minimum) continue;
      const angle=distance>0?Math.atan2(dy,dx):random(0,Math.PI*2);
      const overlap=(minimum-distance)/2+1;
      a.x-=Math.cos(angle)*overlap; a.y-=Math.sin(angle)*overlap;
      b.x+=Math.cos(angle)*overlap; b.y+=Math.sin(angle)*overlap;
      // New headings point away from contact, with a randomized deflection.
      setVelocity(a,angle+Math.PI+random(-.65,.65));
      setVelocity(b,angle+random(-.65,.65));
      a.spin*=-1; b.spin*=-1;
    }
    for(const p of pieces) {
      p.x=Math.max(p.radius,Math.min(width-p.radius,p.x));
      p.y=Math.max(p.radius,Math.min(height-p.radius,p.y));
    }
  }
  function tick(time) {
    const dt=previous?Math.min((time-previous)/1000,.05):0;
    previous=time;
    advance(dt); paint();
    frame=requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame); previous=0;
    const stopped=paused||motion.matches;
    button.textContent=stopped?'Background motion: off':'Pause background motion';
    button.setAttribute('aria-pressed', String(stopped));
    button.disabled=motion.matches;
    layer.hidden=motion.matches;
    if(!stopped&&!document.hidden) frame=requestAnimationFrame(tick);
  }
  button.addEventListener('click',()=>{paused=!paused;sync();});
  motion.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
  let resizing;
  const resize = () => {
    clearTimeout(resizing);
    resizing=setTimeout(()=>{
      if(width!==main.clientWidth || height!==main.clientHeight) {build();sync();}
    },150);
  };
  window.addEventListener('resize',resize);
  // Expanded archives and loaded gallery images also change the page bounds.
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(main);
  window.addEventListener('scroll',()=>{if(paused) paint();},{passive:true});
  build(); sync();
})();
