/* Galaxy Defender — independent vanilla Canvas arcade game. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const canvas = $('gameCanvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const frame = $('gameFrame');
  const overlay = $('overlay');
  const inputs = { left:false, right:false, up:false, down:false, fire:false, drag:false, pointerX:0, pointerY:0 };
  const MIN_W = 320;
  let W = 900, H = 550, dpr = 1;
  let phase = 'menu', lastFrame = 0, time = 0, score = 0, best = 0, wave = 1, waveClock = 0;
  let spawnClock = 0, waveDuration = 18, kills = 0, combo = 0, comboTimer = 0;
  let enemies = [], shots = [], enemyShots = [], particles = [], pickups = [], stars = [], boss = null;
  let shake = 0, flash = 0, noticeClock = 0, heldForBoss = false;
  let ship = {x:0,y:0,r:17,shield:100,lives:3,power:1,powerTimer:0,invuln:0,fireClock:0};
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
  const rand = (min,max) => Math.random()*(max-min)+min;
  const pad = (n,length=6) => String(Math.floor(n)).padStart(length,'0');
  const safeStorage = {
    read() { try { return Math.max(0,Number(localStorage.getItem('galaxy-defender-best-v1')) || 0); } catch { return 0; } },
    write(value) { try { localStorage.setItem('galaxy-defender-best-v1',String(value)); } catch {} }
  };
  best = safeStorage.read();
  $('bestTop').textContent = pad(best);
  $('year').textContent = String(new Date().getFullYear());

  let audioContext = null, muted = false;
  function tone(freq=360,duration=.09,type='sine',volume=.05,slide=0) {
    if(muted || phase==='menu' || !('AudioContext' in window || 'webkitAudioContext' in window)) return;
    try {
      audioContext = audioContext || new (window.AudioContext || window.webkitAudioContext)();
      if(audioContext.state === 'suspended') audioContext.resume().catch(()=>{});
      const start = audioContext.currentTime;
      const osc = audioContext.createOscillator(), gain = audioContext.createGain();
      osc.type=type; osc.frequency.setValueAtTime(freq,start);
      if(slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40,freq+slide),start+duration);
      gain.gain.setValueAtTime(Math.max(.0001,volume),start);
      gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
      osc.connect(gain); gain.connect(audioContext.destination); osc.start(start); osc.stop(start+duration+.01);
    } catch {} // Sound is optional: gameplay must not depend on audio permissions.
  }
  function unlockAudio() { if(!muted && audioContext?.state==='suspended') audioContext.resume().catch(()=>{}); }
  $('soundToggle').addEventListener('click',()=>{
    muted=!muted;
    $('soundToggle').querySelector('.sound-icon').textContent=muted?'◖×':'◖))';
    $('soundToggle').setAttribute('aria-label',muted?'Unmute sound':'Mute sound');
    if(!muted){unlockAudio();tone(590,.12);}
  });
  $('fullscreenBtn').addEventListener('click',()=>{
    if(document.fullscreenElement){document.exitFullscreen?.().catch(()=>{});return;}
    (frame.requestFullscreen?.() || Promise.reject()).catch(()=>{announce('FULLSCREEN NOT AVAILABLE');});
  });

  function resize(){
    const rect=canvas.getBoundingClientRect();
    W=Math.max(MIN_W,rect.width||900); H=Math.max(300,rect.height||550);
    dpr=Math.min(2,window.devicePixelRatio||1);
    canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    if(!stars.length) makeStars();
    ship.x=clamp(ship.x||W*.5,ship.r+10,W-ship.r-10);
    ship.y=clamp(ship.y||H*.80, H*.24,H-ship.r-18);
  }
  function makeStars(){stars=Array.from({length:100},()=>({x:Math.random()*W,y:Math.random()*H,z:rand(.3,2.3),twinkle:rand(0,6.28)}));}
  window.addEventListener('resize',resize,{passive:true});resize();
  function announce(message,seconds=1.65){const n=$('gameAlert');n.textContent=message;n.classList.add('show');noticeClock=seconds;}
  function updateHud(){
    $('scoreDisplay').textContent=pad(score);
    $('bestTop').textContent=pad(Math.max(best,score));
    $('waveDisplay').textContent=String(wave).padStart(2,'0');
    $('shieldDisplay').textContent=`${Math.ceil(ship.shield)}%`;
    $('shieldBars').setAttribute('aria-label',`Shield ${Math.ceil(ship.shield)} percent`);
    [...$('shieldBars').children].forEach((el,i)=>{el.style.opacity=ship.shield>(i*20)?'1':'.14';});
    $('livesDisplay').textContent=Array.from({length:3},(_,i)=>i<ship.lives?'♥':'♡').join(' ');
    $('powerDisplay').textContent=`LVL ${String(ship.power).padStart(2,'0')}`;
    $('killsDisplay').textContent=pad(kills,3);
    $('missionState').textContent=phase==='playing'?'ENGAGED':phase==='paused'?'SUSPENDED':phase==='over'?'MISSION LOST':'AWAITING PILOT';
    $('pauseBtn').disabled=!(phase==='playing'||phase==='paused');
    $('pauseBtn').innerHTML=phase==='paused'?'▶ <span>RESUME</span>':'Ⅱ <span>PAUSE</span>';
    $('pauseBtn').setAttribute('aria-label',phase==='paused'?'Resume game':'Pause game');
    const inBoss=Boolean(boss&&boss.hp>0);
    $('bossHud').hidden=!inBoss;
    if(inBoss){const p=Math.ceil(100*boss.hp/boss.maxHp);$('bossFill').style.width=`${p}%`;$('bossPercent').textContent=`${p}%`;}
  }
  function showOverlay(title,copy,button,eyebrow,hint){
    $('overlayTitle').textContent=title;
    $('overlayCopy').textContent=copy;
    $('primaryAction').firstChild.textContent=button+' ';
    $('overlayEyebrow').textContent=eyebrow;
    $('overlayHint').textContent=hint||'WASD / ARROWS TO MOVE · SPACE TO FIRE';
    overlay.hidden=false;
  }
  function hideOverlay(){overlay.hidden=true;}
  function clearInput(){Object.keys(inputs).forEach(k=>{if(typeof inputs[k]==='boolean')inputs[k]=false;});document.querySelectorAll('.mobile-controls button').forEach(b=>b.classList.remove('is-pressed'));}
  function start(){
    unlockAudio();phase='playing';time=0;score=0;wave=1;waveClock=0;spawnClock=1;waveDuration=18;kills=0;combo=0;comboTimer=0;
    enemies=[];shots=[];enemyShots=[];particles=[];pickups=[];boss=null;heldForBoss=false;shake=0;flash=0;
    ship={x:W/2,y:H*.80,r:17,shield:100,lives:3,power:1,powerTimer:0,invuln:1.8,fireClock:0};
    makeStars();clearInput();hideOverlay();announce('WAVE 01 — DEFEND THE SECTOR',2);$('statusLine').textContent='HOSTILES DETECTED. WEAPONS HOT.';
    updateHud();tone(330,.15,'triangle',.045,450);
  }
  function pause(){if(phase!=='playing')return;phase='paused';clearInput();showOverlay('MISSION PAUSED','Your starfighter is holding position. The galaxy can wait... briefly.','RESUME MISSION','// SYSTEM ON HOLD','PRESS P OR ESC TO RESUME');updateHud();}
  function resume(){if(phase!=='paused')return;phase='playing';hideOverlay();lastFrame=performance.now();updateHud();}
  function gameOver(){
    phase='over';clearInput();
    if(score>best){best=Math.floor(score);safeStorage.write(best);}
    showOverlay('MISSION LOST',`Final score ${pad(score)} · Wave ${wave} · ${kills} enemies down. The galaxy needs you back, pilot.`,'TRY AGAIN','// TRANSMISSION INTERRUPTED','PRESS R TO RETRY');
    $('statusLine').textContent='SIGNAL LOST. AWAITING REDEPLOYMENT.';updateHud();tone(250,.42,'sawtooth',.06,-190);
  }
  $('primaryAction').addEventListener('click',()=>{if(phase==='paused')resume();else start();});
  $('pauseBtn').addEventListener('click',()=>{if(phase==='paused')resume();else pause();});
  const keys={ArrowLeft:'left',a:'left',A:'left',ArrowRight:'right',d:'right',D:'right',ArrowUp:'up',w:'up',W:'up',ArrowDown:'down',s:'down',S:'down',' ':'fire'};
  document.addEventListener('keydown',event=>{
    if(event.code==='Space'||Object.hasOwn(keys,event.key)||['Escape','KeyP','KeyR'].includes(event.code))event.preventDefault();
    if(event.repeat&&['Escape','KeyP','KeyR'].includes(event.code))return;
    if(event.code==='KeyP'||event.code==='Escape'){if(phase==='paused')resume();else if(phase==='playing')pause();return;}
    if(event.code==='KeyR'){start();return;}
    const key=keys[event.key];if(key){inputs[key]=true; if(phase==='menu'&&event.code==='Space')start();}
  });
  document.addEventListener('keyup',event=>{const key=keys[event.key];if(key)inputs[key]=false;});
  window.addEventListener('blur',()=>{if(phase==='playing')pause();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&phase==='playing')pause();});
  window.addEventListener('contextmenu',e=>{if(frame.contains(e.target))e.preventDefault();});

  function bindHold(id,key){
    const btn=$(id);
    btn.addEventListener('pointerdown',e=>{e.preventDefault();btn.setPointerCapture?.(e.pointerId);inputs[key]=true;btn.classList.add('is-pressed');if(phase==='menu')start();inputs[key]=true;});
    function release(e){if(e)e.preventDefault();inputs[key]=false;btn.classList.remove('is-pressed');}
    btn.addEventListener('pointerup',release);btn.addEventListener('pointercancel',release);btn.addEventListener('lostpointercapture',release);
  }
  bindHold('leftBtn','left');bindHold('rightBtn','right');bindHold('fireBtn','fire');
  canvas.addEventListener('pointerdown',e=>{
    if(phase!=='playing')return;
    if(e.pointerType==='mouse')return;
    e.preventDefault();canvas.setPointerCapture?.(e.pointerId);inputs.drag=true;setDrag(e);
  });
  canvas.addEventListener('pointermove',e=>{if(inputs.drag&&e.pointerType!=='mouse'){e.preventDefault();setDrag(e);}});
  ['pointerup','pointercancel','lostpointercapture'].forEach(ev=>canvas.addEventListener(ev,()=>{inputs.drag=false;}));
  function setDrag(e){const rect=canvas.getBoundingClientRect();inputs.pointerX=clamp(e.clientX-rect.left,20,W-20);inputs.pointerY=clamp(e.clientY-rect.top,H*.2,H-22);}

  function particle(x,y,color,n=9,force=90){
    if(reducedMotion)n=Math.ceil(n*.45);
    for(let i=0;i<n;i++){const a=rand(0,Math.PI*2),v=rand(force*.2,force);particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:rand(.25,.65),max:.65,color,size:rand(1.4,3.4)});}
    if(particles.length>210)particles.splice(0,particles.length-210);
  }
  function fire(){
    if(phase!=='playing'||ship.fireClock>0)return;
    const multi=ship.power>=3?[-14,0,14]:ship.power===2?[-9,9]:[0];
    multi.forEach((dx,i)=>shots.push({x:ship.x+dx,y:ship.y-21,vx:dx*.9,vy:-780,r:4,damage:ship.power>=4?2:1,life:1.5}));
    ship.fireClock=ship.power>=4?.115:ship.power>=2?.16:.21;
    tone(540,.065,'sawtooth',.014,320);
    if(shots.length>125)shots.splice(0,shots.length-125);
  }
  function addEnemy(type='scout'){
    const heavy=type==='tank',zig=type==='zig',size=heavy?25:zig?18:16;
    enemies.push({type,x:rand(size+20,W-size-20),y:-size-20,r:size,hp:heavy?4:zig?2:1,maxHp:heavy?4:zig?2:1,speed:(heavy?75:zig?120:155)+wave*8,phase:rand(0,6.28),age:0,shootTimer:rand(1.1,3.4),reward:heavy?150:zig?100:60});
  }
  function addBoss(){
    heldForBoss=true;
    const maxHp=34+wave*11;
    boss={x:W*.5,y:-90,targetY:H*.19,r:60,hp:maxHp,maxHp,age:0,shootTimer:.75,dir:1};
    announce('⚠ BOSS INCOMING — DREADNOUGHT',2.3);
    tone(175,.45,'sawtooth',.045,65);
  }
  function nextWave(){
    wave++;waveClock=0;waveDuration=Math.max(13.5,18-wave*.25);spawnClock=.75;heldForBoss=false;
    if(wave%4===0)addBoss();else announce(`WAVE ${String(wave).padStart(2,'0')} — HOLD THE LINE`,1.7);
    ship.shield=clamp(ship.shield+14,0,100);
  }
  function enemyShot(x,y,dx=0,dy=260){enemyShots.push({x,y,vx:dx,vy:dy,r:5,life:4});}
  function drop(x,y,guarantee=false){
    if(!guarantee&&Math.random()>.18)return;
    const r=Math.random(),kind=r<.43?'heal':r<.85?'power':'life';
    pickups.push({x,y,kind,r:14,age:0});
  }
  function hitEnemy(enemy,damage){
    enemy.hp-=damage;particle(enemy.x,enemy.y,'#99f5ff',2,42);
    if(enemy.hp>0)return false;
    score+=enemy.reward*(1+Math.min(4,Math.floor(combo/6)));combo++;comboTimer=3.2;kills++;
    particle(enemy.x,enemy.y,enemy.type==='tank'?'#a88bff':'#ff88cb',enemy.type==='tank'?23:12,140);
    shake=Math.max(shake,4);tone(160,.1,'triangle',.033,-90);
    drop(enemy.x,enemy.y);
    return true;
  }
  function damageShip(amount){
    if(ship.invuln>0||phase!=='playing')return;
    ship.shield-=amount;ship.invuln=1.1;shake=10;flash=.2;combo=0;
    particle(ship.x,ship.y,'#63ecff',17,170);tone(110,.25,'sawtooth',.065,-70);
    if(ship.shield>0){announce('SHIELD HIT',.8);return;}
    ship.lives--;ship.shield=100;ship.power=Math.max(1,ship.power-1);ship.invuln=2.4;
    if(ship.lives<=0){particle(ship.x,ship.y,'#ff5e9a',42,230);gameOver();}
    else announce('SHIP LOST — RESPAWNING',1.25);
  }
  function intersects(a,b){const dx=a.x-b.x,dy=a.y-b.y,r=a.r+b.r;return dx*dx+dy*dy<r*r;}
  function update(dt){
    time+=dt;waveClock+=dt;ship.fireClock=Math.max(0,ship.fireClock-dt);ship.invuln=Math.max(0,ship.invuln-dt);ship.powerTimer=Math.max(0,ship.powerTimer-dt);
    if(comboTimer>0)comboTimer-=dt;else combo=0;
    if(noticeClock>0){noticeClock-=dt;if(noticeClock<=0)$('gameAlert').classList.remove('show');}
    const speed=390;
    if(inputs.drag){ship.x+=(inputs.pointerX-ship.x)*Math.min(1,dt*13);ship.y+=(inputs.pointerY-ship.y)*Math.min(1,dt*13);}else{
      ship.x+=((inputs.right?1:0)-(inputs.left?1:0))*speed*dt;
      ship.y+=((inputs.down?1:0)-(inputs.up?1:0))*speed*dt;
    }
    ship.x=clamp(ship.x,ship.r+12,W-ship.r-12);ship.y=clamp(ship.y,H*.22,H-ship.r-16);
    if(inputs.fire||inputs.drag)fire();
    stars.forEach(st=>{st.y+=(38+st.z*105+Math.min(35,wave*4))*dt;if(st.y>H+5){st.y=-5;st.x=Math.random()*W;}});
    if(boss){
      boss.age+=dt;boss.y+=(boss.targetY-boss.y)*Math.min(1,dt*2);
      boss.x=W/2+Math.sin(boss.age*.85)*Math.min(W*.27,190);
      boss.shootTimer-=dt;
      if(boss.shootTimer<=0){
        const spread=wave>7?[-125,-65,0,65,125]:[-95,0,95];
        spread.forEach(v=>enemyShot(boss.x,boss.y+35,v,230+wave*5));
        boss.shootTimer=Math.max(.42,1-wave*.023);tone(155,.1,'square',.015,-65);
      }
      if(intersects(ship,boss))damageShip(45);
    }else{
      spawnClock-=dt;
      if(spawnClock<=0){
        const type=Math.random()<Math.min(.22,wave*.025)?'tank':Math.random()<.34?'zig':'scout';
        addEnemy(type);
        spawnClock=Math.max(.40,1.12-wave*.057)*rand(.72,1.24);
      }
      if(waveClock>=waveDuration){nextWave();}
    }
    enemies.forEach(enemy=>{
      enemy.age+=dt;enemy.y+=enemy.speed*dt;
      if(enemy.type==='zig')enemy.x+=Math.cos(enemy.age*3+enemy.phase)*75*dt;
      else if(enemy.type==='tank')enemy.x+=Math.sin(enemy.age*1.4+enemy.phase)*22*dt;
      enemy.x=clamp(enemy.x,enemy.r+5,W-enemy.r-5);
      enemy.shootTimer-=dt;
      if(enemy.shootTimer<=0&&enemy.y>40&&enemy.y<H*.8&&Math.random()<.48){enemyShot(enemy.x,enemy.y,rand(-40,40),220+wave*6);enemy.shootTimer=rand(2.2,3.8);}
      if(intersects(ship,enemy)){enemy.hp=0;damageShip(enemy.type==='tank'?43:30);particle(enemy.x,enemy.y,'#ff78b6',14,100);}
    });
    enemies=enemies.filter(enemy=>enemy.hp>0&&enemy.y<H+enemy.r+25);
    shots.forEach(shot=>{
      shot.x+=shot.vx*dt;shot.y+=shot.vy*dt;shot.life-=dt;
      for(const enemy of enemies){if(enemy.hp>0&&intersects(shot,enemy)){shot.life=0;hitEnemy(enemy,shot.damage);break;}}
      if(shot.life>0&&boss&&intersects(shot,boss)){
        shot.life=0;boss.hp-=shot.damage;particle(shot.x,shot.y,'#ffd7fc',2,35);
        if(boss.hp<=0){
          score+=2000+wave*250;kills++;particle(boss.x,boss.y,'#b998ff',64,250);drop(boss.x,boss.y,true);tone(680,.45,'sawtooth',.055,-510);
          boss=null;enemies=[];enemyShots=[];ship.shield=clamp(ship.shield+35,0,100);announce('DREADNOUGHT DESTROYED +2000',2.4);
          waveClock=waveDuration-1;
        }
      }
    });
    shots=shots.filter(shot=>shot.life>0&&shot.y>-20&&shot.x>-20&&shot.x<W+20);
    enemyShots.forEach(shot=>{shot.x+=shot.vx*dt;shot.y+=shot.vy*dt;shot.life-=dt;if(intersects(shot,ship)){shot.life=0;damageShip(24);}});
    enemyShots=enemyShots.filter(shot=>shot.life>0&&shot.y<H+15&&shot.x>-20&&shot.x<W+20);
    pickups.forEach(p=>{
      p.age+=dt;p.y+=100*dt;
      if(intersects(p,ship)){
        p.age=100;
        if(p.kind==='heal'){ship.shield=clamp(ship.shield+40,0,100);announce('SHIELD RESTORED +40',1.3);}
        else if(p.kind==='power'){ship.power=Math.min(4,ship.power+1);announce(`FIREPOWER UPGRADED — LVL ${ship.power}`,1.4);}
        else{ship.lives=Math.min(3,ship.lives+1);announce('EXTRA LIFE ACQUIRED',1.4);}
        score+=100;tone(580,.2,'triangle',.05,330);
      }
    });
    pickups=pickups.filter(p=>p.y<H+25&&p.age<100);
    particles.forEach(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;p.vx*=Math.max(0,1-dt*2);p.vy*=Math.max(0,1-dt*2);});
    particles=particles.filter(p=>p.life>0);
    shake=Math.max(0,shake-dt*24);flash=Math.max(0,flash-dt);
    updateHud();
  }
  function drawShip(x,y,scale=1){
    ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
    const lean=inputs.left?-.12:inputs.right?.12:0;ctx.rotate(lean);
    if(ship.invuln>0&&Math.floor(time*12)%2===0){ctx.globalAlpha=.48;}
    const flame=12+Math.sin(time*28)*7;
    ctx.shadowBlur=18;ctx.shadowColor='#3afff2';ctx.fillStyle='#31dcca';
    ctx.beginPath();ctx.moveTo(-8,17);ctx.lineTo(-6,17+flame);ctx.lineTo(0,20+flame*1.15);ctx.lineTo(6,17+flame);ctx.lineTo(8,17);ctx.closePath();ctx.fill();
    ctx.shadowBlur=14;ctx.shadowColor='#6deeff';
    ctx.fillStyle='#253b67';ctx.strokeStyle='#73f6f4';ctx.lineWidth=2.4;
    ctx.beginPath();ctx.moveTo(0,-26);ctx.lineTo(11,-5);ctx.lineTo(24,10);ctx.lineTo(23,18);ctx.lineTo(7,12);ctx.lineTo(0,18);ctx.lineTo(-7,12);ctx.lineTo(-23,18);ctx.lineTo(-24,10);ctx.lineTo(-11,-5);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle='#c1faff';ctx.beginPath();ctx.moveTo(0,-17);ctx.lineTo(6,4);ctx.lineTo(0,10);ctx.lineTo(-6,4);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#70dbff';ctx.beginPath();ctx.moveTo(-16,7);ctx.lineTo(-24,12);ctx.moveTo(16,7);ctx.lineTo(24,12);ctx.stroke();
    if(ship.invuln>0){ctx.globalAlpha=.55;ctx.beginPath();ctx.arc(0,0,30+Math.sin(time*7)*2,0,Math.PI*2);ctx.strokeStyle='#55f6e5';ctx.lineWidth=2;ctx.stroke();}
    ctx.restore();
  }
  function drawEnemy(e){
    ctx.save();ctx.translate(e.x,e.y);
    const zig=e.type==='zig',heavy=e.type==='tank';
    ctx.shadowBlur=16;ctx.shadowColor=heavy?'#ad84ff':'#ff71ae';
    ctx.fillStyle=heavy?'#3d2a65':'#54274c';ctx.strokeStyle=heavy?'#ac86ff':'#ff77b4';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(0,e.r*.8);ctx.lineTo(e.r*.62,-e.r*.62);ctx.lineTo(e.r,-e.r*.6);ctx.lineTo(e.r*.83,e.r*.33);ctx.lineTo(0,e.r*.12);ctx.lineTo(-e.r*.83,e.r*.33);ctx.lineTo(-e.r,-e.r*.6);ctx.lineTo(-e.r*.62,-e.r*.62);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle=zig?'#ffe3fa':'#fd87bb';ctx.fillRect(-4,-2,8,6);
    if(heavy){ctx.strokeStyle='#d3acff';ctx.beginPath();ctx.moveTo(-12,-8);ctx.lineTo(0,0);ctx.lineTo(12,-8);ctx.stroke();}
    ctx.restore();
  }
  function drawBoss(){if(!boss)return;const b=boss;ctx.save();ctx.translate(b.x,b.y);
    ctx.shadowBlur=30;ctx.shadowColor='#c17cff';ctx.fillStyle='#372657';ctx.strokeStyle='#ce96ff';ctx.lineWidth=3;
    ctx.beginPath();ctx.moveTo(-b.r,-25);ctx.lineTo(-b.r*.6,12);ctx.lineTo(-26,18);ctx.lineTo(0,40);ctx.lineTo(26,18);ctx.lineTo(b.r*.6,12);ctx.lineTo(b.r,-25);ctx.lineTo(34,-17);ctx.lineTo(0,-38);ctx.lineTo(-34,-17);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle='#ff72b6';ctx.shadowColor='#ff72b6';ctx.beginPath();ctx.ellipse(0,0,17,11,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#7c4eae';ctx.fillRect(-55,-14,22,14);ctx.fillRect(33,-14,22,14);
    ctx.restore();}
  function drawBackground(t){
    const bg=ctx.createLinearGradient(0,0,W,H);bg.addColorStop(0,'#070c21');bg.addColorStop(.5,'#14193a');bg.addColorStop(1,'#070b19');ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
    let fog=ctx.createRadialGradient(W*.52,H*.40,20,W*.52,H*.42,W*.55);fog.addColorStop(0,'#553b9140');fog.addColorStop(.4,'#2552782c');fog.addColorStop(1,'#090b1c00');ctx.fillStyle=fog;ctx.fillRect(0,0,W,H);
    // Two distant planets and perspective grid create a feeling of depth.
    ctx.save();ctx.globalAlpha=.6;ctx.beginPath();ctx.arc(W*.84,H*.29,Math.min(W,H)*.13,0,Math.PI*2);ctx.fillStyle='#283161';ctx.fill();ctx.strokeStyle='#5b75b766';ctx.lineWidth=2;ctx.stroke();ctx.beginPath();ctx.arc(W*.84-10,H*.29-9,Math.min(W,H)*.13,2.8,5.4);ctx.strokeStyle='#b091f858';ctx.lineWidth=7;ctx.stroke();ctx.restore();
    ctx.strokeStyle='#5a6b9722';ctx.lineWidth=1;ctx.beginPath();for(let i=0;i<8;i++){const x=W*i/7;ctx.moveTo(W*.5,H*.50);ctx.lineTo(x,H);}for(let i=0;i<7;i++){const y=H*(.58+i*i*.009);ctx.moveTo(0,y);ctx.lineTo(W,y);}ctx.stroke();
    stars.forEach(st=>{const alpha=.26+st.z*.23+Math.sin(t*2+st.twinkle)*.12;ctx.fillStyle=`rgba(202,237,255,${clamp(alpha,.1,.95)})`;ctx.fillRect(st.x,st.y,st.z>1.6?2:1,st.z*1.9);});
  }
  function draw(t){
    ctx.save();drawBackground(t);
    if(shake>0&&!reducedMotion)ctx.translate(rand(-shake,shake),rand(-shake,shake));
    for(const shot of shots){ctx.strokeStyle='#68fff0';ctx.shadowBlur=15;ctx.shadowColor='#68fff0';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(shot.x,shot.y+12);ctx.lineTo(shot.x,shot.y-12);ctx.stroke();}
    ctx.shadowBlur=0;
    for(const shot of enemyShots){ctx.fillStyle='#ff6db5';ctx.shadowBlur=12;ctx.shadowColor='#ff6db5';ctx.beginPath();ctx.arc(shot.x,shot.y,shot.r,0,Math.PI*2);ctx.fill();}ctx.shadowBlur=0;
    for(const enemy of enemies)drawEnemy(enemy);drawBoss();
    for(const p of pickups){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(time*2);ctx.shadowBlur=18;const color=p.kind==='heal'?'#73ffb2':p.kind==='power'?'#62e9fa':'#c5a1ff';ctx.shadowColor=color;ctx.strokeStyle=color;ctx.fillStyle='#142a42';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(0,-14);ctx.lineTo(14,0);ctx.lineTo(0,14);ctx.lineTo(-14,0);ctx.closePath();ctx.fill();ctx.stroke();ctx.rotate(-time*2);ctx.fillStyle=color;ctx.font='bold 17px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(p.kind==='heal'?'+':p.kind==='power'?'⚡':'♥',0,0);ctx.restore();}
    if(phase!=='over')drawShip(ship.x,ship.y);
    for(const p of particles){ctx.globalAlpha=clamp(p.life/p.max,0,1);ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,p.size,p.size);}ctx.globalAlpha=1;
    if(flash>0){ctx.fillStyle=`rgba(255,66,111,${flash*.65})`;ctx.fillRect(0,0,W,H);}
    ctx.restore();
  }
  function tick(now){
    if(!lastFrame)lastFrame=now;
    const dt=clamp((now-lastFrame)/1000,0,.035);lastFrame=now;
    if(phase==='playing')update(dt);
    else if(phase==='menu'){time+=dt*.25;stars.forEach(st=>{st.y+=st.z*13*dt;if(st.y>H)st.y=0;});}
    draw(time);
    requestAnimationFrame(tick);
  }
  updateHud();requestAnimationFrame(tick);
})();
