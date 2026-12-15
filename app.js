const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const oversEl = document.getElementById('overs');
const callout = document.getElementById('callout');
const timingBar = document.getElementById('timingBar');

let W = 960, H = 560;
let score = 0, wickets = 0, balls = 0;
let phase = 'idle', ball = null, batterX = 480, selectedShot = 'drive';
let lastTime = 0, ballTimer = 0, shotTimer = 0, shake = 0;
let crowdFlash = 0, particles = [], sound = true;
const target = 42;

// Original, high-energy cricket theme (copyright-safe). It uses generated Web Audio
// tones and percussion, not an audio recording of the requested film song.
let audioContext = null, musicTimer = null, musicStep = 0, masterGain = null;

function ensureAudio(){
  if(!audioContext){
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if(!AudioCtx)return;
    audioContext = new AudioCtx();
    masterGain = audioContext.createGain();
    masterGain.gain.value = sound ? .11 : 0;
    masterGain.connect(audioContext.destination);
  }
  if(audioContext.state==='suspended')audioContext.resume();
}

function playTone(frequency, duration, type='square', volume=.035){
  if(!audioContext||!masterGain||!sound)return;
  const osc=audioContext.createOscillator();
  const gain=audioContext.createGain();
  const now=audioContext.currentTime;
  osc.type=type;osc.frequency.setValueAtTime(frequency,now);
  gain.gain.setValueAtTime(volume,now);
  gain.gain.exponentialRampToValueAtTime(.001,now+duration);
  osc.connect(gain);gain.connect(masterGain);
  osc.start(now);osc.stop(now+duration+.02);
}

function playKick(){
  if(!audioContext||!masterGain||!sound)return;
  const osc=audioContext.createOscillator();
  const gain=audioContext.createGain();
  const now=audioContext.currentTime;
  osc.type='sine';osc.frequency.setValueAtTime(110,now);osc.frequency.exponentialRampToValueAtTime(48,now+.12);
  gain.gain.setValueAtTime(.16,now);gain.gain.exponentialRampToValueAtTime(.001,now+.16);
  osc.connect(gain);gain.connect(masterGain);osc.start(now);osc.stop(now+.18);
}

function playHat(){
  if(!audioContext||!masterGain||!sound)return;
  const bufferSize=audioContext.sampleRate*.04;
  const buffer=audioContext.createBuffer(1,bufferSize,audioContext.sampleRate);
  const data=buffer.getChannelData(0);
  for(let i=0;i<bufferSize;i++)data[i]=(Math.random()*2-1)*(1-i/bufferSize);
  const source=audioContext.createBufferSource();const gain=audioContext.createGain();
  gain.gain.value=.018;source.buffer=buffer;source.connect(gain);gain.connect(masterGain);source.start();
}

function musicTick(){
  if(!sound)return;
  // Original South-Indian-inspired pentatonic lead pattern.
  const lead=[220,261.63,293.66,329.63,392,329.63,293.66,261.63,
              220,246.94,293.66,329.63,440,392,329.63,293.66];
  if(musicStep%4===0)playKick();
  if(musicStep%2===1)playHat();
  if(musicStep%2===0||musicStep===11||musicStep===15)playTone(lead[musicStep],.16,'triangle',.028);
  musicStep=(musicStep+1)%16;
}

function startMusic(){
  if(!sound||musicTimer)return;
  ensureAudio();
  musicStep=0;
  musicTick();
  musicTimer=setInterval(musicTick,250);
}

function stopMusic(){
  if(musicTimer){clearInterval(musicTimer);musicTimer=null}
}

function resize(){
  const rect = canvas.getBoundingCanvasRect?.();
}

function drawStadium(t){
  const g=ctx.createLinearGradient(0,0,0,H);
  g.addColorStop(0,'#8abfca');g.addColorStop(.23,'#dce6c5');g.addColorStop(.24,'#10251f');g.addColorStop(.43,'#224e31');g.addColorStop(1,'#1a6e3a');
  ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  // night floodlights
  for(const x of [45,915]){ctx.fillStyle='#f2f5d2';ctx.fillRect(x-4,12,8,70);ctx.fillStyle='rgba(255,255,210,.55)';ctx.beginPath();ctx.arc(x,12,34,0,Math.PI*2);ctx.fill();ctx.fillStyle='#18251e';ctx.fillRect(x-2,82,4,70)}
  // stadium stands
  ctx.fillStyle='#0d211b';ctx.beginPath();ctx.moveTo(0,72);ctx.quadraticCurveTo(W/2,20,W,72);ctx.lineTo(W,205);ctx.quadraticCurveTo(W/2,160,0,205);ctx.closePath();ctx.fill();
  ctx.fillStyle='#d9d7ba';ctx.fillRect(0,112,W,8);
  ctx.fillStyle='#e9e4c9';
  for(let r=0;r<3;r++) for(let x=18;x<W;x+=24){ctx.globalAlpha=.35+(r*.12);ctx.beginPath();ctx.arc(x,126+r*22,3.5,0,7);ctx.fill()}ctx.globalAlpha=1;
  ctx.fillStyle='#18372d';ctx.fillRect(0,192,W,28);
  ctx.fillStyle='#d9ff36';ctx.font='800 15px Montserrat';ctx.textAlign='center';ctx.fillText('LAL BAGH',W/2,211);ctx.fillText('CRICKET CLUB',W/2,241);
  ctx.textAlign='left';
  // boundary
  ctx.fillStyle='#e7e9ce';ctx.beginPath();ctx.ellipse(W/2,430,W*.43,108,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#4e9b54';ctx.beginPath();ctx.ellipse(W/2,430,W*.42,102,0,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#c8d7a7';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(W/2,430,W*.42,102,0,0,Math.PI*2);ctx.stroke();
  // pitch
  ctx.fillStyle='#cdbb81';ctx.fillRect(125,455,710,72);
  ctx.fillStyle='#e4d8a9';ctx.fillRect(125,455,710,72);
  ctx.strokeStyle='#edf0d7';ctx.lineWidth=3;
  ctx.beginPath();ctx.moveTo(220,445);ctx.lineTo(220,537);ctx.moveTo(740,445);ctx.lineTo(740,537);ctx.stroke();
  // stumps at both ends
  ctx.fillStyle='#e8dfbf';
  for(const x of [240,720]){
    for(let i=-1;i<=1;i++)ctx.fillRect(x+i*8,432,5,32);
    ctx.fillStyle='#d8cfa9';ctx.fillRect(x-12,430,24,4);ctx.fillStyle='#e8dfbf';
  }
}

function drawBowler(){
  const bob=Math.sin(performance.now()/150)*3;
  ctx.save();ctx.translate(245,465+bob);ctx.scale(.85,.85);
  ctx.fillStyle='#6a2c28';ctx.beginPath();ctx.arc(0,-58,20,0,7);ctx.fill();ctx.fillStyle='#e0b48a';ctx.beginPath();ctx.arc(0,-52,17,0,7);ctx.fill();
  ctx.fillStyle='#f1eee2';ctx.beginPath();ctx.moveTo(-28,-35);ctx.lineTo(28,-35);ctx.lineTo(36,44);ctx.lineTo(-36,44);ctx.closePath();ctx.fill();
  ctx.fillStyle='#3b7d60';ctx.fillRect(-28,-31,56,14);ctx.fillStyle='#191d19';ctx.fillRect(-36,40,72,7);ctx.fillStyle='#e0b48a';ctx.fillRect(-20,6,40,5);
  ctx.restore();
}

function drawBatter(){
  ctx.save();ctx.translate(Math.max(610, Math.min(700, batterX)),465);
  ctx.scale(.78,.78);
  ctx.lineCap='round';ctx.lineJoin='round';

  // rear leg and front stride, like a compact cricket batting stance
  ctx.strokeStyle='#174f93';ctx.lineWidth=15;
  ctx.beginPath();ctx.moveTo(-3,-18);ctx.lineTo(-26,20);ctx.lineTo(-48,52);ctx.moveTo(2,-18);ctx.lineTo(20,18);ctx.lineTo(35,52);ctx.stroke();

  // white batting pads
  ctx.fillStyle='#f4f1dc';ctx.beginPath();ctx.roundRect(-58,40,24,68,7);ctx.fill();ctx.beginPath();ctx.roundRect(25,38,22,70,7);ctx.fill();
  ctx.strokeStyle='#b9bba9';ctx.lineWidth=2;
  for(let y=46;y<101;y+=12){ctx.beginPath();ctx.moveTo(-55,y);ctx.lineTo(-37,y);ctx.moveTo(28,y);ctx.lineTo(44,y);ctx.stroke();}

  // shoes
  ctx.fillStyle='#f7f4e8';ctx.beginPath();ctx.ellipse(-48,112,20,7,0,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.ellipse(38,112,18,7,0,0,Math.PI*2);ctx.fill();

  // blue batting shirt and leaning torso
  ctx.save();ctx.rotate(-0.12);
  ctx.fillStyle='#1d61ad';ctx.beginPath();ctx.moveTo(-28,-72);ctx.quadraticCurveTo(-34,-32,-18,-10);ctx.lineTo(25,-12);ctx.quadraticCurveTo(34,-34,22,-72);ctx.closePath();ctx.fill();
  ctx.fillStyle='#f4b84a';ctx.fillRect(-25,-68,48,7);

  // helmet and faceguard
  ctx.fillStyle='#e0b48a';ctx.beginPath();ctx.arc(10,-91,14,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#174f93';ctx.beginPath();ctx.arc(10,-96,18,Math.PI,Math.PI*2);ctx.fill();
  ctx.fillStyle='#1a3553';ctx.beginPath();ctx.moveTo(-7,-91);ctx.quadraticCurveTo(13,-102,34,-91);ctx.lineTo(31,-82);ctx.lineTo(-3,-82);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#d5d9c8';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(19,-93);ctx.lineTo(32,-86);ctx.moveTo(20,-86);ctx.lineTo(31,-79);ctx.stroke();

  // arms bend naturally around the bat handle
  ctx.strokeStyle='#1d61ad';ctx.lineWidth=10;
  ctx.beginPath();ctx.moveTo(-18,-58);ctx.lineTo(2,-42);ctx.moveTo(20,-58);ctx.lineTo(27,-38);ctx.stroke();
  ctx.restore();

  // bat: compact rest at rear toe, then lift and bend through the shot
  ctx.save();
  ctx.translate(20,-38);
  ctx.rotate(shotTimer>0?-1.18:.72);
  ctx.strokeStyle='#f2c46d';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-72);ctx.stroke();
  ctx.fillStyle='#f4cc78';ctx.beginPath();ctx.roundRect(-12,-108,24,82,5);ctx.fill();
  ctx.strokeStyle='#3971a6';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-8,-102);ctx.lineTo(8,-58);ctx.stroke();

  // both gloved hands on the handle
  ctx.fillStyle='#f5f4e9';ctx.beginPath();ctx.arc(-2,-8,7,0,7);ctx.fill();ctx.beginPath();ctx.arc(5,-3,7,0,7);ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawBall(){
  if(!ball)return;
  ctx.save();ctx.shadowColor='#ffed9c';ctx.shadowBlur=10;ctx.fillStyle='#d83e36';ctx.beginPath();ctx.arc(ball.x,ball.y,ball.r,0,7);ctx.fill();ctx.restore();
}

function drawParticles(){for(const p of particles){ctx.globalAlpha=p.life;ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,7);ctx.fill()}ctx.globalAlpha=1}

function animate(t){
  const dt=Math.min((t-lastTime)/16.67,2);lastTime=t;
  drawStadium(t);
  drawBowler();drawBatter();drawBall();drawParticles();
  if(phase==='bowling') updateBall(dt);
  if(shotTimer>0) shotTimer-=dt;
  if(shake>0){shake-=dt;ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake)}
  requestAnimationFrame(animate);
}

function startBall(){
  if(phase==='finished'||phase==='bowling')return;
  phase='bowling';ballTimer=0;ball={x:480,y:300,r:7,v:0,hit:false};
  callout.textContent='READY';callout.classList.add('show');setTimeout(()=>callout.classList.remove('show'),450);
}

function updateBall(dt){
  ballTimer+=dt;
  ball.v=.018*dt;
  ball.x=245+ballTimer*ball.v*270+(Math.sin(ballTimer*.055)*14);
  ball.y=465+(batterX-650)*.04;
  ball.r=7+ballTimer*.008;
  timingBar.style.width=Math.min(100,ballTimer/2)+'%';
  if(ballTimer>92&&!ball.hit){resolveBall('miss')}
  if(ball.x>710&&ball.x<790&&!ball.hit) attemptAutoShot();
}

function attemptAutoShot(){
  // only score if player explicitly selected a shot near the ball
}

function swing(){
  if(phase!=='bowling'||!ball||ball.hit)return;
  shotTimer=16;
  const distance=Math.abs(ball.y-420);
  if(distance<135){
    ball.hit=true;
    const timing=distance<38?'PERFECT':distance<82?'GOOD':'OK';
    hitBall(timing);
  }else{resolveBall('miss')}
}

function pickRuns(outcomes){
  const total=outcomes.reduce((sum,outcome)=>sum+outcome[1],0);
  let roll=Math.random()*total;
  for(const [runs,weight] of outcomes){
    roll-=weight;
    if(roll<0)return runs;
  }
  return outcomes[outcomes.length-1][0];
}

function hitBall(timing){
  shake=selectedShot==='pull'?5:3;
  const outcomes={
    PERFECT:{
      defend:[[1,8],[2,12],[3,8],[4,53],[5,2],[6,17]],
      drive:[[1,5],[2,8],[3,7],[4,46],[5,2],[6,32]],
      pull:[[1,5],[2,8],[3,7],[4,32],[5,3],[6,45]]
    },
    GOOD:{
      defend:[[1,28],[2,25],[3,12],[4,30],[5,1],[6,6]],
      drive:[[1,20],[2,20],[3,15],[4,38],[5,2],[6,7]],
      pull:[[1,15],[2,15],[3,15],[4,34],[5,3],[6,20]]
    },
    OK:{
      defend:[[0,15],[1,38],[2,29],[3,13],[4,4],[5,1]],
      drive:[[0,12],[1,30],[2,29],[3,20],[4,8],[5,1]],
      pull:[[0,10],[1,22],[2,29],[3,25],[4,12],[5,2]]
    }
  };
  const runs=pickRuns(outcomes[timing][selectedShot]);
  score+=runs;balls++;
  ensureAudio();
  playTone(runs===6?523.25:runs===4?392:runs===0?220:329.63,.22,'triangle',.08);
  const result=runs===6?'SIX':runs===4?'FOUR':runs===0?'DOT BALL':runs===1?'1 RUN':`${runs} RUNS`;
  callout.textContent=timing+'! · '+result;callout.className='callout show';
  burst(ball.x,ball.y,runs===6?35:runs===4?24:runs===0?8:14,runs===6?'#d9ff36':runs===0?'#b8c5bd':'#ffef75');
  const isSix=runs===6;
  const isFour=runs===4;
  // Boundaries get a high forward arc; singles and other running shots stay low and short.
  const direction=selectedShot==='pull'?1.08:selectedShot==='defend'?.72:1;
  ball={
    x:ball.x,
    y:ball.y,
    r:7,
    dx:(runs===0?2.2:runs===1?3.2:runs===2?4:runs===3?4.8:5.8)*direction,
    dy:isSix?-18:isFour?-10:runs===0?-1.5:runs===1?-3:runs===2?-4:runs===3?-5:-8,
    hit:true,
    isSix
  };
  setTimeout(()=>{callout.classList.remove('show');finishBall()},isSix?950:isFour?850:700);
}

function resolveBall(kind){
  if(!ball||ball.hit)return;
  ball.hit=true;balls++;wickets++;ensureAudio();playTone(110,.35,'sawtooth',.05);callout.textContent=kind==='miss'?'OUT!':'OUT!';callout.className='callout show';shake=7;
  setTimeout(()=>{callout.classList.remove('show');finishBall()},850);
}

function finishBall(){
  phase='ready';ball=null;timingBar.style.width='0';updateScore();
  if(balls>=30) finishMatch();
  else if(wickets>=3) finishMatch();
  else setTimeout(startBall,900);
}

function burst(x,y,n,color){for(let i=0;i<n;i++)particles.push({x,y,r:2+Math.random()*4,dx:(Math.random()-.5)*8,dy:-2-Math.random()*7,life:1,color})}

function updateParticles(){for(const p of particles){p.x+=p.dx;p.y+=p.dy;p.dy+=.25;p.life-=.018}particles=particles.filter(p=>p.life>0)}
setInterval(updateParticles,16);

function updateScore(){
  scoreEl.textContent=`${score}/${wickets}`;
  oversEl.textContent=`${Math.floor(balls/6)}.${balls%6} OVERS`;
}

function finishMatch(){
  phase='finished';
  const won=score>=target;
  document.getElementById('resultKicker').textContent=won?'TARGET CHASED':'MATCH COMPLETE';
  document.getElementById('resultTitle').textContent=won?'VICTORY':'BUMRAH WINS';
  document.getElementById('resultText').textContent=`Virat Kohli: ${score}/${wickets} after ${Math.floor(balls/6)}.${balls%6} overs`;
  document.getElementById('resultOverlay').classList.remove('hidden');
}

function startMatch(){
  score=0;wickets=0;balls=0;phase='ready';batterX=480;particles=[];updateScore();
  document.getElementById('startOverlay').classList.add('hidden');
  document.getElementById('resultOverlay').classList.add('hidden');
  ensureAudio();
  if(sound)startMusic();
  setTimeout(startBall,600);
}

const soundBtn=document.getElementById('soundBtn');
soundBtn.setAttribute('aria-pressed','true');
soundBtn.onclick=()=>{
  sound=!sound;
  soundBtn.classList.toggle('muted',!sound);
  soundBtn.setAttribute('aria-pressed',String(sound));
  soundBtn.textContent=sound?'♪':'×';
  if(sound){ensureAudio();startMusic()}else{stopMusic();if(masterGain)masterGain.gain.value=0}
  if(sound&&masterGain)masterGain.gain.value=.11;
};

document.getElementById('startBtn').onclick=startMatch;
document.getElementById('restartBtn').onclick=startMatch;
document.querySelectorAll('.shot').forEach(b=>b.onclick=()=>{selectedShot=b.dataset.shot;document.querySelectorAll('.shot').forEach(x=>x.classList.remove('active'));b.classList.add('active');swing()});
document.querySelector('[data-shot="drive"]').classList.add('active');

let swipeStart = null;
const stadium = document.querySelector('.stadium-wrap');

stadium.addEventListener('touchstart', e => {
  const touch = e.changedTouches[0];
  swipeStart = { x: touch.clientX, y: touch.clientY };
}, { passive: true });

stadium.addEventListener('touchend', e => {
  if (!swipeStart) return;
  const touch = e.changedTouches[0];
  const dx = touch.clientX - swipeStart.x;
  const dy = touch.clientY - swipeStart.y;
  if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy)) {
    batterX = Math.max(420, Math.min(540, batterX + (dx > 0 ? 25 : -25)));
  } else if (dy < -35 && Math.abs(dy) > Math.abs(dx)) {
    e.preventDefault();
    swing();
  }
  swipeStart = null;
}, { passive: false });

stadium.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse') return;
  swipeStart = { x: e.clientX, y: e.clientY };
});

stadium.addEventListener('pointerup', e => {
  if (e.pointerType === 'mouse' || !swipeStart) return;
  const dx = e.clientX - swipeStart.x;
  const dy = e.clientY - swipeStart.y;
  if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy)) {
    batterX = Math.max(420, Math.min(540, batterX + (dx > 0 ? 25 : -25)));
  } else if (dy < -35 && Math.abs(dy) > Math.abs(dx)) {
    swing();
  }
  swipeStart = null;
});

window.addEventListener('keydown',e=>{
  if(e.key==='a'||e.key==='A'||e.key==='ArrowLeft')batterX=Math.max(420,batterX-18);
  if(e.key==='d'||e.key==='D'||e.key==='ArrowRight')batterX=Math.min(540,batterX+18);
  if(e.code==='Space'||e.key==='2'||e.key==='s'||e.key==='S'||e.key==='w'||e.key==='W'||e.key==='1'||e.key==='3'){
    e.preventDefault();
    if(e.key==='1'||e.key==='s'||e.key==='S')selectedShot='defend';
    if(e.key==='2'||e.code==='Space')selectedShot='drive';
    if(e.key==='3'||e.key==='w'||e.key==='W')selectedShot='pull';
    document.querySelectorAll('.shot').forEach(x=>x.classList.toggle('active',x.dataset.shot===selectedShot));swing();
  }
});

// hit the ball harder as it is flying after a successful shot
setInterval(()=>{if(ball?.hit){
  ball.x+=ball.dx||0;
  ball.y+=ball.dy||0;
  ball.dy=(ball.dy||0)+(ball.isSix?.23:.32);
  if(ball.y>510){ball.y=510;ball.dy*=-.35;}
  // Stop shots at the right boundary instead of disappearing backwards.
  if(ball.x>925){ball.x=925;ball.dx=0;}
  if(ball.x<120){ball.x=120;ball.dx=4;}
}},16);

requestAnimationFrame(animate);
