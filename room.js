const $=id=>document.getElementById(id);
const outside=$('outside'),study=$('study'),world=$('world');
const door=$('enterRoom'),exit=$('exitDoor'),dialog=$('contentDialog');
let current='outside',transitionTimer=null;
const doorPrompt=$('doorPrompt');
function dismissDoorPrompt(){doorPrompt.hidden=true;}
setTimeout(dismissDoorPrompt,5000);
function showLocation(next,animate=true){
 if(next===current&&!transitionTimer)return;
 clearTimeout(transitionTimer);
 const entering=next==='study';
 if(entering)dismissDoorPrompt();
 const outgoing=entering?outside:study;
 const incoming=entering?study:outside;
 if(dialog.open)dialog.close();
 if(!animate||matchMedia('(prefers-reduced-motion: reduce)').matches){
  outgoing.hidden=true;outgoing.inert=true;incoming.hidden=false;incoming.inert=false;
  world.removeAttribute('data-transition');current=next;transitionTimer=null;
  (entering?exit:door).focus({preventScroll:true});return;
 }
 // Door opens and camera moves in; then the room fades in.
 outgoing.inert=true;
 incoming.inert=true;
 world.dataset.transition=entering?'entering':'leaving';
 transitionTimer=setTimeout(()=>{
  outgoing.hidden=true;incoming.hidden=false;
  world.dataset.transition=entering?'inside':'outside';
  incoming.inert=false;current=next;
  transitionTimer=setTimeout(()=>{
   world.removeAttribute('data-transition');transitionTimer=null;
   (entering?exit:door).focus({preventScroll:true});
  },420);
 },420);
}
function navigate(next){
 const hash=next==='study'?'#study':'';
 if(location.hash!==hash)history.pushState(null,'',location.pathname+location.search+hash);
 showLocation(next);
}
door.addEventListener('click',()=>navigate('study'));
exit.addEventListener('click',()=>navigate('outside'));
window.addEventListener('popstate',()=>showLocation(location.hash==='#study'?'study':'outside'));
window.addEventListener('hashchange',()=>showLocation(location.hash==='#study'?'study':'outside'));
if(location.hash==='#study')showLocation('study',false);
else study.inert=true;
// Native pixel sprite wag frames respond to pet clicks.
for(const button of study.querySelectorAll('[data-pet]')){
 let bioTimer;
 button.addEventListener('click',()=>{
  window.dispatchEvent(new CustomEvent('pet-dog',{detail:button.dataset.pet}));
  if(matchMedia('(hover: none)').matches){
   clearTimeout(bioTimer);
   button.dataset.showBio='true';
   bioTimer=setTimeout(()=>delete button.dataset.showBio,2500);
  }
 });
}
