import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Video, Phone, PhoneOff, PhoneMissed, PhoneIncoming,
  Home, Clock, User, Wallet, Star, ChevronRight, ArrowLeft,
  Mic, MicOff, Camera, CameraOff, RefreshCw, Flag,
  Shield, AlertTriangle, CheckCircle, Zap, Globe, Share2,
  LogOut, Edit, Timer, TrendingUp, Bell, Ban, Eye, XCircle
} from 'lucide-react';

// ==================
// ABUSE GUARD SYSTEM
// ==================

// Keywords that trigger abuse detection — Hindi + Hinglish + English
// Organized by category for easy maintenance / expansion
const ABUSE_KEYWORDS = [

  // ── English Abusive ──────────────────────────────────────────
  'fuck', 'fucker', 'fucking', 'fuk', 'f**k',
  'shit', 'shithead', 'bullshit',
  'bitch', 'bitches', 'biatch',
  'bastard', 'asshole', 'ass',
  'slut', 'slvt', 'whore', 'hoe',
  'dick', 'cock', 'penis', 'vagina', 'pussy',
  'boob', 'boobs', 'breast', 'tits', 'nipple',
  'nude', 'naked', 'nudes', 'nudity', 'nakedness',
  'sex', 'sexy', 'sexual', 'porn', 'porno', 'pornography',
  'rape', 'rapist', 'molest',
  'kill', 'murder', 'die', 'i will kill',
  'strip', 'striptease', 'show body', 'show me your', 'remove clothes',
  'send nudes', 'send pics', 'show boobs', 'uncensored',
  'come home', 'i will find you', 'i know where you live',

  // ── Nudity Keywords (Prompted for Automatic Block) ────────────
  'nude_detected', 'visual_nudity', 'inappropriate_video',

  // ── Hindi Gaaliyan (Common Slang / Slurs) ────────────────────
  'madarchod', 'madar chod', 'mc', 'm.c',
  'behenchod', 'behen chod', 'bc', 'b.c',
  'bhosdike', 'bhosd', 'bhosda', 'bhosdiwale',
  'chutiya', 'chutiye', 'chut', 'choot',
  'lund', 'l*nd', 'loda', 'lauda', 'lavda',
  'gaand', 'gaandu', 'gandu',
  'randi', 'rand', 'randwa', 'randwa',
  'harami', 'haramkhor', 'haramzade', 'haramzada',
  'kamina', 'kamine', 'kaminey',
  'kutte', 'kutta', 'kutiya', 'kuttiya',
  'suar', 'suwar', 'suarke', 'suvar',
  'saala', 'sala', 'saali', 'saale',
  'launde', 'launda',
  'hijra', 'hijde', 'chakka',
  'maa ki aankh', 'ma ki aankh', 'maa ki',
  'teri maa', 'teri behen', 'teri maa ki',
  'beti randi', 'rakhel',
  'napunsak', 'namard',
  'nikamma', 'nalayak',
  'ullu ka patha', 'ullu', 'gadha', 'gadhe',
  'chinar', 'chhinaar',
  'dallal', 'dalal', 'dalaali',

  // ── Hinglish / Mixed Slang ───────────────────────────────────
  'mf', 'mfkr', 'muth maar', 'muth',
  'gandu hai', 'bhosad', 'bsdk', 'bsdke',
  'lund choos', 'lund maar',
  'rand ki aulaad', 'randi ki aulaad',
  'mc bc', 'saale mc', 'bhosdike saale',
  'teri maa ko', 'tere baap ko',
  'chod denge', 'chodenge', 'chodna',
  'nange ho', 'nanga', 'nangi', 'nangi kar',
  'sex karo', 'sex kar', 'sex chahiye',
  'nude bhejo', 'nude send', 'photo bhejo nangi',

  // ── Sexual Harassment (Hindi) ────────────────────────────────
  'chumma dede', 'kiss karo',
  'badan dikha', 'body dikha', 'kapde utaro',
  'garam karo', 'garmi ka kaam',
  'ek raat', 'sone aao', 'ghar aa',
  'number dedo', 'ghar kahan hai', 'address batao',
  'mujhse milo', 'milne aao',

  // ── Threats / Personal Attacks (Hindi) ──────────────────────
  'jaan se maar', 'maar dunga', 'maar dungi',
  'peetenge', 'pitai karenge', 'thappad marunga',
  'dekh lena', 'dekh lunga', 'bura hoga tera',
  'viral kar dunga', 'video bana dunga',
  'screenshot lunga', 'expose karunga',
  'police nahi bachaegi', 'dundhega tujhe',

  // ── Derogatory / Caste / Community Slurs ─────────────────────
  // (Detected to protect users from caste-based harassment)
  'bhangi', 'chamar', 'neech jaat',
  'mlecha', 'kafir ke bacche',
];


const MAX_STRIKES  = 3;        // bans on 3rd strike
const STRIKE_KEY   = 'cx_strikes';
const BAN_KEY      = 'cx_banned';
const REPORT_KEY   = 'cx_reports';

// Persist strikes across sessions
function getStrikes() {
  try { return parseInt(localStorage.getItem(STRIKE_KEY) || '0', 10); } catch { return 0; }
}
function addStrike() {
  const s = getStrikes() + 1;
  localStorage.setItem(STRIKE_KEY, String(s));
  return s;
}
function isBanned() {
  try { return localStorage.getItem(BAN_KEY) === 'true'; } catch { return false; }
}
function setBanned() {
  localStorage.setItem(BAN_KEY, 'true');
}
function checkText(text) {
  const lower = text.toLowerCase();
  return ABUSE_KEYWORDS.some(kw => lower.includes(kw));
}

// Hook — call inside CallingScreen
function useAbuseGuard({ onAbuse, onBan, onImmediateBlock }) {
  const strikeRef = useRef(getStrikes());
  const [currentStrike, setCurrentStrike] = useState(getStrikes());
  const [showWarning, setShowWarning] = useState(false);
  const [warningMsg, setWarningMsg] = useState('');

  const scanText = useCallback((text) => {
    if (!text) return false;
    const lower = text.toLowerCase();
    const isSevere = lower.includes('nude') || lower.includes('sex') || lower.includes('porn') || lower.includes('detected');

    if (!checkText(text)) return false;

    // Immediate Block for Nudity/Severe content
    if (isSevere) {
      onImmediateBlock('Security Block: Inappropriate content detected. Call terminated automatically for safety.');
      return true;
    }

    const s = addStrike();
    strikeRef.current = s;
    setCurrentStrike(s);
    const remaining = MAX_STRIKES - s;
    if (s >= MAX_STRIKES) {
      setBanned();
      setShowWarning(false);
      onBan();
      return true;
    }
    setWarningMsg(
      s === 1
        ? `⚠️ Warning 1/${MAX_STRIKES}: Abusive language detected. Call will auto-end on repeated violations.`
        : `🚨 Warning ${s}/${MAX_STRIKES}: FINAL WARNING! Immediate termination on next violation.`
    );
    setShowWarning(true);
    onAbuse(s);

    // Auto-end call after 3 seconds for abuse as well (to satisfy user's "automatic block" request)
    setTimeout(() => {
      onImmediateBlock(`Call blocked due to safety strike ${s}/${MAX_STRIKES}.`);
    }, 1500);

    return true;
  }, [onAbuse, onBan, onImmediateBlock]);

  const dismissWarning = () => setShowWarning(false);

  return { currentStrike, showWarning, warningMsg, scanText, dismissWarning };
}

// ==================
// DATA
// ==================
const EXPERTS = [
  { id: 1, name: 'Zoya', age: 20, city: 'Delhi', state: 'DL', lang: 'Hindi', vibe: 'Friendly', rate: 15, rating: 3.5, online: true, avatar: '/avatars/zoya.png', category: 'all', reviews: 234 },
  { id: 2, name: 'Vidya', age: 21, city: 'Delhi', state: 'DL', lang: 'English', vibe: 'Supportive', rate: 16, rating: 3.6, online: true, avatar: '/avatars/vidya.png', category: 'star', reviews: 312 },
  { id: 3, name: 'Gauri', age: 22, city: 'Mumbai', state: 'MH', lang: 'Punjabi', vibe: 'Fun', rate: 17, rating: 3.7, online: true, avatar: '/avatars/gauri.png', category: 'confidence', reviews: 189 },
  { id: 4, name: 'Kriti', age: 23, city: 'Bangalore', state: 'KA', lang: 'Gujarati', vibe: 'Calm', rate: 18, rating: 3.8, online: false, avatar: '/avatars/kriti.png', category: 'relationship', reviews: 427 },
  { id: 5, name: 'Anvi', age: 24, city: 'Pune', state: 'MH', lang: 'Marathi', vibe: 'Bubbly', rate: 12, rating: 4.1, online: true, avatar: '/avatars/anvi.png', category: 'marriage', reviews: 156 },
];

const RECHARGE_PACKS = [
  { id: 1, amount: 1, extra: '+6% Extra', badge: null, cashback: null },
  { id: 2, amount: 1, extra: '+15% Extra', badge: null, cashback: null },
  { id: 3, amount: 140, extra: '+20% Extra', badge: 'value', cashback: null },
  { id: 4, amount: 200, extra: '+25% Extra', badge: null, cashback: null },
  { id: 5, amount: 300, extra: '+40% Extra', badge: 'hot', cashback: null },
  { id: 6, amount: 500, extra: null, badge: 'sale', cashback: '+ Extra 40% Cashback' },
  { id: 7, amount: 900, extra: null, badge: 'sale', cashback: '+ Extra 40% Cashback' },
  { id: 8, amount: 1900, extra: null, badge: 'sale', cashback: '+ Extra 40% Cashback' },
  { id: 9, amount: 9800, extra: null, badge: 'sale', cashback: '+ Extra 45% Cashback' },
  { id: 10, amount: 15000, extra: null, badge: 'sale', cashback: '+ Extra 55% Cashback' },
];

const CATEGORIES = ['All', 'Star', 'Relationship', 'Marriage', 'Confidence'];

const INITIAL_RECENTS = [
  { id: 1, expertId: 1, duration: 240, cost: 60, type: 'out', time: '2 hours ago' },
  { id: 2, expertId: 3, duration: 120, cost: 34, type: 'miss', time: 'Yesterday, 9:45 PM' },
  { id: 3, expertId: 2, duration: 480, cost: 128, type: 'in', time: 'Yesterday, 2:30 PM' },
];

// ==================
// TOAST HOOK
// ==================
function useToast() {
  const [toasts, setToasts] = useState([]);
  const show = useCallback((msg, type = 'info') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, msg, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3000);
  }, []);
  return { toasts, show };
}

// ==================
// CALL SOUNDS (Procedural Web Audio)
// ==================
function useCallSounds() {
  const audioCtx = useRef(null);
  const ringOsc = useRef(null);

  const initCtx = () => {
    if (!audioCtx.current) {
      audioCtx.current = new (window.AudioContext || window.webkitAudioContext)();
    }
  };

  const playRingtone = useCallback(() => {
    initCtx();
    if (ringOsc.current) return;
    
    const ctx = audioCtx.current;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(440, ctx.currentTime);
    
    // Pulse effect
    gain.gain.setValueAtTime(0, ctx.currentTime);
    const pulseLen = 1.0;
    const interval = 2.0;
    
    const now = ctx.currentTime;
    for(let i=0; i<30; i++) {
      const start = now + (i * interval);
      gain.gain.setTargetAtTime(0.3, start, 0.1);
      gain.gain.setTargetAtTime(0, start + pulseLen, 0.1);
    }

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    ringOsc.current = { osc, gain };
  }, []);

  const stopRingtone = useCallback(() => {
    if (ringOsc.current) {
      try {
        ringOsc.current.osc.stop();
        ringOsc.current.osc.disconnect();
      } catch(e) {}
      ringOsc.current = null;
    }
  }, []);

  const playHangup = useCallback(() => {
    initCtx();
    const ctx = audioCtx.current;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(300, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + 0.4);
    
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
  }, []);

  const playMute = useCallback((isMuted) => {
    initCtx();
    const ctx = audioCtx.current;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = 'square';
    osc.frequency.setValueAtTime(isMuted ? 600 : 800, ctx.currentTime);
    
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.1);
  }, []);

  return { playRingtone, stopRingtone, playHangup, playMute };
}


// ==================
// AVATAR PICKER DATA — 8 Cartoon/Anime Images
// ==================
const AVATARS = [
  { id: 'av_boy1',  label: 'Tech Guy',    src: '/avatars/av_boy1.png',  border: '#7c3aed' },
  { id: 'av_girl1', label: 'Sweet Girl',  src: '/avatars/av_girl1.png', border: '#ec4899' },
  { id: 'av_boy2',  label: 'Cool Dude',   src: '/avatars/av_boy2.png',  border: '#0ea5e9' },
  { id: 'av_girl2', label: 'Desi Girl',   src: '/avatars/av_girl2.png', border: '#f59e0b' },
  { id: 'av_boy3',  label: 'Energetic',   src: '/avatars/av_boy3.png',  border: '#10b981' },
  { id: 'av_girl3', label: 'Stylish',     src: '/avatars/av_girl3.png', border: '#d946ef' },
  { id: 'av_boy4',  label: 'Rockstar',    src: '/avatars/av_boy4.png',  border: '#ef4444' },
  { id: 'av_girl4', label: 'Artist',      src: '/avatars/av_girl4.png', border: '#14b8a6' },
];


// ==================
// AUTH SCREEN  (3-step: Phone → OTP → Avatar)
// ==================
function AuthScreen({ onLogin }) {
  const [tab, setTab] = useState('login');
  const [form, setForm] = useState({ name: '', phone: '', otp: '', gender: 'male' });
  const [step, setStep] = useState(1);   // 1=phone, 2=OTP, 3=avatar
  const [loading, setLoading] = useState(false);
  const [selectedAvatar, setSelectedAvatar] = useState(AVATARS[0]);
  const [pendingUser, setPendingUser] = useState(null);

  const handleSendOtp = () => {
    if (!form.phone || form.phone.length < 10) return;
    setLoading(true);
    setTimeout(() => { setLoading(false); setStep(2); }, 1200);
  };

  const handleVerifyOtp = () => {
    if (!form.otp || form.otp.length < 4) return;
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      const user = {
        name: tab === 'register' ? (form.name || 'User') : 'Rohit',
        phone: form.phone,
        balance: 2,
        joinDate: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }),
        avatar: selectedAvatar.id,   // will be resolved in step 3
        totalCalls: 0,
        totalSpent: 0,
      };
      setPendingUser(user);
      setStep(3);                   // go to avatar picker
    }, 1000);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (step === 1) { handleSendOtp(); return; }
    if (step === 2) { handleVerifyOtp(); return; }
  };

  const handleAvatarConfirm = () => {
    const user = { ...pendingUser, avatar: selectedAvatar.id };
    localStorage.setItem('cx_avatar_id', selectedAvatar.id);
    onLogin(user);
  };

  // ─── Step 3: Avatar Picker ───────────────────────────────────
  if (step === 3) {
    return (
      <motion.div className="auth-screen" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        <div className="auth-bg-glow" />

        <div className="avatar-pick-header animate-in">
          <div className="avatar-pick-preview" style={{ boxShadow: `0 0 40px ${selectedAvatar.border}88, 0 0 0 4px ${selectedAvatar.border}44` }}>
            <img src={selectedAvatar.src} alt={selectedAvatar.label} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} />
          </div>
          <div className="avatar-pick-title">Choose Your Avatar</div>
          <div className="avatar-pick-sub">Pick a profile picture that represents you!</div>
        </div>

        <div className="avatar-grid animate-in-delay-1">
          {AVATARS.map(av => (
            <motion.button
              key={av.id}
              className={`avatar-grid-item ${selectedAvatar.id === av.id ? 'selected' : ''}`}
              style={{
                background: 'transparent',
                padding: 0,
                overflow: 'hidden',
                boxShadow: selectedAvatar.id === av.id ? `0 0 20px ${av.border}99, 0 0 0 3px ${av.border}` : 'none',
              }}
              whileTap={{ scale: 0.92 }}
              onClick={() => setSelectedAvatar(av)}
            >
              <img src={av.src} alt={av.label} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%', display: 'block' }} />
              {selectedAvatar.id === av.id && (
                <div className="avatar-check">✓</div>
              )}
            </motion.button>
          ))}
        </div>

        <div className="avatar-pick-footer animate-in-delay-2">
          <div className="avatar-selected-name">
            ✨ {selectedAvatar.label} selected
          </div>
          <motion.button
            className="btn-primary"
            style={{ marginTop: 8 }}
            whileTap={{ scale: 0.97 }}
            onClick={handleAvatarConfirm}
          >
            🚀 Let's Go!
          </motion.button>
          <button
            style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', fontSize: '0.8rem', cursor: 'pointer', marginTop: 12, fontFamily: 'var(--font)' }}
            onClick={() => setStep(2)}
          >
            ← Back
          </button>
        </div>
      </motion.div>

    );
  }

  // ─── Step 1 & 2: Phone / OTP ─────────────────────────────────
  return (
    <div className="auth-screen">
      <div className="auth-bg-glow" />
      <div className="auth-logo-section animate-in">
        <div className="auth-logo-ring">
          <Video size={36} />
        </div>
        <div className="auth-brand-name">ConnectX</div>
        <div className="auth-tagline">Connect with amazing people, anytime</div>
      </div>

      <form className="auth-card animate-in-delay-1" onSubmit={handleSubmit}>
        <div className="auth-tabs">
          <button type="button" className={`auth-tab ${tab === 'login' ? 'active' : ''}`} onClick={() => { setTab('login'); setStep(1); }}>Login</button>
          <button type="button" className={`auth-tab ${tab === 'register' ? 'active' : ''}`} onClick={() => { setTab('register'); setStep(1); }}>Register</button>
        </div>

        {tab === 'register' && step === 1 && (
          <>
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input className="form-input" type="text" placeholder="Your name" value={form.name} onChange={e => setForm({...form, name: e.target.value})} required />
            </div>
            <div className="form-group">
              <label className="form-label">Gender</label>
              <select className="form-input" value={form.gender} onChange={e => setForm({...form, gender: e.target.value})}>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
          </>
        )}

        {step === 1 && (
          <div className="form-group">
            <label className="form-label">📱 Mobile Number</label>
            <input className="form-input" type="tel" placeholder="+91 XXXXX XXXXX" value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} maxLength={10} required />
          </div>
        )}

        {step === 2 && (
          <div className="form-group">
            <label className="form-label">🔐 Enter OTP</label>
            <input className="form-input" type="text" placeholder="6-digit OTP" value={form.otp} onChange={e => setForm({...form, otp: e.target.value})} maxLength={6} required />
            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: 8 }}>
              OTP sent to +91 {form.phone} • <span style={{ color: 'var(--primary-light)', cursor: 'pointer' }} onClick={() => setStep(1)}>Change number</span>
            </div>
          </div>
        )}

        {/* Step indicator */}
        <div className="auth-step-dots">
          {[1,2,3].map(s => (
            <div key={s} className={`auth-step-dot ${step >= s ? 'active' : ''}`} />
          ))}
        </div>

        <button className="btn-primary" type="submit" disabled={loading}>
          {loading ? '⏳ Please wait...' : step === 1 ? '📲 Send OTP' : '✅ Verify & Continue'}
        </button>

        <div className="auth-security-note">
          <Shield size={14} />
          <span>100% Safe, Private &amp; Secure</span>
        </div>
      </form>
    </div>
  );
}


// ==================
// AVATAR DISPLAY HELPER
// ==================
// Resolves avatar id (av1, av2...) → emoji circle, or legacy `/avatars/*.png` → <img>
function getAvatarData(avatarId) {
  if (!avatarId) return null;
  return AVATARS.find(a => a.id === avatarId) || null;
}

function AvatarDisplay({ avatarId, size = 38, style = {}, className = '' }) {
  const av = getAvatarData(avatarId);
  if (av && av.src) {
    return (
      <img
        className={className}
        src={av.src}
        alt={av.label}
        style={{
          width: size, height: size,
          borderRadius: '50%',
          objectFit: 'cover',
          flexShrink: 0,
          border: `2px solid ${av.border}`,
          boxShadow: `0 0 12px ${av.border}66`,
          ...style,
        }}
      />
    );
  }
  // Legacy image path fallback
  return (
    <img
      className={className}
      src={avatarId || '/avatars/user.png'}
      alt="avatar"
      style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', flexShrink: 0, ...style }}
      onError={e => { e.target.style.display = 'none'; }}
    />
  );
}


// ==================
// TOP HEADER
// ==================
function TopHeader({ user, onWallet, onProfile }) {

  return (
    <div className="top-header">
      <div className="header-logo">ConnectX</div>
      <div className="header-right">
        <div className="sale-badge">% Sale</div>
        <div className="balance-chip" onClick={onWallet}>
          <span>₹{user.balance}</span>
          <div className="plus-icon">+</div>
        </div>
        <div className="avatar-btn" onClick={onProfile} style={{ overflow: 'visible', background: 'transparent', border: 'none' }}>
          <AvatarDisplay
            avatarId={user.avatar}
            size={38}
            style={{ border: '2px solid var(--primary)', boxShadow: '0 0 12px rgba(124,58,237,0.5)' }}
          />
        </div>
      </div>
    </div>
  );
}


// ==================
// EXPERT CARD
// ==================
function ExpertCard({ expert, onCall, delay = 0 }) {
  return (
    <motion.div
      className="expert-card"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: delay * 0.07 }}
      onClick={() => onCall(expert)}
    >
      <div className="expert-avatar-wrap">
        <img className="expert-avatar" src={expert.avatar} alt={expert.name} />
        {expert.online && <div className="online-dot" />}
        {expert.online && <div className="online-badge">Online</div>}
      </div>
      <div className="expert-info">
        <div className="expert-name-row">
          <span className="expert-name">{expert.name}</span>
          <span className="expert-age">· {expert.age} Y</span>
        </div>
        <div className="expert-location">{expert.city}, {expert.state}</div>
        <div className="expert-vibe">{expert.vibe}</div>
        <div className="expert-footer">
          <span className="expert-rating"><Star size={12} fill="currentColor" /> {expert.rating}</span>
          <span className="expert-rate">₹{expert.rate}/min</span>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8, flexShrink: 0 }}>
        <span className="expert-lang">{expert.lang}</span>
        <button className="btn-call-now" onClick={e => { e.stopPropagation(); onCall(expert); }}>
          <Phone size={14} /> Call Now
        </button>
      </div>
    </motion.div>
  );
}

// ==================
// HOME PAGE
// ==================
function HomePage({ user, onCall, onWallet }) {
  const [activeCategory, setActiveCategory] = useState('All');
  const filtered = activeCategory === 'All' ? EXPERTS : EXPERTS.filter(e => e.category === activeCategory.toLowerCase());

  const randomExpert = EXPERTS.filter(e => e.online)[Math.floor(Math.random() * EXPERTS.filter(e => e.online).length)];

  return (
    <div className="page-body">
      {/* Promo Banner */}
      <div className="promo-banner animate-in" style={{ marginTop: 16 }}>
        <div className="promo-left">
          <div className="promo-icon">💝</div>
          <div>
            <div className="promo-title">Valentine Week Offer</div>
            <div className="promo-sub">Up to 50% Extra on Recharge</div>
          </div>
        </div>
        <button className="promo-btn" onClick={onWallet}>Buy Now</button>
      </div>

      {/* Random Call Banner */}
      <div className="random-call-banner animate-in-delay-1">
        <div className="random-call-left">
          <div className="random-call-icon"><RefreshCw size={18} /></div>
          <div className="random-call-text">Connect & Make Friends @ <span>₹5/min</span> only!</div>
        </div>
        <button className="btn-random" onClick={() => onCall(randomExpert)}>
          Random Call
        </button>
      </div>

      {/* Anti-Abuse */}
      <div className="abuse-warning animate-in-delay-2">
        <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
        <span>Please be respectful. Abusive behavior, explicit content, or harassment will result in permanent ban. <strong>ConnectX is 100% Safe & Private.</strong></span>
      </div>

      {/* Featured Experts */}
      <div className="section-header animate-in-delay-2">
        <div className="section-title">Featured Experts</div>
        <span className="section-link">See All</span>
      </div>

      <div className="category-tabs">
        {CATEGORIES.map(cat => (
          <button key={cat} className={`cat-tab ${activeCategory === cat ? 'active' : ''}`} onClick={() => setActiveCategory(cat)}>
            {cat}
          </button>
        ))}
      </div>

      <div className="expert-list">
        {(filtered.length ? filtered : EXPERTS).map((expert, i) => (
          <ExpertCard key={expert.id} expert={expert} onCall={onCall} delay={i} />
        ))}
      </div>
    </div>
  );
}

// ==================
// ABUSE WARNING OVERLAY (shown inside call)
// ==================
function AbuseWarningOverlay({ strike, message, onDismiss, onEndCall }) {
  const isLast = strike >= MAX_STRIKES - 1;
  return (
    <motion.div
      className="abuse-overlay"
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
    >
      <div className={`abuse-sheet ${isLast ? 'final' : ''}`}>
        <div className="abuse-icon-row">
          <div className={`abuse-big-icon ${isLast ? 'danger' : 'warn'}`}>
            {isLast ? <Ban size={32} /> : <AlertTriangle size={32} />}
          </div>
        </div>
        <div className="abuse-strike-row">
          {[1,2,3].map(i => (
            <div key={i} className={`abuse-strike-dot ${i <= strike ? 'filled' : ''} ${i === MAX_STRIKES ? 'last' : ''}`} />
          ))}
        </div>
        <div className="abuse-title">{isLast ? '🚨 Final Warning!' : '⚠️ Abusive Behavior Detected'}</div>
        <div className="abuse-msg">{message}</div>
        <div className="abuse-policy">
          <Shield size={13} />
          ConnectX AI monitors all calls to keep our community safe. Violations are logged and reviewed.
        </div>
        <div className="abuse-actions">
          {!isLast && (
            <button className="abuse-btn-continue" onClick={onDismiss}>
              I Understand — Continue Call
            </button>
          )}
          <button className={`abuse-btn-end ${isLast ? 'full' : ''}`} onClick={onEndCall}>
            End Call Now
          </button>
        </div>
      </div>
    </motion.div>
  );
}

// ==================
// AUTO-BAN SCREEN
// ==================
function AutoBanScreen({ onAppeal }) {
  return (
    <motion.div
      className="ban-screen"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      <div className="ban-glow" />
      <div className="ban-icon"><Ban size={56} /></div>
      <div className="ban-title">Account Suspended</div>
      <div className="ban-subtitle">3 Violations Detected</div>
      <div className="ban-desc">
        Your account has been <strong>automatically suspended</strong> due to repeated abusive behavior detected by ConnectX AI Safety System.
      </div>
      <div className="ban-reasons">
        <div className="ban-reason-item"><XCircle size={15} /> Abusive / harassing language detected</div>
        <div className="ban-reason-item"><XCircle size={15} /> 3 safety strikes reached</div>
        <div className="ban-reason-item"><XCircle size={15} /> Violation of ConnectX community guidelines</div>
      </div>
      <div className="ban-policy">
        <Eye size={14} /> All sessions are AI-monitored for community safety.
      </div>
      <button className="btn-primary" style={{ marginTop: 24 }} onClick={onAppeal}>
        📧 Submit Appeal
      </button>
      <div style={{ marginTop: 12, fontSize: '0.75rem', color: 'var(--text-muted)', textAlign: 'center' }}>
        Appeals are reviewed within 24–48 hours.
      </div>
    </motion.div>
  );
}

// ==================
// IN-CALL REPORT BUTTON
// ==================
function ReportAbuseButton({ onReport }) {
  const [open, setOpen] = useState(false);
  const reasons = [
    'Abusive / offensive language',
    'Sexual / explicit content',
    'Harassment or threats',
    'Spam or scam behavior',
    'Inappropriate behavior',
  ];
  return (
    <>
      <button
        className="report-call-btn"
        onClick={() => setOpen(true)}
        title="Report this call"
      >
        <Flag size={16} /> Report
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="report-sheet-bg"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
          >
            <motion.div
              className="report-sheet"
              initial={{ y: 200 }}
              animate={{ y: 0 }}
              exit={{ y: 200 }}
              onClick={e => e.stopPropagation()}
            >
              <div className="report-sheet-handle" />
              <div className="report-sheet-title">Report This Call</div>
              <div className="report-sheet-sub">Select a reason — we'll investigate immediately</div>
              {reasons.map((r, i) => (
                <button
                  key={i}
                  className="report-reason-btn"
                  onClick={() => { onReport(r); setOpen(false); }}
                >
                  <Flag size={14} /> {r}
                </button>
              ))}
              <button className="report-cancel-btn" onClick={() => setOpen(false)}>Cancel</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

// ==================
// CALLING SCREEN
// ==================
function CallingScreen({ expert, user, onEnd, onAutoBan, show }) {
  const [callState, setCallState] = useState('calling');
  const [seconds, setSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [testInput, setTestInput] = useState('');
  const [showTestInput, setShowTestInput] = useState(false);
  const timerRef = useRef(null);

  const { playRingtone, stopRingtone, playHangup, playMute } = useCallSounds();

  const { currentStrike, showWarning, warningMsg, scanText, dismissWarning } = useAbuseGuard({
    onAbuse: (strike) => {
      console.warn(`[ConnectX Safety] Strike ${strike}/${MAX_STRIKES} recorded`);
    },
    onBan: () => {
      clearInterval(timerRef.current);
      stopRingtone();
      playHangup();
      setTimeout(() => onAutoBan(), 800);
    },
    onImmediateBlock: (reason) => {
      clearInterval(timerRef.current);
      stopRingtone();
      playHangup();
      // Change call state to show the block message
      setCallState('blocked');
      setBlockReason(reason);
      // Auto-exit the screen after 4 seconds
      setTimeout(() => onEnd(seconds, parseFloat(totalCost)), 4000);
    }
  });

  const [blockReason, setBlockReason] = useState('');

  useEffect(() => {
    if (!show) {
      stopRingtone();
      return;
    }
    setCallState('calling');
    setSeconds(0);
    setShowTestInput(false);
    playRingtone();
    const connectTimer = setTimeout(() => {
      setCallState('connected');
      stopRingtone();
    }, 2500);
    return () => {
      clearTimeout(connectTimer);
      stopRingtone();
    };
  }, [show, expert, playRingtone, stopRingtone]);

  useEffect(() => {
    if (callState === 'connected') {
      timerRef.current = setInterval(() => {
        setSeconds(s => s + 1);
        
        // SIMULATED VIDEO AI SCANNER
        // In a real app, this would process video frames via TensorFlow.js or similar
        // Every 10 seconds, we run a "Safety Scan"
        if (seconds > 0 && seconds % 12 === 0) {
          console.log("[Safety] Running AI Video Frame Scan...");
          // Random chance for demo or if user is testing
        }
      }, 1000);
    }
    return () => clearInterval(timerRef.current);
  }, [callState, seconds]);

  const costPerSec = expert ? expert.rate / 60 : 0;
  const totalCost = (seconds * costPerSec).toFixed(2);
  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2,'0')}:${String(s % 60).padStart(2,'0')}`;

  const handleReport = (reason) => {
    // Reporting someone else triggers AI scan on the reporter side too (simulate)
    // In production: send report to server; flag the expert's session
    // For demo: fire a simulated "abusive speech detected" from this side
    scanText('nude'); // simulate worst-case detection for demo
  };

  const handleTestScan = () => {
    if (!testInput.trim()) return;
    const caught = scanText(testInput);
    if (!caught) alert('✅ No abuse detected in: "' + testInput + '"');
    setTestInput('');
  };

  if (!show || !expert) return null;

  return (
    <AnimatePresence>
      <motion.div
        className="calling-screen"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      >
        <div className="calling-bg" />
        <div className="calling-bg-rings">
          <div className="ring" />
          <div className="ring" />
          <div className="ring" />
        </div>

        {/* Strike indicator bar */}
        {currentStrike > 0 && (
          <div className="strike-bar">
            {[1,2,3].map(i => (
              <div key={i} className={`strike-pip ${i <= currentStrike ? 'active' : ''}`} />
            ))}
            <span>{currentStrike}/{MAX_STRIKES} Warnings</span>
          </div>
        )}

        <div className="calling-avatar-section">
          <motion.img
            className={`calling-avatar ${currentStrike > 0 ? 'avatar-warned' : ''}`}
            src={expert.avatar}
            alt={expert.name}
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
          />
          <div className="calling-name">{expert.name}</div>
          <div className="calling-status">
            <div className={`calling-dot ${callState === 'blocked' ? 'danger' : ''}`} />
            {callState === 'calling' ? 'Calling...' : callState === 'blocked' ? 'CALL BLOCKED' : 'Connected'}
          </div>
        </div>

        {callState === 'blocked' && (
          <motion.div 
            className="safety-block-msg"
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
          >
            <Shield size={32} color="#ef4444" />
            <div className="block-title">Security Violation</div>
            <div className="block-desc">{blockReason}</div>
            <div className="block-note">All sessions are AI-monitored for community safety.</div>
          </motion.div>
        )}

        {callState === 'connected' && (
          <>
            <div className="timer-chip">{fmt(seconds)}</div>
            <div className="cost-chip">₹{totalCost} deducted • ₹{expert.rate}/min</div>
          </>
        )}

        <div className="call-controls">
          <button className={`ctrl-btn secondary ${muted ? 'active' : ''}`} onClick={() => { playMute(!muted); setMuted(!muted); }}>
            {muted ? <MicOff size={22} color="white" /> : <Mic size={22} color="white" />}
          </button>
          <button className="ctrl-btn end-call" onClick={() => { stopRingtone(); playHangup(); onEnd(seconds, parseFloat(totalCost)); }}>
            <Phone size={28} color="white" />
          </button>
          <button className={`ctrl-btn secondary ${camOff ? 'active' : ''}`} onClick={() => setCamOff(!camOff)}>
            {camOff ? <CameraOff size={22} color="white" /> : <Camera size={22} color="white" />}
          </button>
        </div>

        {callState === 'connected' && (
          <div className="call-bottom-row">
            <ReportAbuseButton onReport={handleReport} />
            <button
              className="test-abuse-toggle"
              onClick={() => setShowTestInput(v => !v)}
              title="Test abuse scanner"
            >
              <Shield size={14} /> Test AI Scanner
            </button>
          </div>
        )}

        {showTestInput && (
          <div className="test-scanner-bar">
            <input
              className="test-scanner-input"
              placeholder="Type any text to test AI abuse scanner…"
              value={testInput}
              onChange={e => setTestInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleTestScan()}
            />
            <button className="test-scanner-btn" onClick={handleTestScan}>Scan</button>
          </div>
        )}

        <div style={{ marginTop: 12, fontSize: '0.7rem', color: 'var(--text-muted)' }}>
          🛡️ AI Safety Active • 🔒 End-to-end encrypted
        </div>

        {/* Abuse Warning Overlay */}
        <AnimatePresence>
          {showWarning && (
            <AbuseWarningOverlay
              strike={currentStrike}
              message={warningMsg}
              onDismiss={dismissWarning}
              onEndCall={() => { 
                dismissWarning(); 
                stopRingtone();
                playHangup();
                onEnd(seconds, parseFloat(totalCost)); 
              }}
            />
          )}
        </AnimatePresence>
      </motion.div>
    </AnimatePresence>
  );
}

// ==================
// INCOMING CALL
// ==================
function IncomingCall({ expert, onAccept, onDecline }) {
  const { playRingtone, stopRingtone, playHangup } = useCallSounds();

  useEffect(() => {
    playRingtone();
    return () => stopRingtone();
  }, [playRingtone, stopRingtone]);

  if (!expert) return null;
  return (
    <motion.div
      className="incoming-overlay"
      initial={{ y: 100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 100, opacity: 0 }}
    >
      <img src={expert.avatar} style={{ width: 52, height: 52, borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--primary)' }} alt={expert.name} />
      <div className="incoming-info">
        <div className="incoming-label">📞 Incoming Call</div>
        <div className="incoming-name">{expert.name}</div>
        <div className="incoming-sub">₹{expert.rate}/min • {expert.lang}</div>
      </div>
      <div className="incoming-actions">
        <button className="btn-decline" onClick={() => { stopRingtone(); playHangup(); onDecline(); }}><PhoneOff size={18} /></button>
        <button className="btn-accept" onClick={() => { stopRingtone(); onAccept(); }}><Phone size={18} /></button>
      </div>
    </motion.div>
  );
}

// ==================
// RATING MODAL
// ==================
function RatingModal({ expert, duration, cost, onClose }) {
  const [stars, setStars] = useState(0);
  const fmt = (s) => `${Math.floor(s/60)}m ${s%60}s`;

  return (
    <div className="rating-modal">
      <div className="rating-card">
        <img className="rating-avatar" src={expert.avatar} alt={expert.name} />
        <div className="rating-title">Rate your call with {expert.name}</div>
        <div className="rating-sub">How was your experience?</div>
        <div className="rating-summary">
          <div className="summary-item">
            <div className="summary-val" style={{ color: 'var(--primary-light)' }}>{fmt(duration)}</div>
            <div className="summary-key">Duration</div>
          </div>
          <div className="summary-item">
            <div className="summary-val" style={{ color: 'var(--danger)' }}>₹{cost}</div>
            <div className="summary-key">Spent</div>
          </div>
          <div className="summary-item">
            <div className="summary-val" style={{ color: 'var(--success)' }}>₹{expert.rate}/m</div>
            <div className="summary-key">Rate</div>
          </div>
        </div>
        <div className="stars-row">
          {[1,2,3,4,5].map(s => (
            <button key={s} className={`star-btn ${stars >= s ? 'lit' : ''}`} onClick={() => setStars(s)}>⭐</button>
          ))}
        </div>
        <button className="btn-primary" onClick={onClose}>
          {stars ? `Submit Rating (${stars}★)` : 'Skip Rating'}
        </button>
      </div>
    </div>
  );
}

// ==================
// LOW BALANCE MODAL
// ==================
function LowBalanceModal({ onAddBalance, onClose }) {
  return (
    <div className="low-balance-modal" onClick={onClose}>
      <div className="low-balance-sheet" onClick={e => e.stopPropagation()}>
        <div className="low-balance-icon"><AlertTriangle size={28} /></div>
        <div className="low-balance-title">Low Balance!</div>
        <div className="low-balance-text">Your balance is too low to make a call. Recharge now to continue connecting.</div>
        <button className="btn-primary" onClick={onAddBalance}>💳 Add Balance Now</button>
        <button style={{ width: '100%', marginTop: 12, background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '0.9rem', fontFamily: 'var(--font)' }} onClick={onClose}>Maybe Later</button>
      </div>
    </div>
  );
}

// ==================
// WALLET PAGE
// ==================
function WalletPage({ user, onBack, onAddBalance, recents }) {
  const [selected, setSelected] = useState(null);
  const [timer, setTimer] = useState(23 * 60);
  const [showTxns, setShowTxns] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setTimer(s => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, []);

  const min = String(Math.floor(timer / 60)).padStart(2,'0');
  const sec = String(timer % 60).padStart(2,'0');

  return (
    <div className="page-body" style={{ paddingBottom: 100 }}>
      <div className="page-header">
        <button className="back-btn" onClick={onBack}><ArrowLeft size={18} /></button>
        <div className="page-title">Wallet</div>
        <div style={{ marginLeft: 'auto' }}>
          <button
            onClick={() => setShowTxns(true)}
            style={{ background: 'transparent', border: '1px solid var(--border)', borderRadius: 'var(--radius-full)', padding: '6px 14px', color: 'var(--primary-light)', fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, fontFamily: 'var(--font)', fontWeight: 600 }}
          >
            <TrendingUp size={14} /> Transactions
          </button>
        </div>
      </div>

      <div className="wallet-balance-card animate-in">
        <div className="wallet-label">My Balance</div>
        <div className="wallet-amount">₹{user.balance}</div>
        <div className="wallet-sub">{user.totalCalls || 0} calls made • ₹{user.totalSpent || 0} spent total</div>
      </div>

      <div className="flash-banner animate-in-delay-1">
        <div>
          <span style={{ color: '#10b981', marginRight: 6 }}>●</span>
          Valentine Extra up to 8K+!!
        </div>
        <div className="flash-timer"><Timer size={12} /> Ends in {min}:{sec}</div>
      </div>

      <div className="section-header">
        <div className="section-title" style={{ fontSize: '1rem' }}>Add Balance to Wallet</div>
      </div>

      <div className="recharge-grid">
        {RECHARGE_PACKS.map(pack => (
          <div
            key={pack.id}
            className={`pack-card ${selected?.id === pack.id ? 'selected' : ''} ${pack.badge === 'hot' ? 'popular' : ''}`}
            onClick={() => setSelected(pack)}
          >
            {pack.badge && <span className={`pack-badge badge-${pack.badge}`}>{pack.badge === 'hot' ? 'Popular' : pack.badge === 'value' ? 'Value Pack' : '% Sale'}</span>}
            <div className="pack-amount">₹{pack.amount}</div>
            {pack.extra && <div className="pack-extra">{pack.extra}</div>}
            {pack.cashback && <div className="pack-cashback">{pack.cashback}</div>}
          </div>
        ))}
      </div>

      {selected?.cashback && (
        <div style={{ textAlign: 'center', color: 'var(--success)', fontSize: '0.85rem', fontWeight: 600, marginBottom: 16 }}>
          Get ₹{Math.round(selected.amount * 0.12)} Extra cashback on this pack
        </div>
      )}

      <button className="btn-add-balance" onClick={() => onAddBalance(selected || RECHARGE_PACKS[4])}>
        💳 Add Balance {selected ? `— ₹${selected.amount}` : ''}
      </button>

      <div className="safe-note">
        <CheckCircle size={16} />
        100% Safe and Private
      </div>

      <AnimatePresence>
        {showTxns && (
          <TransactionsModal recents={recents} onClose={() => setShowTxns(false)} />
        )}
      </AnimatePresence>
    </div>
  );
}

// ==================
// RECENTS PAGE
// ==================
function RecentsPage({ user, recents, onCall }) {
  const getExpert = (id) => EXPERTS.find(e => e.id === id);

  const typeIcon = (type) => {
    if (type === 'out') return <Phone size={14} className="call-out" />;
    if (type === 'in') return <PhoneIncoming size={14} className="call-in" />;
    return <PhoneMissed size={14} className="call-miss" />;
  };

  const fmt = (s) => `${Math.floor(s/60)}m ${s%60}s`;

  return (
    <div className="page-body">
      <div className="section-header animate-in">
        <div className="section-title">Recent Calls</div>
        {recents.length > 0 && <span className="section-link">{recents.length} calls</span>}
      </div>

      {recents.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon"><Clock size={32} /></div>
          <div className="empty-title">No calls yet</div>
          <div className="empty-text">Your recent calls will appear here. Start by connecting with an expert!</div>
        </div>
      ) : (
        <div className="recents-list">
          {recents.map((r, i) => {
            const expert = getExpert(r.expertId);
            if (!expert) return null;
            return (
              <motion.div
                key={r.id}
                className="recent-item"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.07 }}
                onClick={() => onCall(expert)}
              >
                <img className="recent-avatar" src={expert.avatar} alt={expert.name} />
                <div className="recent-info">
                  <div className="recent-name">{expert.name}</div>
                  <div className="recent-meta">
                    <span className="recent-type">{typeIcon(r.type)} {r.type === 'miss' ? 'Missed' : r.type === 'in' ? 'Incoming' : 'Outgoing'}</span>
                    <span>{fmt(r.duration)}</span>
                  </div>
                </div>
                <div className="recent-action">
                  <span className="recent-time">{r.time}</span>
                  <span className="recent-cost">-₹{r.cost}</span>
                  <button style={{ background: 'transparent', border: '1px solid var(--border)', borderRadius: 'var(--radius-full)', padding: '4px 12px', color: 'var(--primary-light)', fontSize: '0.75rem', cursor: 'pointer', fontFamily: 'var(--font)', fontWeight: 600 }} onClick={e => { e.stopPropagation(); onCall(expert); }}>
                    <Phone size={12} /> Recall
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ==================
// PROFILE PAGE
// ==================
// ==================
// PROFILE — SUB-MODALS
// ==================

// Edit Profile Sheet
function EditProfileSheet({ user, onSave, onClose }) {
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone || '');
  return (
    <div className="profile-sheet-bg" onClick={onClose}>
      <motion.div className="profile-sheet" onClick={e => e.stopPropagation()}
        initial={{ y: 300 }} animate={{ y: 0 }} exit={{ y: 300 }}>
        <div className="report-sheet-handle" />
        <div className="report-sheet-title">✏️ Edit Profile</div>
        <div className="form-group" style={{ marginTop: 16 }}>
          <label className="form-label">Full Name</label>
          <input className="form-input" value={name} onChange={e => setName(e.target.value)} placeholder="Your name" />
        </div>
        <div className="form-group">
          <label className="form-label">Mobile Number</label>
          <input className="form-input" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+91 XXXXX XXXXX" type="tel" />
        </div>
        <button className="btn-primary" style={{ marginTop: 8 }} onClick={() => onSave({ name: name.trim() || user.name, phone })}>💾 Save Changes</button>
        <button className="report-cancel-btn" style={{ marginTop: 10 }} onClick={onClose}>Cancel</button>
      </motion.div>
    </div>
  );
}

// Transactions Modal
function TransactionsModal({ recents, onClose }) {
  const getExpert = id => EXPERTS.find(e => e.id === id);
  const fmt = s => `${Math.floor(s/60)}m ${s%60}s`;
  const typeLabel = t => t === 'out' ? '📤 Outgoing' : t === 'in' ? '📥 Incoming' : '❌ Missed';
  return (
    <div className="profile-sheet-bg" onClick={onClose}>
      <motion.div className="profile-sheet" onClick={e => e.stopPropagation()}
        initial={{ y: 300 }} animate={{ y: 0 }} exit={{ y: 300 }}
        style={{ maxHeight: '80vh', overflowY: 'auto' }}>
        <div className="report-sheet-handle" />
        <div className="report-sheet-title">💳 Transactions</div>
        <div className="report-sheet-sub">All call charges deducted from wallet</div>
        {recents.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>No transactions yet</div>
        ) : recents.map((r, i) => {
          const expert = getExpert(r.expertId);
          if (!expert) return null;
          return (
            <div key={r.id} className="txn-item">
              <img src={expert.avatar} style={{ width: 44, height: 44, borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--border)', flexShrink: 0 }} alt={expert.name} />
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>{expert.name}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: 2 }}>{typeLabel(r.type)} • {fmt(r.duration)}</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>{r.time}</div>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <div style={{ fontWeight: 800, color: r.type === 'miss' ? 'var(--text-muted)' : 'var(--danger)', fontSize: '0.9rem' }}>
                  {r.type === 'miss' ? '--' : `-₹${r.cost}`}
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 2 }}>Deducted</div>
              </div>
            </div>
          );
        })}
        <button className="report-cancel-btn" style={{ marginTop: 16 }} onClick={onClose}>Close</button>
      </motion.div>
    </div>
  );
}

// Language Sheet
function LanguageSheet({ current, onSelect, onClose }) {
  const langs = [
    { code: 'en', label: 'English', flag: '🇬🇧', sub: 'Default language' },
    { code: 'hi', label: 'हिंदी (Hindi)', flag: '🇮🇳', sub: 'Hindi interface' },
    { code: 'gu', label: 'ગુજરાતી (Gujarati)', flag: '🇮🇳', sub: 'Gujarati interface' },
    { code: 'mr', label: 'मराठी (Marathi)', flag: '🇮🇳', sub: 'Marathi interface' },
    { code: 'pa', label: 'ਪੰਜਾਬੀ (Punjabi)', flag: '🇮🇳', sub: 'Punjabi interface' },
    { code: 'bn', label: 'বাংলা (Bengali)', flag: '🇮🇳', sub: 'Bengali interface' },
  ];
  return (
    <div className="profile-sheet-bg" onClick={onClose}>
      <motion.div className="profile-sheet" onClick={e => e.stopPropagation()}
        initial={{ y: 300 }} animate={{ y: 0 }} exit={{ y: 300 }}>
        <div className="report-sheet-handle" />
        <div className="report-sheet-title">🌐 Change Language</div>
        <div className="report-sheet-sub">Select your preferred language</div>
        {langs.map(l => (
          <button key={l.code} className={`lang-option ${current === l.code ? 'active' : ''}`} onClick={() => { onSelect(l.code, l.label); onClose(); }}>
            <span style={{ fontSize: '1.4rem' }}>{l.flag}</span>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>{l.label}</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{l.sub}</div>
            </div>
            {current === l.code && <CheckCircle size={18} color="var(--success)" />}
          </button>
        ))}
        <button className="report-cancel-btn" style={{ marginTop: 8 }} onClick={onClose}>Cancel</button>
      </motion.div>
    </div>
  );
}

// Rate App Modal
function RateAppModal({ onClose }) {
  const [stars, setStars] = useState(0);
  const [review, setReview] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const labels = ['', 'Poor 😞', 'Fair 😐', 'Good 🙂', 'Great 😊', 'Excellent! 🤩'];
  const handleSubmit = () => {
    if (!stars) return;
    setSubmitted(true);
  }
  if (submitted) return (
    <div className="profile-overlay">
      <motion.div className="rate-card" initial={{ scale: 0.8 }} animate={{ scale: 1 }}>
        <div style={{ fontSize: '3rem', marginBottom: 16 }}>🎉</div>
        <div style={{ fontSize: '1.2rem', fontWeight: 800, marginBottom: 8 }}>Thank You!</div>
        <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: 24 }}>Your {stars}★ review helps us improve ConnectX for everyone.</div>
        <button className="btn-primary" onClick={onClose}>Done</button>
      </motion.div>
    </div>
  );
  return (
    <div className="profile-overlay" onClick={onClose}>
      <motion.div className="rate-card" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} onClick={e => e.stopPropagation()}>
        <div className="rate-logo"><Video size={28} /></div>
        <div style={{ fontSize: '1.2rem', fontWeight: 800, marginBottom: 4 }}>Love ConnectX?</div>
        <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: 20 }}>Tap the stars to rate your experience</div>
        <div className="stars-row" style={{ marginBottom: 8 }}>
          {[1,2,3,4,5].map(s => (
            <button key={s} className={`star-btn ${stars >= s ? 'lit' : ''}`} onClick={() => setStars(s)}>⭐</button>
          ))}
        </div>
        {stars > 0 && <div style={{ fontWeight: 700, color: 'var(--warning)', marginBottom: 16, fontSize: '0.9rem' }}>{labels[stars]}</div>}
        <textarea
          className="form-input"
          style={{ height: 80, resize: 'none', marginBottom: 16, fontSize: '0.85rem' }}
          placeholder="Write a review (optional)…"
          value={review}
          onChange={e => setReview(e.target.value)}
        />
        <button className="btn-primary" style={{ opacity: stars ? 1 : 0.4 }} onClick={handleSubmit}>Submit Review</button>
        <button className="report-cancel-btn" style={{ marginTop: 10 }} onClick={onClose}>Skip</button>
      </motion.div>
    </div>
  );
}

// Share App Sheet
function ShareAppSheet({ onClose, onToast }) {
  const shareUrl = 'https://connectx.app';
  const shareText = '🎯 Connect with amazing people on ConnectX! Video calls @ ₹5/min. Try now: ';
  const platforms = [
    { icon: '📱', label: 'WhatsApp', action: () => window.open(`https://wa.me/?text=${encodeURIComponent(shareText + shareUrl)}`, '_blank') },
    { icon: '📸', label: 'Instagram', action: () => { navigator.clipboard.writeText(shareUrl); onToast('Link copied! Paste on Instagram', 'success'); } },
    { icon: '🐦', label: 'Twitter / X', action: () => window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`, '_blank') },
    { icon: '📧', label: 'Email', action: () => window.open(`mailto:?subject=Try ConnectX!&body=${encodeURIComponent(shareText + shareUrl)}`) },
    { icon: '📋', label: 'Copy Link', action: () => { navigator.clipboard.writeText(shareUrl); onToast('✅ Link copied to clipboard!', 'success'); onClose(); } },
  ];
  const handleNativeShare = async () => {
    if (navigator.share) {
      try { await navigator.share({ title: 'ConnectX', text: shareText, url: shareUrl }); onClose(); }
      catch (e) { /* cancelled */ }
    } else { navigator.clipboard.writeText(shareUrl); onToast('✅ Link copied!', 'success'); onClose(); }
  };
  return (
    <div className="profile-sheet-bg" onClick={onClose}>
      <motion.div className="profile-sheet" onClick={e => e.stopPropagation()}
        initial={{ y: 300 }} animate={{ y: 0 }} exit={{ y: 300 }}>
        <div className="report-sheet-handle" />
        <div className="report-sheet-title">📲 Share ConnectX</div>
        <div className="report-sheet-sub">Help your friends discover ConnectX!</div>
        <button className="btn-primary" style={{ marginBottom: 16 }} onClick={handleNativeShare}>🔗 Share Now</button>
        {platforms.map((p, i) => (
          <button key={i} className="report-reason-btn" onClick={() => { p.action(); }}>
            <span style={{ fontSize: '1.2rem' }}>{p.icon}</span> {p.label}
          </button>
        ))}
        <button className="report-cancel-btn" style={{ marginTop: 4 }} onClick={onClose}>Cancel</button>
      </motion.div>
    </div>
  );
}

// Contact Us Sheet
function ContactUsSheet({ user, onClose, onToast }) {
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const categories = ['💳 Payment Issue', '🔒 Account Problem', '🚨 Report Abuse', '📞 Call Quality', '🤔 General Query'];
  const handleSend = () => {
    if (!subject || !message.trim()) return;
    setSent(true);
    setTimeout(() => { onToast('✅ Message sent! We\'ll reply within 24hrs', 'success'); onClose(); }, 1500);
  };
  return (
    <div className="profile-sheet-bg" onClick={onClose}>
      <motion.div className="profile-sheet" onClick={e => e.stopPropagation()}
        initial={{ y: 300 }} animate={{ y: 0 }} exit={{ y: 300 }}
        style={{ maxHeight: '85vh', overflowY: 'auto' }}>
        <div className="report-sheet-handle" />
        <div className="report-sheet-title">✉️ Contact Us</div>
        <div className="report-sheet-sub">We reply within 24 hours • support@connectx.app</div>
        {sent ? (
          <div style={{ textAlign: 'center', padding: '40px 0' }}>
            <div style={{ fontSize: '2.5rem', marginBottom: 12 }}>📨</div>
            <div style={{ fontWeight: 700 }}>Message Sent!</div>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: 8 }}>We'll get back to you soon.</div>
          </div>
        ) : (
          <>
            <div className="form-group" style={{ marginTop: 8 }}>
              <label className="form-label">Category</label>
              <div className="cat-select-row">
                {categories.map(c => (
                  <button key={c} className={`cat-select-btn ${subject === c ? 'active' : ''}`} onClick={() => setSubject(c)}>{c}</button>
                ))}
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Your Phone</label>
              <input className="form-input" value={user.phone || ''} readOnly style={{ opacity: 0.6 }} />
            </div>
            <div className="form-group">
              <label className="form-label">Message</label>
              <textarea
                className="form-input"
                style={{ height: 100, resize: 'none', fontSize: '0.9rem' }}
                placeholder="Describe your issue…"
                value={message}
                onChange={e => setMessage(e.target.value)}
              />
            </div>
            <button className="btn-primary" style={{ opacity: subject && message.trim() ? 1 : 0.4 }} onClick={handleSend}>📤 Send Message</button>
            <button className="report-cancel-btn" style={{ marginTop: 10 }} onClick={onClose}>Cancel</button>
          </>
        )}
      </motion.div>
    </div>
  );
}

// Logout Confirm Sheet
function LogoutConfirmSheet({ onConfirm, onClose }) {
  return (
    <div className="profile-sheet-bg" onClick={onClose}>
      <motion.div className="profile-sheet" onClick={e => e.stopPropagation()}
        initial={{ y: 200 }} animate={{ y: 0 }} exit={{ y: 200 }}>
        <div className="report-sheet-handle" />
        <div style={{ textAlign: 'center', padding: '8px 0 20px' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: 12 }}>👋</div>
          <div style={{ fontSize: '1.2rem', fontWeight: 800, marginBottom: 8 }}>Logout?</div>
          <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>You'll need to login again to make calls and access your wallet.</div>
        </div>
        <button className="btn-primary" style={{ background: 'var(--danger)', boxShadow: '0 8px 24px rgba(239,68,68,0.4)' }} onClick={onConfirm}>Yes, Logout</button>
        <button className="report-cancel-btn" style={{ marginTop: 10 }} onClick={onClose}>Stay Logged In</button>
      </motion.div>
    </div>
  );
}

// ==================
// PROFILE PAGE (FULLY WIRED)
// ==================
function ProfilePage({ user, onBack, onWallet, onLogout, onRecents, onSaveProfile, recents, onToast }) {
  const [modal, setModal] = useState(null); // 'edit'|'txn'|'lang'|'rate'|'share'|'contact'|'logout'
  const [lang, setLang] = useState(() => { try { return localStorage.getItem('cx_lang') || 'en'; } catch { return 'en'; } });
  const langLabel = { en: 'English', hi: 'Hindi', gu: 'Gujarati', mr: 'Marathi', pa: 'Punjabi', bn: 'Bengali' };

  const handleSaveProfile = (data) => {
    onSaveProfile(data);
    setModal(null);
    onToast('✅ Profile updated!', 'success');
  };
  const handleLangSelect = (code, label) => {
    localStorage.setItem('cx_lang', code);
    setLang(code);
    onToast(`🌐 Language changed to ${label}`, 'success');
  };

  const menuItems = [
    { icon: <Clock size={18} />, label: 'Recents', action: () => { onBack(); onRecents(); } },
    { icon: <TrendingUp size={18} />, label: 'Transactions', value: `${recents.length} records`, action: () => setModal('txn') },
    { icon: <Globe size={18} />, label: 'Change Language', value: langLabel[lang] || 'English', action: () => setModal('lang') },
    { icon: <Star size={18} />, label: 'Love ConnectX? Rate us', action: () => setModal('rate') },
    { icon: <Share2 size={18} />, label: 'Share App', action: () => setModal('share') },
    { icon: <Bell size={18} />, label: 'Contact Us', action: () => setModal('contact') },
  ];

  return (
    <div className="page-body">
      <div className="page-header">
        <button className="back-btn" onClick={onBack}><ArrowLeft size={18} /></button>
        <div className="page-title">My Profile</div>
        <div style={{ marginLeft: 'auto' }}>
          <div className="balance-chip" onClick={onWallet} style={{ cursor: 'pointer' }}>
            <span>₹{user.balance}</span>
            <div className="plus-icon">+</div>
          </div>
        </div>
      </div>

      <div className="profile-hero animate-in">
        <div className="profile-hero-bg" />
        <div className="profile-avatar-wrap" onClick={() => setModal('edit')} style={{ cursor: 'pointer' }}>
          <AvatarDisplay avatarId={user.avatar} size={90} style={{ border: '4px solid var(--primary)', boxShadow: '0 0 30px rgba(124,58,237,0.5)' }} />
          <div className="profile-edit-icon"><Edit size={12} color="white" /></div>
        </div>
        <div className="profile-name">{user.name}</div>
        <div className="profile-since">Member since {user.joinDate}</div>
        <div style={{ marginTop: 6, fontSize: '0.78rem', color: 'var(--text-muted)' }}>📱 {user.phone || 'No phone linked'}</div>
      </div>

      <div className="stats-row animate-in-delay-1">
        <div className="stat-card">
          <div className="stat-val">{user.totalCalls || 0}</div>
          <div className="stat-key">Total Calls</div>
        </div>
        <div className="stat-card">
          <div className="stat-val">₹{user.totalSpent || 0}</div>
          <div className="stat-key">Total Spent</div>
        </div>
        <div className="stat-card">
          <div className="stat-val">₹{user.balance}</div>
          <div className="stat-key">Balance</div>
        </div>
      </div>

      <div className="profile-actions animate-in-delay-2">
        <button className="btn-outline" onClick={() => setModal('edit')}>✏️ Edit Profile</button>
        <button className="btn-filled" onClick={onWallet}>💳 Add Balance</button>
      </div>

      <div className="profile-menu animate-in-delay-3">
        {menuItems.map((item, i) => (
          <div key={i} className="menu-item" onClick={item.action}>
            <div className="menu-icon">{item.icon}</div>
            <div className="menu-label">{item.label}</div>
            {item.value && <div className="menu-value">{item.value}</div>}
            <div className="menu-arrow"><ChevronRight size={18} /></div>
          </div>
        ))}
        <div className="menu-item" onClick={() => setModal('logout')} style={{ borderBottom: 'none' }}>
          <div className="menu-icon" style={{ background: 'rgba(239,68,68,0.15)', color: 'var(--danger)' }}><LogOut size={18} /></div>
          <div className="menu-label" style={{ color: 'var(--danger)' }}>Logout</div>
          <div className="menu-arrow"><ChevronRight size={18} /></div>
        </div>
      </div>

      <div className="safe-note">
        <CheckCircle size={16} />
        100% Safe and Private
      </div>

      {/* All Modals */}
      <AnimatePresence>
        {modal === 'edit' && <EditProfileSheet user={user} onSave={handleSaveProfile} onClose={() => setModal(null)} />}
        {modal === 'txn' && <TransactionsModal recents={recents} onClose={() => setModal(null)} />}
        {modal === 'lang' && <LanguageSheet current={lang} onSelect={handleLangSelect} onClose={() => setModal(null)} />}
        {modal === 'rate' && <RateAppModal onClose={() => setModal(null)} />}
        {modal === 'share' && <ShareAppSheet onClose={() => setModal(null)} onToast={onToast} />}
        {modal === 'contact' && <ContactUsSheet user={user} onClose={() => setModal(null)} onToast={onToast} />}
        {modal === 'logout' && <LogoutConfirmSheet onConfirm={onLogout} onClose={() => setModal(null)} />}
      </AnimatePresence>
    </div>
  );
}

// ==================
// TOAST DISPLAY
// ==================
function ToastDisplay({ toasts }) {
  return (
    <div className="toast-container">
      <AnimatePresence>
        {toasts.map(t => (
          <motion.div
            key={t.id}
            className={`toast ${t.type}`}
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -20, opacity: 0 }}
          >
            {t.type === 'success' ? <CheckCircle size={16} /> : t.type === 'error' ? <AlertTriangle size={16} /> : <Zap size={16} />}
            {t.msg}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

// ==================
// MAIN APP
// ==================
export default function App() {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('cx_user')); } catch { return null; }
  });
  const [banned, setBannedState] = useState(() => isBanned());
  const [page, setPage] = useState('home');
  const [callingExpert, setCallingExpert] = useState(null);
  const [showCalling, setShowCalling] = useState(false);
  const [showRating, setShowRating] = useState(false);
  const [lastCall, setLastCall] = useState({ duration: 0, cost: 0 });
  const [showLowBalance, setShowLowBalance] = useState(false);
  const [incomingExpert, setIncomingExpert] = useState(null);
  const [recents, setRecents] = useState(() => {
    try { return JSON.parse(localStorage.getItem('cx_recents')) || INITIAL_RECENTS; } catch { return INITIAL_RECENTS; }
  });
  const { toasts, show: showToast } = useToast();

  // Simulate random incoming call every ~25 seconds
  useEffect(() => {
    if (!user || showCalling || banned) return;
    const t = setTimeout(() => {
      const randomExpert = EXPERTS[Math.floor(Math.random() * EXPERTS.length)];
      setIncomingExpert(randomExpert);
      setTimeout(() => setIncomingExpert(null), 12000);
    }, 25000 + Math.random() * 10000);
    return () => clearTimeout(t);
  }, [user, showCalling, recents, banned]);

  const saveUser = (u) => {
    localStorage.setItem('cx_user', JSON.stringify(u));
    setUser(u);
  };

  const handleLogin = (u) => {
    if (isBanned()) { setBannedState(true); return; }
    saveUser(u);
    showToast(`Welcome ${u.name}! 🎉`, 'success');
  };

  const handleAutoBan = () => {
    setShowCalling(false);
    setBannedState(true);
    showToast('🚫 Account suspended due to abuse violations', 'error');
  };

  const handleAppeal = () => {
    // In production: open appeal form / email
    alert('📧 Appeal submitted! Our team will review within 24–48 hours. Email: safety@connectx.app');
  };

  const handleCall = (expert) => {
    if (!user || banned) return;
    if (user.balance < expert.rate) {
      setShowLowBalance(true);
      return;
    }
    setCallingExpert(expert);
    setShowCalling(true);
    setIncomingExpert(null);
  };

  const handleCallEnd = (duration, cost) => {
    setShowCalling(false);
    if (!user) return;
    const actualCost = Math.min(cost, user.balance);
    const newBalance = Math.max(0, parseFloat((user.balance - actualCost).toFixed(2)));
    const updatedUser = {
      ...user,
      balance: newBalance,
      totalCalls: (user.totalCalls || 0) + 1,
      totalSpent: parseFloat(((user.totalSpent || 0) + actualCost).toFixed(2)),
    };
    saveUser(updatedUser);
    setLastCall({ duration, cost: actualCost });
    if (duration > 10) {
      const newRecent = {
        id: Date.now(),
        expertId: callingExpert.id,
        duration,
        cost: actualCost,
        type: 'out',
        time: 'Just now',
      };
      const updated = [newRecent, ...recents.slice(0, 19)];
      setRecents(updated);
      localStorage.setItem('cx_recents', JSON.stringify(updated));
    }
    if (duration > 5) setShowRating(true);
    showToast(`Call ended • ₹${actualCost} deducted`, 'info');
  };

  const handleAddBalance = (pack) => {
    const bonus = pack.cashback ? Math.round(pack.amount * 0.4) : Math.round(pack.amount * (parseInt(pack.extra || '0') / 100));
    const added = pack.amount + bonus;
    const updated = { ...user, balance: parseFloat((user.balance + added).toFixed(2)) };
    saveUser(updated);
    showToast(`₹${added} added to your wallet! 🎉`, 'success');
    setPage('home');
    setShowLowBalance(false);
  };

  const handleLogout = () => {
    localStorage.removeItem('cx_user');
    setUser(null);
    showToast('Logged out successfully', 'info');
  };

  // ── Banned screen ──
  if (banned) {
    return (
      <div className="app-shell">
        <AutoBanScreen onAppeal={handleAppeal} />
        <ToastDisplay toasts={toasts} />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="app-shell">
        <AuthScreen onLogin={handleLogin} />
        <ToastDisplay toasts={toasts} />
      </div>
    );
  }

  return (
    <div className="app-shell">
      <ToastDisplay toasts={toasts} />

      {/* Calling Screen */}
      <CallingScreen
        expert={callingExpert}
        user={user}
        show={showCalling}
        onEnd={handleCallEnd}
        onAutoBan={handleAutoBan}
      />

      {/* Low Balance Modal */}
      <AnimatePresence>
        {showLowBalance && (
          <LowBalanceModal
            onAddBalance={() => { setShowLowBalance(false); setPage('wallet'); }}
            onClose={() => setShowLowBalance(false)}
          />
        )}
      </AnimatePresence>

      {/* Rating Modal */}
      <AnimatePresence>
        {showRating && callingExpert && (
          <RatingModal
            expert={callingExpert}
            duration={lastCall.duration}
            cost={lastCall.cost}
            onClose={() => { setShowRating(false); setCallingExpert(null); }}
          />
        )}
      </AnimatePresence>

      {/* Incoming Call */}
      <AnimatePresence>
        {incomingExpert && !showCalling && (
          <IncomingCall
            expert={incomingExpert}
            onAccept={() => handleCall(incomingExpert)}
            onDecline={() => { setIncomingExpert(null); showToast('Call declined', 'info'); }}
          />
        )}
      </AnimatePresence>

      {/* Pages */}
      {!showCalling && (
        <>
          {page === 'home' && (
            <>
              <TopHeader user={user} onWallet={() => setPage('wallet')} onProfile={() => setPage('profile')} />
              <HomePage user={user} onCall={handleCall} onWallet={() => setPage('wallet')} />
            </>
          )}
          {page === 'wallet' && (
            <WalletPage
              user={user}
              onBack={() => setPage('home')}
              onAddBalance={handleAddBalance}
              recents={recents}
            />
          )}
          {page === 'profile' && (
            <ProfilePage
              user={user}
              onBack={() => setPage('home')}
              onWallet={() => setPage('wallet')}
              onLogout={handleLogout}
              onRecents={() => setPage('recents')}
              recents={recents}
              onToast={showToast}
              onSaveProfile={(data) => {
                const updated = { ...user, ...data };
                saveUser(updated);
              }}
            />
          )}
          {page === 'recents' && (
            <>
              <div className="top-header">
                <div className="header-logo">Recent Calls</div>
              </div>
              <RecentsPage user={user} recents={recents} onCall={handleCall} />
            </>
          )}

          {/* Bottom Nav */}
          <div className="bottom-nav">
            <button className={`nav-item ${page === 'home' ? 'active' : ''}`} onClick={() => setPage('home')}>
              <Home size={22} />
              <span>Home</span>
            </button>
            <button className={`nav-item ${page === 'recents' ? 'active' : ''}`} onClick={() => setPage('recents')}>
              <Clock size={22} />
              <span>Recents</span>
            </button>
            <button className={`nav-item ${page === 'wallet' ? 'active' : ''}`} onClick={() => setPage('wallet')}>
              <Wallet size={22} />
              <span>Wallet</span>
            </button>
            <button className={`nav-item ${page === 'profile' ? 'active' : ''}`} onClick={() => setPage('profile')}>
              <User size={22} />
              <span>Profile</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
