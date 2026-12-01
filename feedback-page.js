'use strict';
// Drafts remain in memory; images upload only when the user submits feedback.
const feedbackDraft={category:'suggestion',message:'',images:[],busy:false,clientId:null,sent:false};
function renderFeedback(){
 const host=document.querySelector('#feedbackPage');if(!host)return;
 if(feedbackDraft.sent){host.innerHTML='<section class="feedback-card feedback-success"><span class="feedback-symbol" aria-hidden="true">✓</span><h1>Thank you for your feedback</h1><p>Your feedback has been submitted.</p><button type="button" class="btn" id="feedbackAgain">Send more feedback</button></section>';host.querySelector('button').onclick=()=>{feedbackDraft.sent=false;renderFeedback();};feedbackHistory(host);window.TDLocale?.apply(host);return;}
 host.innerHTML=`<header class="feedback-heading"><span class="feedback-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M20 11a8 8 0 0 1-8 8H5l-4 3V11a9 9 0 0 1 19 0Z"/><path d="M6 9h9M6 13h6"/></svg></span><h1>Feedback</h1><p>Help us make TradeDesk better.</p></header><form class="feedback-card" id="feedbackForm"><fieldset class="feedback-types"><legend>What would you like to share?</legend>${[['suggestion','Suggestion'],['issue','Report an issue'],['general','General feedback']].map(([value,label])=>`<label><input type="radio" name="category" value="${value}" ${feedbackDraft.category===value?'checked':''}><span>${label}</span></label>`).join('')}</fieldset><label class="feedback-message">Your feedback<textarea name="message" rows="6" required maxlength="4000" placeholder="Tell us what’s on your mind…"></textarea></label><div class="feedback-image-heading"><span>Images (optional)</span><span>Up to 3 images · 5 MB each</span></div><label class="feedback-upload"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 6-6 5 5 3-3 4 4"/></svg><span>Add images</span><small>PNG, JPG, GIF or WebP</small><input id="feedbackFiles" type="file" accept="image/png,image/jpeg,image/gif,image/webp" multiple aria-label="Add images"></label><div class="feedback-images" id="feedbackImages"></div><div class="feedback-footer"><p id="feedbackStatus" role="status" aria-live="polite"></p><button type="submit" class="btn">Submit feedback</button></div></form>`;
 const form=host.querySelector('form'),status=host.querySelector('#feedbackStatus');form.elements.message.value=feedbackDraft.message;
 form.addEventListener('input',()=>{feedbackDraft.message=form.elements.message.value;feedbackDraft.category=form.elements.category.value;});
 function images(){const list=host.querySelector('#feedbackImages');list.replaceChildren();feedbackDraft.images.forEach((entry,index)=>{const figure=document.createElement('figure'),img=document.createElement('img'),caption=document.createElement('figcaption'),remove=document.createElement('button');img.src=entry.url;img.alt='Attached image';caption.textContent=entry.file.name;caption.setAttribute('translate','no');remove.type='button';remove.textContent='×';remove.setAttribute('aria-label','Remove image');remove.disabled=feedbackDraft.busy;remove.onclick=()=>{URL.revokeObjectURL(entry.url);feedbackDraft.images.splice(index,1);images();};figure.append(img,caption,remove);list.append(figure);});window.TDLocale?.apply(list);}
 images();
 host.querySelector('#feedbackFiles').onchange=event=>{const files=Array.from(event.target.files||[]);event.target.value='';if(feedbackDraft.images.length+files.length>3){status.textContent='You can attach up to 3 images.';return;}if(files.some(file=>!['image/png','image/jpeg','image/gif','image/webp'].includes(file.type)||file.size>5*1024*1024)){status.textContent='Choose PNG, JPG, GIF or WebP images under 5 MB.';return;}files.forEach(file=>feedbackDraft.images.push({file,url:URL.createObjectURL(file),path:null}));status.textContent='';images();};
 function controls(disabled){host.querySelectorAll('input,textarea,button').forEach(control=>control.disabled=disabled);host.querySelector('.feedback-upload').classList.toggle('is-disabled',disabled);}
 form.onsubmit=async event=>{event.preventDefault();if(feedbackDraft.busy)return;feedbackDraft.message=form.elements.message.value.trim();feedbackDraft.category=form.elements.category.value;if(!feedbackDraft.message){status.textContent='Please enter your feedback.';return;}feedbackDraft.busy=true;controls(true);status.textContent='Submitting feedback…';feedbackDraft.clientId ||= crypto.randomUUID();try{
  for(const entry of feedbackDraft.images){if(entry.path)continue;const data=await new Promise(async(resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Could not read this image. Please try again.'));reader.readAsDataURL(await (window.tdCompressImage||(f=>f))(entry.file));});const response=await fetch('/api/upload',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data})});const result=await response.json();if(!response.ok||!result.path)throw Error(result.detail||result.error||'Image upload failed. Please try again.');entry.path=result.path;}
  await wsApi('items','POST',{kind:'feedback',title:feedbackDraft.category,clientId:feedbackDraft.clientId,body:{category:feedbackDraft.category,message:feedbackDraft.message,images:feedbackDraft.images.map(entry=>entry.path)}});
  feedbackDraft.images.forEach(entry=>URL.revokeObjectURL(entry.url));Object.assign(feedbackDraft,{category:'suggestion',message:'',images:[],clientId:null,sent:true,busy:false});renderFeedback();
 }catch(error){status.textContent=error.message||'Could not submit feedback. Please try again.';feedbackDraft.busy=false;controls(false);}};
 controls(feedbackDraft.busy);feedbackHistory(host);window.TDLocale?.apply(host);
}

async function feedbackHistory(host){
 const section=document.createElement('section');section.className='feedback-card';section.style.marginTop='24px';
 const heading=document.createElement('h2');heading.textContent='Your submissions';section.append(heading);
 const status=document.createElement('p');status.setAttribute('role','status');status.textContent='Loading…';section.append(status);host.append(section);
 try{
  const rows=await wsApi('items?kind=feedback');if(!Array.isArray(rows))throw Error('Could not load submissions.');
  if(!section.isConnected)return;status.textContent=rows.length?'':'No submissions yet.';
  for(const item of rows.slice(0,50)){
   const article=document.createElement('article');article.style.cssText='padding:20px 0;border-top:1px solid var(--line,#ddd)';
   const label=document.createElement('p');label.textContent=(item.support?.status||'open')+' · '+String(item.created_at||'').slice(0,10);
   const message=document.createElement('p');message.setAttribute('translate','no');message.style.whiteSpace='pre-wrap';message.textContent=item.body?.message||'';article.append(label,message);
   if(item.support?.reply){const reply=document.createElement('blockquote');reply.setAttribute('translate','no');reply.style.whiteSpace='pre-wrap';reply.textContent=item.support.reply;article.append(reply);}
   section.append(article);
  }
  window.TDLocale?.apply(section);
 }catch(error){if(section.isConnected)status.textContent=error.message||'Could not load submissions.';}
}
