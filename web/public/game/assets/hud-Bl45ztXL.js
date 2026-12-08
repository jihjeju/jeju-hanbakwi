function e(e=document.body){let t=document.createElement(`div`);t.className=`hud`,t.innerHTML=`
    <div class="hud-top">
      <div class="hearts"></div>
      <div class="boss-bar hidden">
        <div class="boss-name"></div>
        <div class="boss-track"><div class="boss-fill"></div><div class="boss-lag"></div></div>
      </div>
    </div>
    <div class="toast"></div>
    <div class="card hidden">
      <div class="card-kicker"></div>
      <h1 class="card-title"></h1>
      <p class="card-sub"></p>
      <div class="card-buttons"></div>
    </div>`,e.appendChild(t);let n=e=>t.querySelector(e),r=0;return{el:t,setHearts(e,t){n(`.hearts`).innerHTML=Array.from({length:t},(t,n)=>`<span class="heart ${n<e?`full`:`empty`}">♥</span>`).join(``)},showBoss(e){n(`.boss-name`).textContent=e,n(`.boss-bar`).classList.remove(`hidden`)},hideBoss(){n(`.boss-bar`).classList.add(`hidden`)},setBossHp(e,t){let r=`${Math.max(0,e/t)*100}%`;n(`.boss-fill`).style.width=r,setTimeout(()=>{n(`.boss-lag`).style.width=r},250)},toast(e,t=1400){let i=n(`.toast`);i.textContent=e,i.classList.add(`show`),clearTimeout(r),r=setTimeout(()=>i.classList.remove(`show`),t)},card({kicker:e=``,title:t=``,sub:r=``,buttons:i=[]}){n(`.card-kicker`).textContent=e,n(`.card-title`).textContent=t,n(`.card-sub`).innerHTML=r;let a=n(`.card-buttons`);a.innerHTML=``;for(let e of i){let t=document.createElement(`button`);t.textContent=e.label,e.primary&&(t.className=`primary`),t.addEventListener(`click`,e.onClick),a.appendChild(t)}n(`.card`).classList.remove(`hidden`),a.querySelector(`.primary`)?.focus()},hideCard(){n(`.card`).classList.add(`hidden`)}}}export{e as t};