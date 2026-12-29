import {inspect,validate,dimensions,bytesLabel,outputName,MIME,LIMIT_BYTES} from './core.js';
const $=id=>document.getElementById(id);
let source=null, result=null, generation=0, loading=false, installPrompt;
const status=t=>$('status').textContent=t;
const error=t=>{$('error').textContent=t;$('error').hidden=!t};
const show=(id,on)=>$(id).hidden=!on;
const revoke=url=>{if(url)URL.revokeObjectURL(url)};
const selected=()=>document.querySelector('input[name=format]:checked').value;
function resetResult(){revoke(result?.url);result=null;show('outputView',false);show('empty',true);$('outputImg').removeAttribute('src')}
function resetSource(){generation++;revoke(source?.url);source=null;resetResult();$('sourceImg').removeAttribute('src');show('sourceView',false);show('sourceMeta',false);show('drop',true);$('file').value='';$('convertBtn').disabled=true;loading=false}
function list(id,tags){$(id).replaceChildren(...(tags.length?tags:['No recognized metadata containers found.']).map(t=>{const li=document.createElement('li');li.textContent=t;return li}))}
function tags(info){return info.tags.length?info.tags:[]}
async function load(file){resetSource();error('');const token=generation;loading=true;status('Inspecting image bytes…');
 try{if(!file||file.size<=0||file.size>LIMIT_BYTES)throw new Error('Choose an image between 1 byte and 30 MB.');const bytes=await file.arrayBuffer();const info=validate(inspect(bytes),file.size);if(token!==generation)return;
 const blob=new Blob([bytes],{type:MIME[info.format]});const url=URL.createObjectURL(blob);try{const img=await decode(blob,url);if(token!==generation){revoke(url);img.close?.();return}const w=img.width||img.naturalWidth,h=img.height||img.naturalHeight;img.close?.();validate({...info,width:w,height:h},file.size);
 source={name:file.name,size:file.size,blob,url,info,width:w,height:h};$('sourceImg').src=url;$('sourceName').textContent=file.name;$('sourceCount').textContent=info.tags.length;list('sourceTags',tags(info));$('sourceDetails').textContent=info.format.toUpperCase()+' · '+w+' × '+h+' oriented pixels · '+bytesLabel(file.size)+(info.other.length?' · Other containers: '+info.other.join(', '):'');
 show('sourceView',true);show('sourceMeta',true);show('drop',false);status('Source inspected. Choose your output settings.');}catch(e){revoke(url);throw e}
 }catch(e){if(token===generation){error(e.message||'Unable to inspect this image.');status('Source not accepted.')}}finally{if(token===generation){loading=false;$('convertBtn').disabled=!source}}}
async function decode(blob,url){if(typeof createImageBitmap==='function'){try{return await createImageBitmap(blob,{imageOrientation:'from-image'})}catch{}} const img=new Image();img.src=url;await img.decode();return img}
async function convert(e){e.preventDefault();if(!source||loading)return;const token=++generation, current=source;loading=true;resetResult();error('');status('Re-encoding and checking output bytes…');$('convertBtn').disabled=true;try{
 const format=selected(),q=Number($('quality').value)/100, max=Number($('resize').value);
 const img=await decode(current.blob,current.url); let canvas;
 try{const d=dimensions(img.width||img.naturalWidth,img.height||img.naturalHeight,max);canvas=document.createElement('canvas');canvas.width=d.width;canvas.height=d.height;const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Canvas is unavailable.');if(format==='jpeg'){ctx.fillStyle='#fff';ctx.fillRect(0,0,d.width,d.height)}ctx.drawImage(img,0,0,d.width,d.height)}finally{img.close?.()}
 const blob=await new Promise((res,rej)=>canvas.toBlob(b=>b?res(b):rej(new Error('Browser could not encode that image.')),MIME[format],q));canvas.width=canvas.height=0;
 const info=inspect(await blob.arrayBuffer());if(info.format!==format)throw new Error('The browser does not support the selected output format.');if(token!==generation)return;
 const url=URL.createObjectURL(blob);result={blob,url,name:outputName(current.name,format),info};$('outputImg').src=url;$('outputName').textContent=result.name;$('inputSize').textContent=bytesLabel(current.size);$('outputSize').textContent=bytesLabel(blob.size);$('outputDims').textContent=info.width+' × '+info.height;$('outputCount').textContent=info.tags.length;list('outputTags',tags(info));$('outputDetails').textContent=info.format.toUpperCase()+(info.other.length?' · Other containers: '+info.other.join(', '):'')+'. Not an exhaustive metadata or anonymity audit.';
 $('resultTitle').textContent=info.tags.length?'Recognized markers remain':'No recognized markers detected';show('empty',false);show('outputView',true);status('Output checked. Review the detected markers and download when ready.');
 }catch(e){if(token===generation){error(e.message||'Unable to export this image.');status('Export failed. Try another format.')}}finally{if(token===generation){loading=false;$('convertBtn').disabled=!source}}}
function settingsChanged(){const format=selected();show('qualityGroup',format!=='png');show('flattenInfo',format==='jpeg');$('qualityVal').textContent=$('quality').value+'%';if(result){resetResult();status('Settings changed. Build a new copy.')}}
$('settings').addEventListener('submit',convert);$('settings').addEventListener('input',()=>{if(loading&&source){generation++;loading=false;$('convertBtn').disabled=false}settingsChanged()});
$('file').addEventListener('change',e=>load(e.target.files[0]));$('replaceBtn').onclick=()=>$('file').click();$('drop').addEventListener('dragover',e=>{e.preventDefault();$('drop').classList.add('drag')});$('drop').addEventListener('dragleave',()=> $('drop').classList.remove('drag'));$('drop').addEventListener('drop',e=>{e.preventDefault();$('drop').classList.remove('drag');if(e.dataTransfer.files.length!==1){error('Drop one image at a time.');return}load(e.dataTransfer.files[0])});
$('sampleBtn').onclick=async()=>{const before=generation;try{const r=await fetch('/samples/field-note.png');if(!r.ok)throw Error('Sample unavailable');const blob=await r.blob();if(before!==generation)return;await load(new File([blob],'field-note.png',{type:'image/png'}))}catch(e){error('Sample could not load. Choose your own image instead.')}};
$('downloadBtn').onclick=()=>{if(!result)return;const a=document.createElement('a');a.href=result.url;a.download=result.name;a.click();status('Download requested. Check your Downloads folder.');};
const closeMenu=()=>{show('menu',false);$('menuBtn').setAttribute('aria-expanded','false')};$('menuBtn').onclick=()=>{const open=$('menu').hidden;show('menu',open);$('menuBtn').setAttribute('aria-expanded',String(open))};$('menu').querySelector('a').onclick=closeMenu;$('resetBtn').onclick=()=>{resetSource();error('');status('Workspace cleared.');closeMenu()};function openAbout(){closeMenu();$('about').showModal()}$('aboutBtn').onclick=openAbout;$('learnBtn').onclick=openAbout;$('closeAbout').onclick=$('closeAbout2').onclick=()=>$('about').close();
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu()});
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;show('installBtn',true)});$('installBtn').onclick=async()=>{closeMenu();if(installPrompt){await installPrompt.prompt();installPrompt=null;show('installBtn',false)}};
const connectivity=()=>{$('offline').lastChild.textContent=navigator.onLine?' Local processing':' Offline ready'};window.addEventListener('online',connectivity);window.addEventListener('offline',connectivity);connectivity();
if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
if(!sessionStorage.getItem('pixelclean-intro')){$('splash').classList.add('active');sessionStorage.setItem('pixelclean-intro','1')}
settingsChanged();
