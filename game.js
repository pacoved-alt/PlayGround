(() => {
  const suits = [
    {s:'♥', name:'hearts', red:true}, {s:'♦', name:'diamonds', red:true},
    {s:'♣', name:'clubs', red:false}, {s:'♠', name:'spades', red:false}
  ];
  const ranks = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const fmt = n => n.toLocaleString('en-US');

  let deck=[], reference=null, bet=50, locked=false;
  let state={coins:1000,wins:0,losses:0,bestStreak:0,currentStreak:0,games:0,history:[]};
  let audioCtx=null, soundOn=true, musicOn=false, musicTimer=null;

  try {
    const saved=JSON.parse(localStorage.getItem('hlp_save'));
    if(saved){
      state={...state,...saved.state};
      if(Array.isArray(saved.deck)) deck=saved.deck;
      if(saved.reference) reference=saved.reference;
    }
  } catch(e){}

  function save(){ localStorage.setItem('hlp_save',JSON.stringify({state,deck,reference})); }
  function shuffle(a){ for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; }
  function buildDeck(){ deck=[]; suits.forEach(s=>ranks.forEach((r,i)=>deck.push({rank:r,value:i+1,suit:s.s,red:s.red}))); deck=shuffle(deck); }
  function currentRemaining(){ return deck; }
  function odds(){
    const rem=currentRemaining();
    const n=rem.length||1;
    const high=rem.filter(c=>c.value>reference.value).length;
    const low=rem.filter(c=>c.value<reference.value).length;
    const pair=rem.filter(c=>c.value===reference.value).length;
    const fair=p=>p ? n/p : 0;
    return {high:[high/n,fair(high)],low:[low/n,fair(low)],pair:[pair/n,fair(pair)],remaining:n};
  }
  function drawCard(){
    if(deck.length===0) buildDeck();
    const card=deck.pop();
    $('#cardsLeft').textContent=deck.length;
    return card;
  }

  function renderCard(el,c){
    if(!c){ el.innerHTML=''; return; }
    const cls=c.red?'red':'black';
    el.className=`card front ${cls}`;
    el.innerHTML=`<div class="card-corner top ${cls}"><strong>${c.rank}</strong><small>${c.suit}</small></div><div class="card-center ${cls}">${c.suit}</div><div class="card-corner bottom ${cls}"><strong>${c.rank}</strong><small>${c.suit}</small></div>`;
  }

  function setReference(c){
    reference=c; renderCard($('#referenceCard'),c); updateOdds(); renderHistory();
  }
  function updateOdds(){
    if(!reference){ return; }
    const o=odds();
    ['high','low','pair'].forEach(k=>{
      const a=o[k];
      $(`#${k}Prob`).textContent=Math.round(a[0]*100)+'%';
      $(`#${k}Mult`).textContent=a[1].toFixed(2)+'×';
      const button=$(`.choice[data-choice="${k.toUpperCase()}"]`);
      if(button) button.disabled=locked || a[0]===0;
    });
  }
  function renderHistory(){
    $('#history').innerHTML=state.history.slice(-5).map(c=>`<div class="history-card ${c.red?'red':''}" title="${c.rank}${c.suit}">${c.rank}<br>${c.suit}</div>`).join('');
  }
  function updateUI(){
    $('#coins').textContent=fmt(state.coins); $('#bestStreak').textContent=state.bestStreak;
    $('#wins').textContent=state.wins; $('#losses').textContent=state.losses;
    $('#winRate').textContent=state.games?Math.round(state.wins/state.games*100)+'%':'0%';
    $('#cardsLeft').textContent=deck.length;
    $('#sGames').textContent=state.games; $('#sWins').textContent=state.wins; $('#sLosses').textContent=state.losses;
    $('#sRate').textContent=state.games?Math.round(state.wins/state.games*100)+'%':'0%';
    $('#sStreak').textContent=state.bestStreak; $('#sCoins').textContent=fmt(state.coins);
  }

  function ensureDeck(){ if(deck.length===0) buildDeck(); }
  function init(){
    ensureDeck();
    if(!reference) setReference(drawCard()); else setReference(reference);
    $('#nextCard').className='card back'; $('#nextCard').innerHTML='<div class="card-back-pattern"><b>HLP</b></div>';
    updateUI(); save();
  }

  function tone(freq,duration=.12,type='sine',vol=.05,force=false){
    if(!soundOn&&!force) return; initAudio();
    const o=audioCtx.createOscillator(), g=audioCtx.createGain();
    o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(vol,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);
    o.connect(g).connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+duration);
  }
  function initAudio(){ if(!audioCtx) audioCtx=new (window.AudioContext||window.webkitAudioContext)(); if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{}); }
  function shuffleSound(){ tone(120,.08,'triangle',.035); setTimeout(()=>tone(150,.07,'triangle',.03),70); }
  function coinPop(){
    const x=innerWidth*.68,y=innerHeight*.7;
    for(let i=0;i<8;i++){const el=document.createElement('div');el.className='coin-pop';el.textContent='●';el.style.left=(x+(Math.random()*120-60))+'px';el.style.top=(y+Math.random()*20)+'px';el.style.animationDelay=(i*.04)+'s';document.body.appendChild(el);setTimeout(()=>el.remove(),1000);}
  }

  function play(choice){
    if(locked) return;
    if(bet>state.coins){ showStatus('CRÉDITOS INSUFICIENTES','fail'); tone(95,.25,'sawtooth',.05); return; }
    locked=true; $$('.choice').forEach(b=>b.disabled=true); tone(choice==='HIGH'?330:choice==='LOW'?220:440,.08,'triangle',.06);
    ensureDeck();
    const card=drawCard();
    const nextWrap=$('#nextWrap'), next=$('#nextCard');
    next.className='card back'; next.innerHTML='<div class="card-back-pattern"><b>HLP</b></div>';
    nextWrap.classList.add('flipping');
    setTimeout(()=>renderCard(next,card),260);
    setTimeout(()=>{
      nextWrap.classList.remove('flipping');
      const win=(choice==='HIGH'&&card.value>reference.value)||(choice==='LOW'&&card.value<reference.value)||(choice==='PAIR'&&card.value===reference.value);
      state.games++; state.history.push(card); state.history=state.history.slice(-10);
      if(win){
        const mult=choice==='HIGH'?preOdds.high[1]:choice==='LOW'?preOdds.low[1]:preOdds.pair[1];
        const payout=bet*mult; const profit=Math.round((payout-bet)*100)/100;
        state.coins+=profit; state.wins++; state.currentStreak++; state.bestStreak=Math.max(state.bestStreak,state.currentStreak);
        showStatus('¡GANASTE! +'+fmt(profit),'success'); nextWrap.classList.add('win'); coinPop(); tone(660,.12,'sine',.07);setTimeout(()=>tone(880,.18,'sine',.06),100);
        if(state.currentStreak===5){ showStatus('¡5 VICTORIAS CONSECUTIVAS!','success'); tone(120,.35,'sawtooth',.04); }
      }else{
        state.coins-=bet; state.losses++; state.currentStreak=0;
        showStatus('NO HAY SUERTE','fail'); tone(130,.25,'sawtooth',.055);
      }
      if(deck.length===0){ buildDeck(); shuffleSound(); }
      setReference(card);
      state.coins=Math.max(0,state.coins); save(); updateUI();
      setTimeout(()=>{nextWrap.classList.remove('win');locked=false;updateOdds();},900);
    },620);
  }

  let preOdds={};
  function showStatus(text,type){ const ring=$('#statusRing'); ring.className='status-ring '+(type||''); $('#statusText').textContent=text; }

  $$('#betOptions button').forEach(b=>b.addEventListener('click',()=>{if(locked)return; $$('#betOptions button').forEach(x=>x.classList.remove('active'));b.classList.add('active');bet=Number(b.dataset.bet);tone(280,.06,'triangle',.04);}));
  $$('.choice').forEach(b=>b.addEventListener('click',()=>{preOdds=odds();play(b.dataset.choice);}));
  $('#settingsBtn').addEventListener('click',()=>openModal('settingsModal'));
  $('#statsBtn').addEventListener('click',()=>openModal('statsModal'));
  function openModal(id){ $('#'+id).classList.add('open'); $('#'+id).setAttribute('aria-hidden','false'); }
  $$('.modal').forEach(m=>m.addEventListener('click',e=>{if(e.target===m||e.target.dataset.close!==undefined){m.classList.remove('open');m.setAttribute('aria-hidden','true');}}));
  $('#resetBtn').addEventListener('click',()=>{state={coins:1000,wins:0,losses:0,bestStreak:0,currentStreak:0,games:0,history:[]};buildDeck();reference=null;bet=50;$$('#betOptions button').forEach(b=>b.classList.toggle('active',b.dataset.bet==='50'));init();save();$('#settingsModal').classList.remove('open');shuffleSound();});
  $('#soundToggle').addEventListener('change',e=>{soundOn=e.target.checked;if(soundOn)tone(400,.08,'sine',.04);});
  $('#musicToggle').addEventListener('change',e=>{musicOn=e.target.checked;if(musicOn)startMusic();else stopMusic();});
  function startMusic(){ initAudio(); stopMusic(); let n=110; musicTimer=setInterval(()=>{if(!musicOn)return; tone(n*(Math.random()<.5?1:1.25),.3,'sine',.012,true);n=n===110?138:110;},900); }
  function stopMusic(){ if(musicTimer)clearInterval(musicTimer); }

  init(); shuffleSound();
})();
