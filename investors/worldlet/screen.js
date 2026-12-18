const form=document.querySelector('form'), field=document.querySelector('#key'), statusText=document.querySelector('#status'), video=document.querySelector('video');
async function get(path){
 const response=await fetch(path,{credentials:'omit'});
 if(!response.ok)throw Error('download');
 return response;
}
form.addEventListener('submit',async event=>{
 event.preventDefault();
 const text=field.value.trim();
 field.value='';
 const denied='Check your access code and try again.';
 if(!/^[\w-]{43}$/.test(text)){statusText.textContent=denied;return}
 form.querySelector('button').disabled=true;
 try{
  const raw=Uint8Array.from(atob(text.replaceAll('-','+').replaceAll('_','/')+'='),c=>c.charCodeAt(0));
  const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);
  raw.fill(0);
  statusText.textContent='Checking access…';
  const meta=await (await get('film.json')).json(), pieces=[];
  let done=0;
  async function load(i){
   const name='film-'+i+'.bin', bytes=new Uint8Array(await (await get(name)).arrayBuffer());
   pieces[i]=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),additionalData:new TextEncoder().encode(name)},key,bytes.subarray(12));
   done+=pieces[i].byteLength;
   statusText.textContent='Preparing film · '+Math.round(done*100/meta.bytes)+'%';
  }
  await load(0);
  for(let i=1;i<meta.count;i+=3)await Promise.all([i,i+1,i+2].filter(j=>j<meta.count).map(load));
  if(done!==meta.bytes)throw Error('incomplete');
  video.src=URL.createObjectURL(new Blob(pieces,{type:'video/mp4'}));
  document.querySelector('#cover').hidden=form.hidden=statusText.hidden=true;
  video.hidden=false;video.play().catch(()=>{});
 }catch(e){statusText.textContent=e.name==='OperationError'?denied:'Could not load the film. Please reload and try again.'}
 finally{form.querySelector('button').disabled=false}
});
