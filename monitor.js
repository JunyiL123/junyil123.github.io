const openButton=document.getElementById('openMonitor');
const dialog=document.getElementById('monitorDialog');
const frame=document.getElementById('monitorFrame');
const list=document.getElementById('projectList');
const closeButton=document.getElementById('closeMonitor');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let animation=null,closing=false;
function fromMonitor(){
 const target=openButton.getBoundingClientRect();
 const rect=frame.getBoundingClientRect();
 const tx=target.left+target.width/2-(rect.left+rect.width/2);
 const ty=target.top+target.height/2-(rect.top+rect.height/2);
 return `translate(${tx}px,${ty}px) scale(${target.width/rect.width},${target.height/rect.height})`;
}
function open(){
 if(dialog.open)return;
 dialog.showModal();
 closing=false;
 if(!reduced.matches){
  const start=fromMonitor();
  animation=frame.animate([{transform:start},{transform:'none'}],{duration:480,easing:'cubic-bezier(.2,.75,.25,1)'});
 }
 list.scrollTop=0;
 closeButton.focus({preventScroll:true});
}
function close(){
 if(!dialog.open||closing)return;
 if(animation)animation.cancel();
 if(reduced.matches){dialog.close();return;}
 closing=true;
 const end=fromMonitor();
 animation=frame.animate([{transform:'none'},{transform:end}],{duration:300,easing:'cubic-bezier(.5,0,.8,.4)',fill:'forwards'});
 animation.finished.then(()=>{dialog.close();animation.cancel();animation=null;closing=false;}).catch(()=>{});
}
openButton.addEventListener('click',open);
closeButton.addEventListener('click',close);
dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
dialog.addEventListener('close',()=>{if(animation)animation.cancel();animation=null;closing=false;openButton.focus({preventScroll:true});});
dialog.addEventListener('click',e=>{if(e.target===dialog)close();});
window.addEventListener('popstate',()=>{if(dialog.open)dialog.close();});
window.addEventListener('hashchange',()=>{if(dialog.open)dialog.close();});
