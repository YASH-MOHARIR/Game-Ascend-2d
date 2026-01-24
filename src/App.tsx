import { useEffect, useRef, useState, useCallback } from 'react';
import * as Tone from 'tone';

// Types
interface Skin { name: string; hue: number; }
interface Particle { x: number; y: number; vx?: number; vy?: number; size: number; life: number; color: string; type: string; }
interface FallingPiece { x: number; y: number; width: number; color: string; vy: number; vr: number; rot: number; }
interface AmbientParticle { x: number; y: number; size: number; speed: number; opacity: number; opacitySpeed: number; wobble: number; }
interface StackBlock { x: number; width: number; }
interface MovingBlock { x: number; width: number; dir: number; floatY: number; }
interface LeaderboardEntry { name: string; score: number; date: number; }

interface GameState {
  running: boolean; over: boolean; stack: StackBlock[]; moving: MovingBlock | null;
  speed: number; baseWidth: number; barHeight: number; gap: number; baseHue: number;
  particles: Particle[]; falling: FallingPiece[]; ambient: AmbientParticle[];
  scroll: number; targetScroll: number; shake: number; zoom: number; targetZoom: number; combo: number; glowPulse: number;
  canvasW: number; canvasH: number;
}

// Audio
const Audio = {
  ready: false, synth: null as Tone.Synth | null, membrane: null as Tone.MembraneSynth | null,
  async init() {
    if (this.ready) return;
    try {
      await Tone.start();
      this.synth = new Tone.Synth({ envelope: { attack: 0.01, decay: 0.3, sustain: 0.1, release: 0.4 } }).toDestination();
      this.membrane = new Tone.MembraneSynth().toDestination();
      this.ready = true;
    } catch(e) {}
  },
  perfect(c: number) { try { this.ready && this.synth?.triggerAttackRelease(523 + Math.min(c * 80, 400), '16n'); } catch(e) {} },
  slice() { try { this.ready && this.membrane?.triggerAttackRelease('G2', '8n'); } catch(e) {} },
  over() { try { this.ready && this.membrane?.triggerAttackRelease('C2', '4n'); } catch(e) {} },
  start() { try { this.ready && this.synth?.triggerAttackRelease('E5', '16n'); } catch(e) {} }
};

// Game state
const G: GameState = {
  running: false, over: false, stack: [], moving: null,
  speed: 3, baseWidth: 150, barHeight: 24, gap: 0, baseHue: 15,
  particles: [], falling: [], ambient: [],
  scroll: 0, targetScroll: 0, shake: 0, zoom: 1, targetZoom: 1, combo: 0, glowPulse: 0,
  canvasW: window.innerWidth, canvasH: window.innerHeight
};

// Themes
const skins: Skin[] = [
  { name: 'Sunset', hue: 15 }, { name: 'Ocean', hue: 200 }, { name: 'Forest', hue: 140 },
  { name: 'Lavender', hue: 270 }, { name: 'Rose', hue: 340 }, { name: 'Golden', hue: 45 },
  { name: 'Mint', hue: 160 }, { name: 'Coral', hue: 10 }, { name: 'Sky', hue: 190 },
  { name: 'Peach', hue: 25 }, { name: 'Lilac', hue: 290 }, { name: 'Teal', hue: 175 },
  { name: 'Berry', hue: 320 }, { name: 'Sage', hue: 120 }, { name: 'Apricot', hue: 35 },
  { name: 'Arctic', hue: 210 }
];

const getPastelColor = (i: number, hue: number): string => `hsl(${(hue + i * 6) % 360}, 55%, 72%)`;

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [started, setStarted] = useState(false);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [showPerfect, setShowPerfect] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [screenPulse, setScreenPulse] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [selectedSkin, setSelectedSkin] = useState(() => Math.floor(Math.random() * 16));
  const [playerName, setPlayerName] = useState('');
  const [nameSubmitted, setNameSubmitted] = useState(false);

  // Load leaderboard on mount
  useEffect(() => {
    const saved = localStorage.getItem('ascend_leaderboard');
    if (saved) {
      try { setLeaderboard(JSON.parse(saved)); } catch(e) {}
    }
  }, []);

  // Save leaderboard whenever it changes
  useEffect(() => {
    localStorage.setItem('ascend_leaderboard', JSON.stringify(leaderboard));
  }, [leaderboard]);

  const resetGame = useCallback(() => {
    const w = window.innerWidth, h = window.innerHeight;
    G.canvasW = w; G.canvasH = h;
    Object.assign(G, {
      running: true, over: false, baseHue: skins[selectedSkin].hue,
      speed: 3, scroll: 0, targetScroll: 0, shake: 0, zoom: 1, targetZoom: 1,
      combo: 0, glowPulse: 0, particles: [], falling: [],
      stack: [{ x: w / 2, width: G.baseWidth }],
      moving: { x: 50, width: G.baseWidth, dir: 1, floatY: 50 },
      ambient: Array.from({ length: 30 }, () => ({
        x: Math.random() * w, y: Math.random() * h,
        size: 2 + Math.random() * 4, speed: 0.2 + Math.random() * 0.3,
        opacity: 0.2 + Math.random() * 0.4, opacitySpeed: (Math.random()-0.5)*0.01, wobble: Math.random() * Math.PI * 2
      }))
    });
    Audio.init().then(() => Audio.start());
  }, [selectedSkin]);

  const handleStart = useCallback(async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (showSettings) return;
    await Audio.init();
    G.baseHue = skins[selectedSkin].hue;
    setStarted(true); setGameOver(false); setScore(0); setCombo(0); setNameSubmitted(false); setPlayerName('');
    resetGame();
  }, [showSettings, selectedSkin, resetGame]);

  const updateLeaderboard = useCallback((finalScore: number) => {
    // Only preliminary add, name comes later. But if we want to show it immediately...
    // Actually, we'll wait for the name input if the score is good enough.
    // For now, let's just trigger the Game Over state.
  }, []);

  const submitName = () => {
    if (!playerName.trim()) return;
    setLeaderboard(prev => {
      const newEntry = { name: playerName.trim().substring(0, 10), score, date: Date.now() };
      const next = [...prev, newEntry].sort((a, b) => b.score - a.score).slice(0, 50); // Keep top 50
      return next;
    });
    setNameSubmitted(true);
  };

  const handleTap = useCallback(async () => {
    if (showSettings || !started || gameOver) return;
    
    if (!G.moving || G.over) return;
    
    const w = G.canvasW, h = G.canvasH;
    const prev = G.stack[G.stack.length - 1], m = G.moving;
    
    // Snap forgiveness (3px)
    if (Math.abs(m.x - prev.x) <= 3) {
      m.x = prev.x;
    }
    
    const frozenX = m.x;
    const mL = frozenX - m.width/2, mR = frozenX + m.width/2;
    const pL = prev.x - prev.width/2, pR = prev.x + prev.width/2;
    const oL = Math.max(mL, pL), oR = Math.min(mR, pR);
    const overlap = oR - oL;
    const y = h - 100 - G.stack.length * (G.barHeight + G.gap) + G.scroll;
    
    if (overlap <= 0) {
      G.falling.push({ x: frozenX, y, width: m.width, color: getPastelColor(G.stack.length, G.baseHue), vy: 0, vr: (Math.random()-0.5)*0.2, rot: 0 });
      G.moving = null; G.shake = 20; G.over = true;
      G.targetZoom = Math.max(0.35, (h * 0.6) / (G.stack.length * (G.barHeight + G.gap) || 1));
      Audio.over();
      // Only set game over here, don't auto-add to leaderboard yet
      setGameOver(true);
      return;
    }
    
    const delta = Math.abs(frozenX - prev.x);
    if (delta < 8) {
      G.combo++; G.glowPulse = 1;
      setCombo(G.combo); setBestCombo(b => Math.max(b, G.combo));
      setShowPerfect(true); setTimeout(() => setShowPerfect(false), 600);
      let newW = prev.width;
      if (G.combo >= 4) { newW = Math.min(prev.width + 8, G.baseWidth); setScreenPulse(true); setTimeout(() => setScreenPulse(false), 200); }
      G.stack.push({ x: prev.x, width: newW });
      const color = getPastelColor(G.stack.length, G.baseHue);
      for (let i = 0; i < Math.min(15 + G.combo*4, 40); i++) {
        const ang = (i/40) * Math.PI * 2, spd = 3 + Math.random()*3;
        G.particles.push({ x: prev.x, y, vx: Math.cos(ang)*spd, vy: Math.sin(ang)*spd - 3, size: 3 + Math.random()*3, life: 1, color: G.combo >= 4 ? '#fff' : color, type: 'sparkle' });
      }
      if (G.combo >= 4) G.particles.push({ x: prev.x, y: y + G.barHeight/2, size: 10, life: 1, type: 'ring', color: `hsla(${G.baseHue}, 100%, 75%, 0.6)` });
      Audio.perfect(G.combo);
    } else {
      G.combo = 0; setCombo(0);
      G.stack.push({ x: prev.x + (frozenX - prev.x) / 2, width: overlap });
      const cutW = m.width - overlap, cutX = frozenX > prev.x ? oR + cutW/2 : oL - cutW/2;
      G.falling.push({ x: cutX, y, width: cutW, color: getPastelColor(G.stack.length, G.baseHue), vy: 0, vr: frozenX > prev.x ? 0.12 : -0.12, rot: 0 });
      Audio.slice();
    }
    
    setScore(G.stack.length - 1);
    G.speed = 3 + (G.stack.length - 1) * 0.1;
    const stackH = G.stack.length * (G.barHeight + G.gap);
    if (stackH > h - 200) G.targetScroll = stackH - (h - 200);
    const last = G.stack[G.stack.length - 1];
    const dir = G.stack.length % 2 === 0 ? 1 : -1;
    G.moving = { x: dir === 1 ? 50 : w - 50, width: last.width, dir, floatY: 50 };
  }, [started, gameOver, resetGame, showSettings]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    // Gradient Cache
    let cachedGrad: CanvasGradient | null = null;
    let cachedW = 0, cachedH = 0, cachedHue = -1;

    const updateGradient = (w: number, h: number, hue: number) => {
      if (w === cachedW && h === cachedH && hue === cachedHue && cachedGrad) return cachedGrad;
      const g = ctx.createLinearGradient(0, 0, w * 0.5, h);
      g.addColorStop(0, `hsl(${hue}, 40%, 85%)`);
      g.addColorStop(0.5, `hsl(${(hue + 30) % 360}, 45%, 82%)`);
      g.addColorStop(1, `hsl(${(hue + 60) % 360}, 40%, 80%)`);
      cachedGrad = g; cachedW = w; cachedH = h; cachedHue = hue;
      return g;
    };

    // Helper functions moved out of loop
    const drawBar = (x: number, y: number, bw: number, i: number, baseHue: number) => { 
        ctx.fillStyle = `hsl(${(baseHue + i * 6) % 360}, 55%, 72%)`; 
        ctx.fillRect(x - bw/2, y, bw, G.barHeight); 
    };

    // Resize handler
    const handleResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = w;
      canvas.height = h;
      G.canvasW = w;
      G.canvasH = h;
      if (G.stack.length === 0) G.stack.push({ x: w/2, width: G.baseWidth });
      else if (G.stack.length === 1 && !G.running) G.stack[0].x = w/2;
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    
    const loop = () => {
      try {
        const w = G.canvasW, h = G.canvasH;
        // Ensure canvas matches internal state if something got desynced or on first run
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }

        ctx.fillStyle = updateGradient(w, h, G.baseHue || 15);
        ctx.fillRect(0, 0, w, h);
        
        if (G.running) {
          if (G.moving && !G.over) {
            G.moving.x += G.speed * G.moving.dir;
            if (G.moving.x + G.moving.width/2 > w - 30) G.moving.dir = -1;
            if (G.moving.x - G.moving.width/2 < 30) G.moving.dir = 1;
            if (G.moving.floatY > 8) G.moving.floatY -= 2.5;
          }
          
          G.scroll += (G.targetScroll - G.scroll) * 0.06;
          G.zoom += (G.targetZoom - G.zoom) * 0.025;
          G.glowPulse *= 0.92;
          
          let sx = 0, sy = 0;
          if (G.shake > 0) { sx = (Math.random() - 0.5) * G.shake; sy = (Math.random() - 0.5) * G.shake; G.shake *= 0.88; }
          
          ctx.save();
          ctx.translate(sx, sy);
          if (G.zoom < 1) { ctx.translate(w/2, h); ctx.scale(G.zoom, G.zoom); ctx.translate(-w/2, -h); }
          
          for (const p of G.ambient) {
            p.y -= p.speed; p.wobble += 0.02; p.x += Math.sin(p.wobble) * 0.3;
            // Pulse opacity
            p.opacity += p.opacitySpeed;
            if (p.opacity > 0.6 || p.opacity < 0.2) p.opacitySpeed *= -1;
            
            if (p.y < -10) { p.y = h + 10; p.x = Math.random() * w; }
            ctx.globalAlpha = p.opacity * 0.5;
            ctx.fillStyle = '#fff';
            ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
          }
          ctx.globalAlpha = 1;
          
          // Hoisted calculation
          const getBaseY = h - 100 + G.scroll;

          for (let i = 0; i < G.stack.length; i++) { 
              const b = G.stack[i];
              const y = getBaseY - i * (G.barHeight + G.gap); 
              if (y > h + 50 || y < -G.barHeight - 50) continue; 
              drawBar(b.x, y, b.width, i, G.baseHue); 
          }
          if (G.moving) { 
              const y = getBaseY - G.stack.length * (G.barHeight + G.gap) - G.moving.floatY; 
              drawBar(G.moving.x, y, G.moving.width, G.stack.length, G.baseHue);
              if (!G.over) { 
                  ctx.strokeStyle = `hsla(${G.baseHue}, 30%, 60%, 0.25)`; ctx.lineWidth = 1; 
                  ctx.setLineDash([6, 6]); ctx.beginPath(); 
                  ctx.moveTo(G.moving.x, y + G.barHeight); ctx.lineTo(G.moving.x, h); ctx.stroke(); 
                  ctx.setLineDash([]); 
              }
          }
          
          for (let i = G.falling.length - 1; i >= 0; i--) { const p = G.falling[i]; p.vy += 0.6; p.y += p.vy; p.rot += p.vr; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = Math.max(0, 1 - p.vy/25); ctx.fillStyle = p.color; ctx.fillRect(-p.width/2, -G.barHeight/2, p.width, G.barHeight); ctx.restore(); if (p.y > h + 150) G.falling.splice(i, 1); }
          
          for (let i = G.particles.length - 1; i >= 0; i--) { const p = G.particles[i];
            if (p.type === 'ring') { p.size += 8; p.life -= 0.04; ctx.globalAlpha = p.life * 0.5; ctx.strokeStyle = p.color; ctx.lineWidth = 3 * p.life; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.stroke(); }
            else { p.x += p.vx || 0; p.y += p.vy || 0; if (p.vy !== undefined) p.vy += 0.12; p.life -= 0.02; ctx.globalAlpha = p.life; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2); ctx.fill(); }
            if (p.life <= 0) G.particles.splice(i, 1);
          }
          ctx.globalAlpha = 1; ctx.restore();
        }
      } catch(e) { console.error('Loop:', e); }
      requestAnimationFrame(loop);
    };
    loop();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.code === 'Space') { e.preventDefault(); handleTap(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleTap]);

  const highScore = leaderboard.length > 0 ? leaderboard[0].score : 0;
  const isNewRecord = score > highScore && score > 0;
  const canEnterName = score > 0 && !nameSubmitted && (leaderboard.length < 50 || score > leaderboard[leaderboard.length - 1].score);

  return (
    <div className={`w-full h-screen select-none touch-none relative overflow-hidden transition-transform duration-150 ${screenPulse ? 'scale-[1.02]' : ''}`} onPointerDown={handleTap}>
      <canvas ref={canvasRef} className="absolute inset-0 block" />
      
      {started && !gameOver && (
        <button onClick={e => { e.stopPropagation(); setShowSettings(true); }} className="absolute top-4 right-4 z-30 w-10 h-10 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center hover:bg-white/30 transition-colors">
          <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
        </button>
      )}
      
      {showSettings && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setShowSettings(false)}>
          <div className="bg-white/95 rounded-3xl p-6 mx-4 max-w-sm w-full shadow-2xl" onClick={e => e.stopPropagation()}>
            <h2 className="text-2xl font-bold text-gray-800 mb-4 text-center">Settings</h2>
            <h3 className="text-sm font-semibold text-gray-600 mb-3 uppercase tracking-wide">Color Theme</h3>
            <div className="grid grid-cols-4 gap-2 mb-6 max-h-48 overflow-y-auto">
              {skins.map((skin, i) => (
                <button key={i} onClick={() => setSelectedSkin(i)} className={`p-2 rounded-xl transition-all ${selectedSkin === i ? 'ring-2 ring-offset-2 ring-gray-800 scale-105' : ''}`} style={{ background: `linear-gradient(135deg, hsl(${skin.hue}, 55%, 72%), hsl(${(skin.hue + 30) % 360}, 50%, 70%))` }}>
                  <span className="text-white text-xs font-medium drop-shadow">{skin.name}</span>
                </button>
              ))}
            </div>
            <div className="text-center text-gray-500 text-sm mb-4">Best Combo: <span className="font-bold text-gray-800">{bestCombo}x</span></div>
            <button onClick={() => setShowSettings(false)} className="w-full py-3 bg-gray-800 text-white rounded-xl font-semibold">Continue</button>
          </div>
        </div>
      )}
      
      {!started && (
        <div className="absolute inset-0 flex flex-col items-center justify-center z-10" style={{ background: `linear-gradient(to bottom, hsl(${skins[selectedSkin].hue}, 50%, 75%), hsl(${(skins[selectedSkin].hue + 40) % 360}, 55%, 70%), hsl(${(skins[selectedSkin].hue + 80) % 360}, 50%, 65%))` }}>
          <h1 className="text-7xl font-black text-white tracking-tight mb-2" style={{ textShadow: '0 4px 20px rgba(0,0,0,0.2)' }}>ASCEND</h1>
          <p className="text-white/60 text-sm mb-1">2D</p>
          <div className="h-1 w-24 rounded-full bg-white/60 mb-8" />
          <p className="text-white/90 text-lg mb-12 font-medium">Accumulate the highest stack</p>
          <button 
            onClick={handleStart}
            onPointerDown={(e) => e.stopPropagation()}
            className="w-24 h-24 rounded-full bg-white/30 backdrop-blur-md flex items-center justify-center mb-10 hover:bg-white/40 transition-all hover:scale-105 active:scale-95 group shadow-lg ring-4 ring-white/20"
          >
            <svg className="w-10 h-10 text-white fill-current translate-x-1" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
          </button>
          
          {highScore > 0 && <div className="absolute bottom-12 text-white/70">High Score: <span className="font-bold text-white">{highScore}</span></div>}
        </div>
      )}
      
      {started && !gameOver && (
        <div className="absolute top-8 left-0 right-0 text-center z-10 pointer-events-none">
          <div className="text-7xl font-black text-white tabular-nums" style={{ textShadow: '0 4px 15px rgba(0,0,0,0.2)' }}>{score}</div>
          {showPerfect && <div className={`mt-2 font-bold text-2xl ${combo >= 4 ? 'text-yellow-200' : 'text-white'}`} style={{ textShadow: '0 2px 10px rgba(0,0,0,0.3)' }}>PERFECT{combo > 1 && <span className="ml-1">×{combo}</span>}</div>}
        </div>
      )}
      
      {gameOver && (
        <div className="absolute inset-0 flex flex-col items-center justify-center z-20 bg-black/30 backdrop-blur-sm" onPointerDown={(e) => e.stopPropagation()}>
          <div className="bg-white/95 backdrop-blur-md rounded-3xl p-6 mx-4 max-w-sm w-full shadow-2xl text-center max-h-[90vh] overflow-hidden flex flex-col">
            <div className="shrink-0">
              <div className="text-5xl mb-2">😅</div>
              <h2 className="text-3xl font-black text-gray-800 mb-1">Game Over</h2>
              <div className="my-4"><div className="text-5xl font-black text-gray-800">{score}</div><div className="text-gray-500 text-sm mt-1">SCORE</div></div>
              
              {canEnterName ? (
                <div className="mb-4 animate-fade-in">
                  <p className="text-sm font-bold text-yellow-600 mb-2">New High Score!</p>
                  <div className="flex gap-2">
                    <input 
                      autoFocus
                      maxLength={10}
                      placeholder="Your Name" 
                      value={playerName} 
                      onChange={e => setPlayerName(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && submitName()}
                      className="bg-gray-100 rounded-xl px-4 py-2 w-full font-bold text-gray-700 outline-none focus:ring-2 focus:ring-yellow-400"
                    />
                    <button onClick={submitName} className="bg-yellow-400 hover:bg-yellow-500 text-white px-4 rounded-xl font-bold transition-colors">OK</button>
                  </div>
                </div>
              ) : (
                 <button 
                  onClick={handleStart} 
                  className="w-full py-3 bg-gray-800 hover:bg-gray-700 text-white rounded-xl font-bold shadow-lg transform transition-all active:scale-95 mb-6 flex items-center justify-center gap-2"
                >
                  <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24"><path d="M12 5V1L7 6l5 5V7c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6H4c0 4.42 3.58 8 8 8s8-3.58 8-8-3.58-8-8-8z"/></svg>
                  PLAY AGAIN
                </button>
              )}
            </div>

            <div className="overflow-y-auto flex-1 bg-gray-50 rounded-2xl p-4 border-inner">
              <div className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3 sticky top-0 bg-gray-50 pb-2 border-b">Leaderboard</div>
              {leaderboard.length === 0 ? (
                <div className="text-gray-400 text-sm py-4">No scores yet. Be the first!</div>
              ) : (
                <div className="space-y-1">
                  {leaderboard.map((entry, i) => {
                    const isMedal = i < 3;
                    const medals = ['🥇', '🥈', '🥉'];
                    return (
                      <div key={i} className="flex items-center justify-between px-3 py-2 bg-white rounded-lg shadow-sm border border-gray-100">
                        <div className="flex items-center gap-3">
                          <span className={`w-6 font-bold text-center ${isMedal ? 'text-xl' : 'text-gray-400 text-sm'}`}>{isMedal ? medals[i] : i + 1}</span>
                          <span className="font-bold text-gray-700 truncate max-w-[120px]">{entry.name}</span>
                        </div>
                        <span className="font-mono font-bold text-gray-800">{entry.score}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            
          </div>
        </div>
      )}
    </div>
  );
}