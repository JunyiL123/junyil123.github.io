import {books,films} from './reading.mjs';
import {posts} from './blog.mjs';
const dialog=document.getElementById('contentDialog');
const frame=document.getElementById('objectFrame');
const title=document.getElementById('objectTitle');
const body=document.getElementById('objectBody');
const back=document.getElementById('objectBack');
const closeButton=document.getElementById('closePanel');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let source=null, stack=[], state=null, zoom=null, closing=false;
function element(tag,cls,text){
 const el=document.createElement(tag);
 if(cls)el.className=cls;
 if(text!=null)el.textContent=text;
 return el;
}
function button(text,action,cls='object-button'){
 const b=element('button',cls,text);b.type='button';b.addEventListener('click',action);return b;
}
function motion(){
 if(reduced.matches)return;
 body.animate([{opacity:.3,transform:'perspective(1000px) rotateY(-14deg)'},{opacity:1,transform:'none'}],{duration:260,easing:'ease-out'});
}
function go(next){stack.push(state);state=next;render(true);}
function previous(){if(stack.length){state=stack.pop();render(true);}}
function cover(book,index,action,large=false){
 const b=button('',action,'book-cover '+book.cover+(large?' large-cover':''));
 const spine=element('span','book-spine');
 const art=element('span','book-cover-art');art.setAttribute('aria-hidden','true');
 const t=element('strong','cover-title',book.title);
 const author=element('span','cover-author',book.author);
 b.append(spine,art,t,author);
 b.setAttribute('aria-label',(large?'Open ':'Select ')+book.title);
 return b;
}
function filmPoster(film,action){
 const b=button('',action,'film-print');
 const img=element('img','poster-art');
 img.src='art/film-'+film.image+'-'+(document.documentElement.dataset.phase==='night'?'night':'day')+'.png';
 img.alt=film.title;
 b.append(img,element('strong','poster-caption',film.title));
 b.setAttribute('aria-label','Read '+film.title);
 return b;
}
function spoiler(item,type,index){
 title.textContent=item.title;
 const card=element('div','spoiler-card');
 card.append(element('div','spoiler-icon','!'),element('h3','','Spoiler warning'),element('p','','This recommendation may reveal important plot details.'));
 const actions=element('div','spoiler-actions');
 actions.append(button('Read review',()=>go({type:'review',kind:type,index,page:0}),'object-button primary'),button('Go back',previous));
 card.append(actions);body.append(card);
}
function review(item){
 title.textContent=item.title;
 const page=element('div','book-page');
 const h=element('div','page-heading');
 h.append(element('span','page-kicker',state.kind==='book'?'BOOK NOTES':'FILM NOTES'),element('span','page-number',String(state.page+1)+' / '+item.pages.length));
 const text=element('div','review-text');
 // Content is a static owner-supplied string; only emphasis markup is used.
 const paragraph=element('p');
 paragraph.innerHTML=item.pages[state.page];
 text.append(paragraph);
 const footer=element('div','page-controls');
 const prev=button('Previous page',()=>{state={...state,page:state.page-1};render(true);});
 const next=button('Next page',()=>{state={...state,page:state.page+1};render(true);},'object-button primary');
 prev.disabled=state.page===0;next.disabled=state.page===item.pages.length-1;
 footer.append(prev,next);
 page.append(h,text,footer);body.append(page);
}
function render(animate=false){
 back.hidden=!stack.length;body.replaceChildren();frame.dataset.kind=state.type;
 switch(state.type){
 case 'books': {
  title.textContent='Bookshelf';
  const shelf=element('div','close-shelf');
  // Unlabeled, hand-arranged spines. Only the two selected volumes can be pulled out.
  const arrangements=[
   [['#8b684b',1.1,.82],['#69877e',.8,.97],['#9d6d59',1,.73],['#b19e70',.78,.88],['#27535a',1.25,.95,0],['#687e54',.85,.66],['#8c7295',.9,.85],['#9c7952',1.05,.98],['#55716a',.8,.74],['#bcb083',.9,.84]],
   [['#657e68',.9,.91],['#b68d61',1.1,.81],['#6a6b85',.86,.97],['#a27164',.85,.75],['#87957c',.76,.89],['#8a7040',1.25,.94,1],['#7e8d89',.85,.79],['#866f57',1.05,.86],['#9b7966',.8,.97],['#6d8072',.88,.68]]
  ];
  arrangements.forEach(row=>{
   const level=element('div','shelf-level');
   row.forEach(([color,width,height,index])=>{
    const spine=index===undefined?element('span','shelf-spine'):button('',()=>go({type:'book',index}),'shelf-spine available-book');
    spine.setAttribute('style','--spine-color:'+color+';--spine-width:'+width+';--spine-height:'+(height*100)+'%');
    if(index===undefined)spine.setAttribute('aria-hidden','true');
    else{spine.dataset.book=String(index);spine.setAttribute('aria-label','Take book '+(index+1)+' from shelf');}
    level.append(spine);
   });
   shelf.append(level);
  });
  body.append(shelf);break;
 }
 case 'book': {
  const item=books[state.index];title.textContent=item.title;
  body.append(cover(item,state.index,()=>go({type:'spoiler',kind:'book',index:state.index}),true));break;
 }
 case 'film':{
  const item=films[state.index];title.textContent=item.title;
  const print=filmPoster(item,()=>go({type:'spoiler',kind:'film',index:state.index}));
  if(item.intro){const col=element('div','film-with-intro');col.append(print,element('p','film-intro',item.intro));body.append(col);}else body.append(print);break;
 }
 case 'spoiler':spoiler((state.kind==='book'?books:films)[state.index],state.kind,state.index);break;
 case 'review':review((state.kind==='book'?books:films)[state.index]);break;
 case 'writing':{
  title.textContent='Blog';
  const notebook=button('Blog',()=>go({type:'blog-index'}),'notebook-cover');
  notebook.append(element('span','notebook-decoration','FIELD NOTES'));
  body.append(notebook);break;
 }
 case 'blog-index':{
  title.textContent='Blog';
  const page=element('div','book-page blog-page');
  page.append(element('h3','','Posts & essays'));
  const list=element('div','blog-list');
  posts.forEach((post,index)=>{
   const card=button('',()=>go({type:'blog-article',index}),'blog-entry');
   const date=element('time','blog-date',post.date);date.dateTime=post.isoDate;
   card.append(date,element('strong','blog-entry-title',post.title),element('span','blog-entry-source','Originally on Philosophy Vessel'));
   list.append(card);
  });
  page.append(list);body.append(page);break;
 }
 case 'blog-article':{
  const post=posts[state.index];title.textContent='Blog';
  const page=element('article','book-page blog-article');
  page.setAttribute('aria-label',post.title);page.tabIndex=0;
  const date=element('time','blog-date',post.date);date.dateTime=post.isoDate;
  const origin=element('p','blog-origin');origin.append(element('span','','This is a blog which I posted on '));
  const a=element('a','','Philosophy Vessel');a.href=post.original;a.target='_blank';a.rel='noopener noreferrer';origin.append(a,element('span','','.'));
  page.append(date,element('h3','blog-title',post.title),element('p','blog-byline','By '+post.author),origin);
  const text=element('div','blog-full-text');
  post.paragraphs.forEach(markup=>{const p=element('p');p.innerHTML=markup;text.append(p);});
  text.append(element('h4','','References'));
  post.references.forEach(markup=>{const p=element('p','blog-reference');p.innerHTML=markup;text.append(p);});
  page.append(text);body.append(page);break;
 }
 case 'harden':{
  title.textContent='James Harden';
  const figure=element('figure','goat-figure');
  const picture=element('img','goat-photo');
  picture.src='art/goat-'+(document.documentElement.dataset.phase==='night'?'night':'day')+'.png';
  picture.alt='A dignified pixel-art goat with curved horns';
  const caption=element('figcaption','goat-caption','Revolutionized the step-back three, perfected the euro-step, cemented himself as the greatest combo guard in NBA history.');
  figure.append(picture,caption);body.append(figure);break;
 }
 case 'about':{
  title.textContent='About';
  const card=element('div','about-description');
  card.tabIndex=0;
  card.setAttribute('aria-label','About Junyi');
  const intro=element('p');
  intro.innerHTML='Hi! I’m Junyi, a freshman at Columbia studying math-stats and classics. On campus, I’m involved with the Columbia AI Alignment Club (recently completed the Advanced Technical Fellowship) and the International Student Advisory Board (I am a First-Year Representative). A wise man once said that before astronomy there was astrology; before chemistry, there was alchemy; and before the theory of everything, there was philosophy. With some variant of that motivation in mind, I co-founded and am the managing editor of <a href="https://www.philosophyvessel.org/" target="_blank" rel="noopener noreferrer">Philosophy Vessel</a>, “an international open resource and interdisciplinary platform dedicated to all lovers of knowledge.” I’m unfortunately less involved with it these days.';
  card.append(
   element('h3','','The “boring” stuff:'),
   intro,
   element('h3','','The slightly more interesting stuff:'),
   element('p','','I’m a dreamer and (perhaps hopeless) romantic about AI alignment and the future we will soon reside in. I am a big fan of a solarpunk future (inspiring the design of this website) and generally hold Vitalik Buterin’s techno-optimism and d/acc perspective but also believe that the gap between empirical technological advancement and theory we can grasp and control is too large (not just a natural lag either). We are arguably doing a worse job than with nuclear proliferation. If you are interested, more of my thoughts exist in the blog section.'),
   element('p','','To distract myself from these thoughts, I hoop with friends, watch slow-burn thrillers, and watch way too much YouTube (shout-out to TNC, BIL, OTD, and all the channels pioneering the basketball 1v1 scene).')
  );
  body.append(card);break;
 }
 }
 // For keyboard navigation, put focus within the newly revealed object.
 if(animate){motion();(body.querySelector('button:not([disabled])')||back||closeButton).focus({preventScroll:true});}
}
function transform(){
 const a=source.getBoundingClientRect(),b=frame.getBoundingClientRect();
 return `translate(${a.left+a.width/2-b.left-b.width/2}px,${a.top+a.height/2-b.top-b.height/2}px) scale(${a.width/b.width},${a.height/b.height})`;
}
function open(b){
 if(dialog.open)return;
 source=b;stack=[];closing=false;
 const panel=b.dataset.openPanel;
 state=panel.startsWith('film')?{type:'film',index:Number(panel.slice(4))-1}:{type:panel};
 render();dialog.showModal();
 if(!reduced.matches)zoom=frame.animate([{transform:transform()},{transform:'none'}],{duration:470,easing:'cubic-bezier(.2,.75,.25,1)'});
 closeButton.focus({preventScroll:true});
}
function close(){
 if(!dialog.open||closing)return;
 if(zoom)zoom.cancel();
 if(reduced.matches){dialog.close();return;}
 closing=true;
 zoom=frame.animate([{transform:'none'},{transform:transform()}],{duration:300,easing:'ease-in',fill:'forwards'});
 zoom.finished.then(()=>{dialog.close();if(zoom)zoom.cancel();zoom=null;closing=false;}).catch(()=>{});
}
for(const b of document.querySelectorAll('[data-open-panel]'))b.addEventListener('click',()=>open(b));
back.addEventListener('click',previous);closeButton.addEventListener('click',close);
dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
dialog.addEventListener('close',()=>{if(zoom)zoom.cancel();zoom=null;closing=false;source?.focus({preventScroll:true});});
dialog.addEventListener('click',e=>{if(e.target===dialog)close();});
