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
const target = 124;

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
  const rect=canvas.getBoundingClientRect();
  if(!rect.width||!rect.height)return;
  const pixelRatio=Math.min(window.devicePixelRatio||1,2);
  const width=Math.round(rect.width*pixelRatio);
  const height=Math.round(rect.height*pixelRatio);
  if(canvas.width!==width||canvas.height!==height){
    canvas.width=width;
    canvas.height=height;
  }
  ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
}

window.addEventListener('resize',resize);
new ResizeObserver(resize).observe(canvas);
resize();

function drawStadium(t){
  // bright daytime stadium, with the blue sky and dense tiers from the reference
  const sky=ctx.createLinearGradient(0,0,0,260);
  sky.addColorStop(0,'#69a9dc');sky.addColorStop(.7,'#b8d9ea');sky.addColorStop(1,'#edf2d7');
  ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);

  ctx.fillStyle='rgba(255,255,255,.86)';
  for(const c of [[95,82,34],[760,105,46],[620,64,28]]){
    ctx.beginPath();ctx.arc(c[0],c[1],c[2],0,7);ctx.arc(c[0]+32,c[1]+8,c[2]*.75,0,7);ctx.arc(c[0]-32,c[1]+12,c[2]*.55,0,7);ctx.fill();
  }

  // distant trees
  ctx.fillStyle='#78a04d';ctx.fillRect(0,206,W,26);
  for(let x=-20;x<W;x+=58){ctx.beginPath();ctx.arc(x,205,31+((x/58)%2)*8,0,7);ctx.fill();}

  // stadium roof and two grandstands
  ctx.fillStyle='#1d3550';ctx.beginPath();ctx.moveTo(0,78);ctx.quadraticCurveTo(480,20,W,78);ctx.lineTo(W,112);ctx.quadraticCurveTo(480,58,0,112);ctx.closePath();ctx.fill();
  ctx.fillStyle='#c9d6db';ctx.fillRect(0,108,W,9);
  ctx.fillStyle='#4d6880';ctx.fillRect(0,117,W,55);

  // tiered seating and spectators
  const tiers=[[118,218],[170,315],[222,350]];
  for(let ti=0;ti<tiers.length;ti++){
    const y=tiers[ti][0], bottom=tiers[ti][1];
    ctx.fillStyle=ti===0?'#b7c5ca':'#8faabd';ctx.fillRect(0,y,W,bottom-y);
    ctx.fillStyle=ti===0?'#eef1dd':'#dce6d7';
    for(let yy=y+8;yy<bottom;yy+=10){for(let xx=(yy%20?8:15);xx<W;xx+=15){
      ctx.globalAlpha=.55+.25*Math.sin(xx*.17+yy);ctx.fillRect(xx,yy,5,5);
    }}
  }
  ctx.globalAlpha=1;

  // railings, advertising boards and aisle rails
  ctx.fillStyle='#1d3345';ctx.fillRect(0,218,W,18);
  ctx.fillStyle='#eef2d8';
  for(let x=0;x<W;x+=120){ctx.fillRect(x,222,112,9);ctx.fillStyle=x%240?'#e84b45':'#21a6b8';ctx.fillRect(x,222,112,9);ctx.fillStyle='#eef2d8'}

  ctx.fillStyle='#2d9b50';ctx.fillRect(0,350,W,210);
  const field=ctx.createLinearGradient(0,350,0,H);field.addColorStop(0,'#58ad57');field.addColorStop(1,'#77bd65');ctx.fillStyle=field;ctx.fillRect(0,350,W,H-350);
  // mowing stripes
  for(let x=-120;x<W;x+=120){ctx.fillStyle='rgba(255,255,255,.06)';ctx.beginPath();ctx.moveTo(x,350);ctx.lineTo(x+70,350);ctx.lineTo(x+190,H);ctx.lineTo(x+50,H);ctx.closePath();ctx.fill()}

  // white boundary ellipse
  ctx.strokeStyle='#f1f2dc';ctx.lineWidth=7;ctx.beginPath();ctx.ellipse(480,472,365,112,0,0,7);ctx.stroke();

  // pitch
  ctx.beginPath();ctx.moveTo(320,530);ctx.lineTo(640,530);ctx.lineTo(700,382);ctx.lineTo(260,382);ctx.closePath();ctx.fillStyle='#d8c493';ctx.fill();
  ctx.strokeStyle='#f6f1d0';ctx.lineWidth=3;
  ctx.beginPath();ctx.moveTo(278,404);ctx.lineTo(682,404);ctx.moveTo(308,510);ctx.lineTo(652,510);ctx.stroke();

  // stumps
  for(const x of [315,645]){ctx.fillStyle='#eee3c1';for(let i=-1;i<=1;i++)ctx.fillRect(x+i*7,390,5,23);ctx.fillStyle='#b55b36';ctx.fillRect(x-12,388,24,4)}

  // floodlights
  for(const x of [40,920]){
    ctx.fillStyle='#7c8c95';ctx.fillRect(x-3,95,6,58);
    ctx.fillStyle='#edf5e5';ctx.fillRect(x-25,86,50,12);
    ctx.fillStyle='#fff4b5';for(let i=-2;i<=2;i++)ctx.fillRect(x+i*9-3,88,5,7);
  }

  // center plaque
  ctx.fillStyle='#204c73';ctx.beginPath();ctx.moveTo(370,64);ctx.lineTo(590,64);ctx.lineTo(570,125);ctx.lineTo(390,125);ctx.closePath();ctx.fill();
  ctx.fillStyle='#f9cb45';ctx.beginPath();ctx.moveTo(354,68);ctx.lineTo(606,68);ctx.lineTo(594,78);ctx.lineTo(366,78);ctx.closePath();ctx.fill();
  ctx.fillStyle='#fff';ctx.font='800 19px Barlow Condensed';ctx.textAlign='center';ctx.fillText(`LBCC  ${score}/${wickets}`,480,101);ctx.fillText(`TARGET: ${target}`,480,118);ctx.textAlign='left';
}

function drawBowler(){
  const running=phase==='bowling';
  const stride=running?Math.sin(ballTimer*.18):Math.sin(performance.now()/520)*.08;
  const bob=Math.abs(stride)*(running?5:1.5);
  ctx.save();ctx.translate(245,465+bob);ctx.scale(1.05,1.05);
  ctx.lineCap='round';ctx.lineJoin='round';
  // animated legs and bowling stride
  ctx.strokeStyle='#263a56';ctx.lineWidth=15;
  ctx.beginPath();ctx.moveTo(-8,8);ctx.lineTo(-18+stride*12,32);ctx.lineTo(-26+stride*18,53);ctx.moveTo(8,8);ctx.lineTo(20-stride*12,34);ctx.lineTo(27-stride*18,53);ctx.stroke();
  ctx.fillStyle='#171d25';ctx.fillRect(-39,51+Math.max(0,stride)*5,24,7);ctx.fillRect(18,51-Math.max(0,stride)*5,24,7);
  // team shirt and waist
  ctx.fillStyle='#eee8d7';ctx.beginPath();ctx.moveTo(-25,-38);ctx.lineTo(25,-38);ctx.lineTo(31,13);ctx.lineTo(-31,13);ctx.closePath();ctx.fill();
  ctx.fillStyle='#3b7d60';ctx.fillRect(-27,-34,54,13);ctx.fillStyle='#263a56';ctx.fillRect(-29,10,58,8);
  // arm circles through the bowling action
  ctx.strokeStyle='#e0b48a';ctx.lineWidth=9;
  ctx.beginPath();ctx.moveTo(-21,-29);ctx.lineTo(-34,-8);ctx.lineTo(-24+stride*8,3);
  ctx.moveTo(20,-29);ctx.lineTo(31,-13);ctx.lineTo(19-stride*15,-31-stride*18);ctx.stroke();
  ctx.fillStyle='#e0b48a';ctx.beginPath();ctx.arc(0,-58,17,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#6a2c28';ctx.beginPath();ctx.arc(0,-63,19,Math.PI,Math.PI*2);ctx.fill();ctx.fillRect(-19,-64,38,7);
  ctx.restore();
}

function drawBatter(){
  ctx.save();ctx.translate(batterX+130,465);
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
  const swingProgress=shotTimer>0?1-shotTimer/16:0;
  const batAngle=shotTimer>0?.72-2.8*Math.sin(swingProgress*Math.PI/2):.72;
  ctx.rotate(batAngle);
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
  if(phase==='bowling')updateBall(dt);
  if(ball?.hit)updateHitBall(dt);
  if(shotTimer>0)shotTimer=Math.max(0,shotTimer-dt);
  if(shake>0)shake=Math.max(0,shake-dt);
  ctx.save();
  if(shake>0)ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);
  drawStadium(t);
  drawBowler();drawBatter();drawBall();drawParticles();
  ctx.restore();
  requestAnimationFrame(animate);
}

function startBall(){
  if(phase==='finished'||phase==='bowling')return;
  phase='bowling';ballTimer=0;ball={x:245,y:390,r:5,hit:false};
  callout.textContent='READY';callout.classList.add('show');setTimeout(()=>callout.classList.remove('show'),450);
}

function updateBall(dt){
  ballTimer+=dt;
  const progress=Math.min(ballTimer/100,1);
  // The delivery travels diagonally across the perspective pitch and grows as it nears the batter.
  ball.x=245+progress*395;
  ball.y=390+progress*55;
  ball.r=5+progress*4;
  timingBar.style.width=Math.min(100,progress*100)+'%';
  if(ballTimer>108&&!ball.hit)resolveBall('miss');
}

function swing(){
  if(phase!=='bowling'||!ball||ball.hit)return;
  shotTimer=16;
  const progress=ballTimer/100;
  if(progress>=.7&&progress<=1.06){
    ball.hit=true;
    const distance=Math.abs(progress-.91);
    const timing=distance<.045?'PERFECT':distance<.105?'GOOD':'OK';
    hitBall(timing);
  }else{resolveBall('miss')}
}

function hitBall(timing){
  phase='shot';
  shake=selectedShot==='pull'?5:3;
  let runs;
  let choices;
  if(timing==='PERFECT'){
    choices=selectedShot==='defend'?[3,4,4,5]:selectedShot==='pull'?[6,6,4,5,3]:[6,6,5,4,3];
  }else if(timing==='GOOD'){
    choices=selectedShot==='defend'?[2,3,4,2]:selectedShot==='pull'?[4,6,3,5]:[3,4,4,5,2];
  }else{
    choices=selectedShot==='defend'?[0,1,1,2]:[0,1,2,2,3];
  }
  runs=choices[Math.floor(Math.random()*choices.length)];
  score+=runs;balls++;
  ensureAudio();
  playTone(runs===6?523.25:runs===4?392:runs>=1?329.63:196,.22,'triangle',.08);
  const runText=runs===6?'SIX':runs===5?'FIVE RUNS':runs===4?'FOUR':runs===3?'THREE':runs===2?'TWO':runs===1?'ONE':'DOT BALL';
  callout.textContent=timing+'! · '+runText;callout.className='callout show';
  burst(ball.x,ball.y,runs===6?35:runs>=4?22:runs>=1?14:8,runs===6?'#d9ff36':runs>=4?'#ffef75':'#9ddfb0');
  const isSix=runs===6;
  const isBoundary=runs>=4;
  // Always drive forward: boundaries fly, singles and doubles roll toward the field.
  ball={
    x:ball.x,
    y:ball.y,
    r:7,
    dx:runs>=4?(selectedShot==='pull'?6.2: selectedShot==='defend'?4.2:5.8):runs===3?4: runs===2?3.2:runs===1?2.4:1.8,
    dy:isSix?-18:isBoundary?-10:runs>=1?-3:-1,
    hit:true,
    isSix,
    runs
  };
  setTimeout(()=>{callout.classList.remove('show');finishBall()},isSix?950:750);
}

function resolveBall(kind){
  if(!ball||ball.hit)return;
  ball.hit=true;balls++;wickets++;ensureAudio();playTone(110,.35,'sawtooth',.05);callout.textContent=kind==='miss'?'OUT!':'OUT!';callout.className='callout show';shake=7;
  setTimeout(()=>{callout.classList.remove('show');finishBall()},850);
}

function finishBall(){
  phase='ready';ball=null;timingBar.style.width='0';updateScore();
  if(score>=target||balls>=30||wickets>=3) finishMatch();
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

stadium.addEventListener('pointercancel',()=>{swipeStart=null});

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

// Advance hit shots with the render loop so their arc stays smooth on every display.
function updateHitBall(dt){
  ball.x+=(ball.dx||0)*dt;
  ball.y+=(ball.dy||0)*dt;
  ball.dy=(ball.dy||0)+(ball.isSix?.23:.32)*dt;
  if(ball.y>510){ball.y=510;ball.dy*=-.35;}
  // Stop shots at the right boundary instead of disappearing backwards.
  const runLimit=ball.runs>=4?925:ball.runs===3?820:ball.runs===2?760:ball.runs===1?700:650;
  if(ball.x>runLimit){ball.x=runLimit;ball.dx*=.35;}
  if(ball.dx&&Math.abs(ball.dx)<.15)ball.dx=0;
  if(ball.x<120){ball.x=120;ball.dx=4;}
}

requestAnimationFrame(animate);
