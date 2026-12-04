const status=document.querySelector('#status'),button=document.querySelector('#connect');
const nonce=new URL(location.href).searchParams.get('nonce');
button.onclick=async()=>{
 if(!window.opener||!nonce){status.textContent='Open this connection window from the GitHub Pages game.';return;}
 button.disabled=true;
 try{
  const response=await fetch('./api/pages-session',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw Error('The online region service is unavailable. You can continue local play on GitHub Pages.');
  const result=await response.json();if(!result.ok||typeof result.token!=='string')throw Error('The connection response was invalid.');
  window.opener.postMessage({type:'simcity-session',nonce,token:result.token},'https://mysticalg.github.io');
  status.textContent='Connected. Return to the game window.';
 }catch(error){status.textContent=error.message;button.disabled=false;}
};
