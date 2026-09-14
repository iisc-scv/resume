(() => {
  if (!('HTMLDialogElement' in window)) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'media-preview';
  dialog.setAttribute('aria-labelledby', 'preview-title');
  dialog.innerHTML = `
    <header class="preview-header">
      <div><p class="preview-kind"></p><h2 id="preview-title"></h2></div>
      <button type="button" class="preview-close" aria-label="Close preview" autofocus>×</button>
    </header>
    <div class="preview-toolbar">
      <a class="preview-download" download>Download PDF ↓</a>
      <button type="button" class="preview-fullscreen">Fullscreen</button>
      <a class="preview-source" target="_blank" rel="noopener">Open in new tab ↗</a>
    </div>
    <div class="preview-content"></div>
    <footer class="preview-footer"><p class="preview-help"></p><p class="preview-status" role="status"></p></footer>`;
  document.body.append(dialog);
  const find = selector => dialog.querySelector(selector);
  const content = find('.preview-content');
  const fullscreen = find('.preview-fullscreen');
  const download = find('.preview-download');
  let opener;
  let oldOverflow;
  function classify(url) {
    if (/\.pdf$/i.test(url.pathname)) return {type:'pdf'};
    let id;
    if (url.hostname === 'youtu.be') id = url.pathname.split('/')[1];
    else if (['youtube.com','www.youtube.com','m.youtube.com'].includes(url.hostname)) {
      id = url.pathname === '/watch' ? url.searchParams.get('v') :
        /^\/(shorts|embed)\//.test(url.pathname) ? url.pathname.split('/')[2] : null;
    }
    if (!id || !/^[\w-]{11}$/.test(id)) return null;
    const time = url.searchParams.get('t') || url.searchParams.get('start') || '';
    const units = time.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
    const start = /^\d+$/.test(time) ? Number(time) : units ? Number(units[1]||0)*3600+Number(units[2]||0)*60+Number(units[3]||0) : 0;
    return {type:'video',id,start};
  }
  function close() { dialog.close(); }
  find('.preview-close').addEventListener('click',close);
  let outsideDown = false;
  const outside = event => {
    const box = dialog.getBoundingClientRect();
    return event.clientX<box.left || event.clientX>box.right || event.clientY<box.top || event.clientY>box.bottom;
  };
  dialog.addEventListener('pointerdown',event=>{outsideDown=event.target===dialog&&outside(event);});
  dialog.addEventListener('click',event=>{if(outsideDown&&event.target===dialog&&outside(event)) close();outsideDown=false;});
  dialog.addEventListener('close',()=>{
    content.replaceChildren(); // Unload embedded media, stopping playback.
    if(document.fullscreenElement===dialog) document.exitFullscreen().catch(()=>{});
    document.documentElement.style.overflow=oldOverflow;
    opener?.focus({preventScroll:true});
  });
  fullscreen.hidden = !document.fullscreenEnabled;
  fullscreen.addEventListener('click',async()=>{
    try {
      if(document.fullscreenElement===dialog) await document.exitFullscreen();
      else await dialog.requestFullscreen();
    } catch {find('.preview-status').textContent='Fullscreen is unavailable in this browser. You can open the media in a new tab.';}
  });
  document.addEventListener('fullscreenchange',()=>{
    fullscreen.textContent=document.fullscreenElement===dialog?'Exit fullscreen':'Fullscreen';
  });
  document.addEventListener('click',event=>{
    if(event.defaultPrevented || event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link=event.target.closest('a[href]');
    if(!link || dialog.contains(link)) return;
    const url=new URL(link.href,location.href);
    if(!['http:','https:'].includes(url.protocol)) return;
    const media=classify(url);
    if(!media) return;
    event.preventDefault();
    opener=link;
    const pdf=media.type==='pdf';
    const heading=link.closest('article')?.querySelector('h3')?.textContent.trim();
    const file=decodeURIComponent(url.pathname.split('/').pop()).replace(/\.pdf$/i,'').replace(/[_-]/g,' ');
    find('#preview-title').textContent=heading || (pdf ? file : 'Project demonstration');
    find('.preview-kind').textContent=pdf?'DOCUMENT COLLECTION':'PROJECT SCREENING';
    find('.preview-source').href=url.href;
    find('.preview-source').textContent=pdf?'Open PDF in new tab ↗':'Watch on YouTube ↗';
    download.hidden=!pdf;
    download.href=url.href;
    download.download=decodeURIComponent(url.pathname.split('/').pop());
    find('.preview-help').textContent=pdf?'Scroll inside the document to read. If the preview is unavailable, download the PDF or open it in a new tab.':'Use the player controls to watch or enter fullscreen. If playback is unavailable here, watch on YouTube.';
    find('.preview-status').textContent='';
    dialog.dataset.media=media.type;
    content.replaceChildren();
    if(pdf && url.protocol==='http:' && location.protocol==='https:') {
      const note=document.createElement('p');
      note.className='preview-unavailable';
      note.textContent='This document is hosted on an external site. Use “Open PDF in new tab” to view it.';
      content.append(note);
    } else {
      const frame=document.createElement('iframe');
      frame.title=pdf?'PDF document preview':'YouTube video player';
      frame.referrerPolicy='strict-origin-when-cross-origin';
      if(pdf) { frame.src=url.href; }
      else {
        const embed=new URL(`https://www.youtube-nocookie.com/embed/${media.id}`);
        embed.searchParams.set('playsinline','1');
        embed.searchParams.set('fs','1');
        if(media.start) embed.searchParams.set('start',String(media.start));
        frame.src=embed.href;
        frame.allow='accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen';
        frame.allowFullscreen=true;
      }
      content.append(frame);
    }
    oldOverflow=document.documentElement.style.overflow;
    document.documentElement.style.overflow='hidden';
    dialog.showModal();
  });
})();
