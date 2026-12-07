export function createReader(dialog) {
  const article=dialog.querySelector('article');
  const picker=dialog.querySelector('select');
  let opener, tabs, copy, edits, fragment, targetId;
  let index=2;

  function paragraph(block,quote) {
    const p=document.createElement(({TITLE:'h2',HEADING_1:'h3',HEADING_2:'h4'})[block.style]||'p');
    const video='https://vimeo.com/756749765?fl=pl&fe=cm';
    const embed=block.id==='3-b009' && block.text.includes(video);
    const text=(embed?block.text.replace(video,''):block.text).trimEnd();
    const start=quote?text.indexOf(quote):-1;
    if(start>=0) {
      const mark=document.createElement('mark');
      mark.textContent=quote;
      p.append(text.slice(0,start),mark,text.slice(start+quote.length));
    } else {
      p.textContent=text;
    }
    p.dataset.edit=block.id;
    if(embed){
      const frame=document.createElement('iframe');
      frame.src='https://player.vimeo.com/video/756749765?autoplay=0&dnt=1';
      frame.title='계획안 참고 영상 · Vimeo';
      frame.loading='lazy';
      frame.allowFullscreen=true;
      frame.style.cssText='display:block;width:100%;aspect-ratio:16/9;border:0;margin:1.5em 0';
      p.append(frame);
    }
    return p;
  }
  function table(block) {
    const table=document.createElement('table');
    table.setAttribute('aria-label',block.rows[0].join(' · '));
    block.rows.forEach((values,i)=>{
      const row=table.insertRow();
      for(const [column,value] of values.entries()) {
        const cell=document.createElement(i?'td':'th');
        cell.dataset.edit=block.id+'.'+i+'.'+column;
        cell.textContent=value;
        row.append(cell);
      }
    });
    return table;
  }
  function render() {
    const tab=tabs[index];
    const modified=Object.keys(edits).some(k=>k.startsWith((index+1)+'-b'));
    picker.value=String(index);
    dialog.querySelector('.bar b').textContent=modified?'편집본':'';
    article.replaceChildren();
    for(const block of tab.blocks) {
      if(!block.rows && !block.text.trim()) continue;
      const selected=block.id===targetId;
      const quote=selected?fragment?.text:null;
      const el=block.rows?table(block):paragraph(block,quote);
      el.id=block.id;
      if(selected) el.classList.add('selected');
      if(quote && !block.text.includes(quote)) {
        const note=document.createElement('small');
        note.dataset.edit=fragment.id;
        note.textContent='화면에서 따로 편집한 문장 · '+quote;
        el.prepend(note);
      }
      article.append(el);
    }
  }
  function read(button,excerpt,documentIndex=2,id) {
    opener=button;
    index=documentIndex;
    fragment=excerpt;
    targetId=id??excerpt?.sourceBlockId??button?.dataset.block;
    // The author can move a quote to another scene without editing the plan.
    if(excerpt && !id && index===2) {
      const text=excerpt.text.trim();
      const matches=tabs[index].blocks.filter(b=>text && b.text?.includes(text));
      if(matches.length===1) {
        targetId=matches[0].id;
        fragment={...excerpt,text};
      }
    }
    render();
    if(!dialog.open) dialog.showModal();
    const target=document.getElementById(targetId);
    dialog.scrollTop=target?target.offsetTop-dialog.querySelector('.bar').offsetHeight-25:0;
  }
  picker.onchange=()=>read(opener,null,Number(picker.value),'');
  dialog.addEventListener('close',()=>{
    article.querySelectorAll('iframe').forEach(frame=>frame.remove());
    opener?.focus({preventScroll:true});
  });
  read.update=(docs,text,changes)=>{
    tabs=docs;
    copy=text;
    edits=changes;
    picker.replaceChildren(...[2,1,0,3].map(i=>new Option(copy('doc'+i),i)));
    if(!dialog.open) return;
    const top=dialog.scrollTop;
    render();
    dialog.scrollTop=top;
  };
  return read;
}
