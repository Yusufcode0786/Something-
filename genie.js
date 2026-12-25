// =============================================================
// genie.js — Unified Lesson-Only "Hello Genie" Voice Tutor (v17)
// =============================================================
// Architecture:
// 1. Strict Single-Voice Lock:
//    - With Gemini API Key: 100% locked to Gemini Native AI TTS
//      (voice 'Leda' — sweet young child-like Hindi/Hinglish voice)
//      across ALL paragraphs, check-ins, quizzes, and AI answers.
//    - Without API Key (Offline): Studio MP3s + soft female hi-IN TTS.
// 2. Zero Speech Cut-Offs:
//    - Safe 150ms post-cancel delay, sentence-level chunking,
//      3-tick idle watchdog, Chrome 10s keepalive, 600ms breathing
//      gap before check-in, and AbortController cleanup.
// 3. "Hello Genie" Wake-Word + Zero-Overlap Mic Mutex:
//    - Lesson opens calmly in OFF state (zero mic ON/OFF blinking!).
//    - Tap mic button to toggle "Hello Genie" Wake-Word Standby.
//    - Supports single-breath ("Hello Genie, loop kya hai?") and
//      two-step ("Hello Genie" -> "Haan bolo!" -> 12s awake window).
//    - Hard mutex stops mic BEFORE any AI/TTS fetch or speech.
// 4. Reliable Doubt Bar Typing:
//    - Synchronous AudioContext unlock on submit, visible API errors,
//      and zero false-positive command hijacking.

const GENIE_CONFIG = {
    name: localStorage.getItem('genie_name') || 'Genie',
    defaultAssetIdle: 'assets/genie.png',
    defaultAssetHalf: 'assets/genie-half.png',
    defaultAssetTalk: 'assets/genie-talk.png',
    customIdleData: localStorage.getItem('genie_img_idle') || '',
    customTalkData: localStorage.getItem('genie_img_talk') || '',
    studioAudio: {
        welcome: 'assets/audio/genie_welcome.mp3',
        checkin: 'assets/audio/genie_checkin.mp3',
        reallife: 'assets/audio/genie_reallife.mp3',
        'step-0': 'assets/audio/genie_step_0.mp3',
        'step-1': 'assets/audio/genie_step_1.mp3',
        'step-2': 'assets/audio/genie_step_2.mp3',
        'step-3': 'assets/audio/genie_step_3.mp3',
        'step-4': 'assets/audio/genie_step_4.mp3'
    }
};

const DEFAULT_GENIE_VOICE_PROMPT = 'Speak in a sweet, magical, child-like friendly young Genie voice: soft warm tone, slight smile in the voice, gentle pacing, clear Hindi and Hinglish pronunciation, light giggly lift on fun words, subtle whispery surprise sparkle.';
const GENIE_TTS_MODELS = ['gemini-2.5-flash-preview-tts'];
const genieTtsCache = new Map();

// Unicode-safe "Hello Genie" wake-word matcher (English + Devanagari + Android hi-IN ASR variants)
const WAKE_WORD_RE = new RegExp(
    '(?:^|[\\s,।.!?])' +
    '(?:' +
        '(?:(?:hello|hey|hi|ok|okay|suno|sun)\\s+)?(?:genie|gini|jini|jeanie|jinni|jeeni|genee)|' +
        '(?:(?:सुनो|हेलो|हैलो|हे|ओके)\\s+)?जिनी|' +
        '(?:(?:सुनो|हेलो|हैलो|हे|ओके)\\s+)?जीनी' +
    ')' +
    '(?=[\\s,।.!?:;-]|$)',
    'iu'
);

const WAKE_AWAKE_WINDOW_MS = 12000;
const MIC_MIN_START_GAP_MS = 1500;
const ECHO_TAIL_GUARD_MS   = 500;

let genieVoice = null;
let genieRate = parseFloat(localStorage.getItem('genie_rate') || '1.0');
let genieLipTimer = null;
let genieWordTimer = null;
let genieFallbackTimer = null;
let genieKeepaliveTimer = null;
let genieAudioEl = null;
let genieAudioCtx = null;
let genieActiveQuiz = null;
let genieReadAllMode = false;
let genieConvState = 'idle';          // 'idle' | 'checkin' | 'quiz'
let genieCurrentEl = null;
let genieLastSide = 'right';
let genieResizeTimer = null;

// Strict 4-state Mic Mutex: 'OFF' | 'WAKE_STANDBY' | 'AWAKE_LISTENING' | 'BUSY_SPEAKING'
let genieMicState = 'OFF';
let genieWakeEnabled = false;
let genieRecognition = null;
let genieRecSessionId = 0;
let genieRecRestartTimer = null;
let genieAwakeTimer = null;
let genieNoSpeechStreak = 0;
let genieNetworkErrors = 0;
let genieLastStartTs = 0;
let genieLastFinalText = '';
let genieLastFinalTs = 0;
let genieMicUnsupportedNotified = false;
let genieTouchEndTs = 0;

// Speech session & fetch cancellation state
let gGen = 0;
let gBusy = false;
let gHistory = [];
let gActiveFetchCtrl = null;
let gLastCancelAt = 0;

// --- 0. HELPERS & LESSON GUARD ---
function isTheoryScreenOpen() {
    if (document.body.classList.contains('auth-locked')) return false;
    const t = document.getElementById('theory-screen');
    return !!t && t.style.display !== 'none' && getComputedStyle(t).display !== 'none';
}

function updateGenieKeyBtn() {
    const btn = document.getElementById('genie-key-btn');
    if (!btn) return;
    const hasKey = (localStorage.getItem('gemini_api_key') || '').trim().length > 10;
    btn.style.display = hasKey ? 'none' : 'inline-flex';
}

function parseWakeUtterance(raw) {
    const clean = String(raw || '').trim();
    const m = clean.match(WAKE_WORD_RE);
    if (!m || m.index === undefined) return { matched: false, query: '' };
    const after = clean.slice(m.index + m[0].length)
        .replace(/^[\s,।.!?:;-]+/, '')
        .trim();
    return { matched: true, query: after };
}

// --- 1. AUDIO CONTEXT & SUBTLE CHIMES ---
function getGenieAudioCtx() {
    try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        if (!genieAudioCtx) genieAudioCtx = new AC();
        if (genieAudioCtx.state === 'suspended') genieAudioCtx.resume();
        return genieAudioCtx;
    } catch (e) { return null; }
}

function playGenieChime(kind) {
    const ctx = getGenieAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    if (kind === 'alert') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(340, now + 0.16);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
        osc.start(now); osc.stop(now + 0.19);
    } else if (kind === 'success') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523, now);
        osc.frequency.setValueAtTime(659, now + 0.08);
        osc.frequency.setValueAtTime(784, now + 0.16);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.start(now); osc.stop(now + 0.28);
    } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(480, now);
        osc.frequency.exponentialRampToValueAtTime(660, now + 0.08);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.start(now); osc.stop(now + 0.1);
    }
}

// --- 2. LIP-SYNC & SPEAKING ANIMATION ---
function startGenieLipSync(spokenText) {
    stopGenieLipSync(true);
    if (typeof setGenieState === 'function') setGenieState('speaking', spokenText);
    const shapes = ['small', 'open', 'round', 'open', 'small', 'closed'];
    const bars = document.querySelectorAll('#genie-wave span');
    let step = 0;
    genieLipTimer = setInterval(() => {
        const s = shapes[step % shapes.length];
        if (typeof setGenieMouth === 'function') setGenieMouth(s);
        bars.forEach((b, i) => {
            b.style.height = (s === 'closed' ? 4 : (5 + ((step * 5 + i * 7) % 10))) + 'px';
        });
        step++;
    }, 110);
}

function stopGenieLipSync(keepState) {
    if (genieLipTimer) { clearInterval(genieLipTimer); genieLipTimer = null; }
    if (typeof setGenieMouth === 'function') setGenieMouth('closed');
    document.querySelectorAll('#genie-wave span').forEach(b => { b.style.height = '4px'; });
    if (!keepState && typeof setGenieState === 'function') {
        if (!isTheoryScreenOpen()) setGenieState('hidden');
        else if (genieMicState === 'AWAKE_LISTENING') setGenieState('listening');
        else if (genieMicState === 'WAKE_STANDBY') setGenieState('standby');
        else setGenieState('idle');
    }
}

// --- 3. STRICT ZERO-OVERLAP MIC MUTEX & WAKE-WORD ENGINE ---
function clearMicTimers() {
    if (genieRecRestartTimer) { clearTimeout(genieRecRestartTimer); genieRecRestartTimer = null; }
    if (genieAwakeTimer) { clearTimeout(genieAwakeTimer); genieAwakeTimer = null; }
}

function hardStopRecognition() {
    genieRecSessionId++;
    if (genieRecRestartTimer) { clearTimeout(genieRecRestartTimer); genieRecRestartTimer = null; }
    const old = genieRecognition;
    genieRecognition = null;
    if (old) {
        try {
            old.onstart = old.onresult = old.onerror = old.onend = null;
            if (typeof old.abort === 'function') old.abort();
            else if (typeof old.stop === 'function') old.stop();
        } catch (e) {}
    }
}

function pauseLiveVoiceTracking() {
    clearMicTimers();
    hardStopRecognition();
    syncMicVisuals();
}

function syncMicVisuals() {
    const micBtn = document.getElementById('genie-mic-btn');
    const anchor = document.getElementById('genie-anchor');

    if (micBtn) {
        micBtn.dataset.micState = genieMicState;
        micBtn.classList.remove('listening-active', 'wake-standby', 'mic-busy');
        if (genieMicState === 'WAKE_STANDBY') {
            micBtn.classList.add('wake-standby');
            micBtn.setAttribute('aria-pressed', 'true');
            micBtn.title = T('"Hello Genie" mode ON — band karne ke liye tap karein', '"Hello Genie" standby ON — tap to turn off');
        } else if (genieMicState === 'AWAKE_LISTENING') {
            micBtn.classList.add('listening-active');
            micBtn.setAttribute('aria-pressed', 'true');
            micBtn.title = T('Sun raha hoon... apna sawaal bolein', 'Listening... ask your question');
        } else if (genieMicState === 'BUSY_SPEAKING') {
            micBtn.classList.add('mic-busy');
            micBtn.setAttribute('aria-pressed', 'true');
            micBtn.title = T('Genie bol raha hai (mic paused)', 'Genie is speaking (mic paused)');
        } else {
            micBtn.setAttribute('aria-pressed', 'false');
            micBtn.title = T('Tap karein: "Hello Genie" wake mode ON/OFF', 'Tap to toggle "Hello Genie" wake mode');
        }
    }

    if (anchor) {
        anchor.dataset.micState = genieMicState;
        anchor.classList.toggle('genie-standby', genieMicState === 'WAKE_STANDBY');
        anchor.title = genieMicState === 'WAKE_STANDBY'
            ? T('Tap karein ya "Hello Genie" bolein', 'Tap or say "Hello Genie"')
            : T('Tap karein: Genie se poochhein', 'Tap to ask Genie');
    }

    if (typeof setGenieState === 'function' && isTheoryScreenOpen()) {
        if (genieMicState === 'AWAKE_LISTENING') setGenieState('listening');
        else if (genieMicState === 'WAKE_STANDBY' && !gBusy) setGenieState('standby');
        else if (genieMicState === 'OFF' && !gBusy && window.genieState !== 'speaking' && window.genieState !== 'thinking') {
            setGenieState('idle');
        }
    }
}

function setMicState(nextState) {
    if (!isTheoryScreenOpen() && nextState !== 'OFF') nextState = 'OFF';
    genieMicState = nextState;

    if (nextState === 'OFF') {
        clearMicTimers();
        hardStopRecognition();
        syncMicVisuals();
        return;
    }

    if (nextState === 'BUSY_SPEAKING') {
        clearMicTimers();
        hardStopRecognition();
        gBusy = true;
        syncMicVisuals();
        return;
    }

    if (nextState === 'WAKE_STANDBY') {
        if (genieAwakeTimer) { clearTimeout(genieAwakeTimer); genieAwakeTimer = null; }
        gBusy = false;
        syncMicVisuals();
        scheduleRecognitionStart(0);
        return;
    }

    if (nextState === 'AWAKE_LISTENING') {
        gBusy = false;
        if (genieAwakeTimer) clearTimeout(genieAwakeTimer);
        genieAwakeTimer = setTimeout(() => {
            if (genieMicState === 'AWAKE_LISTENING' && !gBusy && isTheoryScreenOpen()) {
                setMicState(genieWakeEnabled ? 'WAKE_STANDBY' : 'OFF');
            }
        }, WAKE_AWAKE_WINDOW_MS);
        syncMicVisuals();
        scheduleRecognitionStart(0);
    }
}

function enterBusySpeaking() {
    setMicState('BUSY_SPEAKING');
}

function exitBusySpeaking(id, preferredNext) {
    if (id !== gGen) return;
    gBusy = false;
    if (!isTheoryScreenOpen()) { setMicState('OFF'); return; }
    const next = preferredNext || (genieWakeEnabled ? 'WAKE_STANDBY' : 'OFF');
    clearMicTimers();
    genieMicState = next;
    syncMicVisuals();
    if (next === 'WAKE_STANDBY' || next === 'AWAKE_LISTENING') {
        genieRecRestartTimer = setTimeout(() => {
            genieRecRestartTimer = null;
            if (id !== gGen || gBusy || !isTheoryScreenOpen()) return;
            if (genieMicState === 'AWAKE_LISTENING') setMicState('AWAKE_LISTENING');
            else if (genieMicState === 'WAKE_STANDBY') scheduleRecognitionStart(0);
        }, ECHO_TAIL_GUARD_MS);
    }
}

function scheduleRecognitionStart(extraDelayMs) {
    if (genieRecRestartTimer) { clearTimeout(genieRecRestartTimer); genieRecRestartTimer = null; }
    if (!isTheoryScreenOpen() || gBusy || document.hidden || genieRecognition) return;
    if (genieMicState !== 'WAKE_STANDBY' && genieMicState !== 'AWAKE_LISTENING') return;

    const sinceLast = Date.now() - genieLastStartTs;
    const minWait = Math.max(0, MIC_MIN_START_GAP_MS - sinceLast);
    const delay = Math.max(extraDelayMs || 0, minWait);

    genieRecRestartTimer = setTimeout(() => {
        genieRecRestartTimer = null;
        startLiveVoiceTracking();
    }, delay);
}

function startLiveVoiceTracking() {
    if (!isTheoryScreenOpen() || gBusy || document.hidden) return;
    if (genieMicState !== 'WAKE_STANDBY' && genieMicState !== 'AWAKE_LISTENING') return;

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR || location.protocol === 'file:') {
        genieWakeEnabled = false;
        setMicState('OFF');
        if (!genieMicUnsupportedNotified) {
            genieMicUnsupportedNotified = true;
            showGenieCaption(
                '🎙️ Voice Info',
                T('Live voice ke liye app ko Chrome (HTTPS) par kholein. Abhi neeche box mein sawaal likh kar poochh sakte hain.', 'Open in Chrome (HTTPS) for live voice. For now, type your question below.'),
                [],
                false
            );
        }
        return;
    }

    hardStopRecognition();
    const sessionId = ++genieRecSessionId;
    const rec = new SR();
    rec.lang = (typeof uiLang !== 'undefined' && uiLang === 'en') ? 'en-IN' : 'hi-IN';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    genieRecognition = rec;
    genieLastStartTs = Date.now();

    const isStale = () => (
        rec !== genieRecognition ||
        sessionId !== genieRecSessionId ||
        gBusy ||
        genieMicState === 'BUSY_SPEAKING' ||
        !isTheoryScreenOpen()
    );

    rec.onstart = () => {
        if (isStale()) return;
        // Do NOT reset genieNoSpeechStreak here — only on real transcripts!
        syncMicVisuals();
    };

    rec.onresult = (e) => {
        if (isStale()) return;
        let finalTxt = '';
        let interimTxt = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
            const t = e.results[i][0].transcript;
            if (e.results[i].isFinal) finalTxt += t;
            else interimTxt += t;
        }
        const trimmedInterim = interimTxt.trim();
        const trimmedFinal = finalTxt.trim();

        if (trimmedInterim || trimmedFinal) {
            genieNoSpeechStreak = 0;
            genieNetworkErrors = 0;
        }

        // Only show live interim captions when actively awake (stay completely silent in WAKE_STANDBY)
        if (genieMicState === 'AWAKE_LISTENING' && trimmedInterim) {
            showGenieCaption('🎙️ Sun raha hoon...', '"' + trimmedInterim + '"', [], false);
        }

        if (!trimmedFinal) return;

        // Deduplicate rapid repeated final results in continuous mode
        const now = Date.now();
        if (trimmedFinal === genieLastFinalText && now - genieLastFinalTs < 1500) return;
        genieLastFinalText = trimmedFinal;
        genieLastFinalTs = now;

        if (genieMicState === 'WAKE_STANDBY') {
            const hit = parseWakeUtterance(trimmedFinal);
            if (!hit.matched) return; // Ignore all background speech!

            if (hit.query.length >= 2) {
                // Single-breath: "Hello Genie, variable kya hota hai?"
                enterBusySpeaking();
                handleStudentSpokenReply(hit.query, false);
            } else {
                // Two-step: "Hello Genie" -> chime + "Haan bolo!" -> 12s awake window
                playGenieChime('pop');
                showGenieCaption('🎙️ Haan bolo!', T('Haan dost, bolo kya sawaal hai?', 'Yes, listening! What is your question?'), [], false);
                genieSpeak(T('Haan bolo dost!', 'Yes, tell me!'), {
                    skipStudio: true,
                    onDone: () => exitBusySpeaking(gGen, 'AWAKE_LISTENING')
                });
            }
            return;
        }

        if (genieMicState === 'AWAKE_LISTENING') {
            const hit = parseWakeUtterance(trimmedFinal);
            const command = (hit.matched && hit.query) ? hit.query : trimmedFinal;
            if (!command) return;
            enterBusySpeaking();
            handleStudentSpokenReply(command, false);
        }
    };

    rec.onerror = (ev) => {
        if (isStale()) return;
        const err = ev && ev.error ? ev.error : '';
        if (err === 'not-allowed' || err === 'service-not-allowed' || err === 'audio-capture') {
            genieWakeEnabled = false;
            setMicState('OFF');
            showGenieCaption(
                '🎤 Mic',
                T('Is preview mein browser mic block karta hai — "Hello Genie" voice ke liye Chrome (HTTPS) par kholein. Abhi neeche box mein sawaal likhein.', 'This preview blocks mic access — open in Chrome (HTTPS) for "Hello Genie" voice. For now, type below.'),
                [],
                false
            );
            return;
        }
        if (err === 'network') {
            genieNetworkErrors++;
            if (genieNetworkErrors >= 3) {
                genieWakeEnabled = false;
                setMicState('OFF');
                showGenieCaption('🎤 Mic', T('Mic network error. Internet check karein ya neeche type karein.', 'Mic network error. Check internet or type below.'), [], false);
            }
            return;
        }
        if (err === 'no-speech' || err === 'aborted') {
            genieNoSpeechStreak++;
        }
    };

    rec.onend = () => {
        if (rec !== genieRecognition || sessionId !== genieRecSessionId) return;
        genieRecognition = null;

        if (gBusy || genieMicState === 'BUSY_SPEAKING' || !isTheoryScreenOpen() || document.hidden) {
            return;
        }
        if (genieMicState === 'WAKE_STANDBY' || genieMicState === 'AWAKE_LISTENING') {
            // Calm exponential backoff: 1.5s -> 2.4s -> 3.8s -> 6.1s -> 9.8s -> 15s (zero rapid blinking!)
            const delay = Math.min(15000, Math.round(MIC_MIN_START_GAP_MS * Math.pow(1.6, Math.min(genieNoSpeechStreak, 5))));
            scheduleRecognitionStart(delay);
        }
    };

    try {
        rec.start();
    } catch (e) {
        if (rec === genieRecognition) genieRecognition = null;
        genieNoSpeechStreak++;
        if (genieNoSpeechStreak < 6) scheduleRecognitionStart(2500);
        else { genieWakeEnabled = false; setMicState('OFF'); }
    }
}

document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        hardStopRecognition();
    } else if (isTheoryScreenOpen() && !gBusy && (genieMicState === 'WAKE_STANDBY' || genieMicState === 'AWAKE_LISTENING')) {
        scheduleRecognitionStart(600);
    }
});

// --- 4. SINGLE-VOICE LOCKED AUDIO ENGINE (ZERO CUT-OFFS, ZERO MIXED VOICES) ---
function loadGenieVoices() {
    const sel = document.getElementById('genie-voice-select');
    if (!('speechSynthesis' in window)) {
        if (sel) sel.innerHTML = '<option value="">Chrome browser mein kholein (TTS)</option>';
        return;
    }
    const voices = window.speechSynthesis.getVoices() || [];
    const savedName = localStorage.getItem('genie_voice_name') || '';
    const sorted = [...voices].sort((a, b) => {
        const score = v => {
            const n = (v.name + ' ' + v.lang).toLowerCase();
            let s = 0;
            if (n.includes('hi-in') || n.includes('hindi')) s += 20;
            else if (n.includes('en-in') || n.includes('india')) s += 10;
            if (/female|woman|girl|swara|neerja|kalpana|lekha|heera|aditi|kavya|ananya|sangeeta/.test(n)) s += 12;
            if (n.includes('google') || n.includes('natural') || n.includes('neural')) s += 6;
            if (/male|ravi|prabhat|madhur|hemant/.test(n) && !/female/.test(n)) s -= 8;
            return s;
        };
        return score(b) - score(a);
    });
    if (sel) {
        sel.innerHTML = '';
        if (!sorted.length) {
            sel.innerHTML = '<option value="">Default Device Hindi/English Voice</option>';
        } else {
            sorted.forEach((v, i) => {
                const o = document.createElement('option');
                o.value = v.name;
                o.textContent = v.name + ' (' + v.lang + ')';
                if (savedName ? v.name === savedName : i === 0) o.selected = true;
                sel.appendChild(o);
            });
        }
    }
    if (sorted.length) {
        genieVoice = sorted.find(v => v.name === savedName) || sorted[0];
    }
}

function gCancelVoice() {
    gGen++;
    if (gActiveFetchCtrl) { try { gActiveFetchCtrl.abort(); } catch (e) {} gActiveFetchCtrl = null; }
    clearInterval(genieWordTimer); genieWordTimer = null;
    clearTimeout(genieFallbackTimer); genieFallbackTimer = null;
    clearInterval(genieKeepaliveTimer); genieKeepaliveTimer = null;
    if ('speechSynthesis' in window) {
        try {
            if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
                window.speechSynthesis.cancel();
                gLastCancelAt = Date.now();
            }
        } catch (e) {}
    }
    if (genieAudioEl) {
        try {
            genieAudioEl.onplay = null;
            genieAudioEl.onended = null;
            genieAudioEl.onerror = null;
            genieAudioEl.onloadedmetadata = null;
            genieAudioEl.pause();
            genieAudioEl.currentTime = 0;
        } catch (e) {}
        genieAudioEl = null;
    }
    stopGenieLipSync();
}

function stopGenieSpeaking(keepWakeMode) {
    genieReadAllMode = false;
    gBusy = false;
    gCancelVoice();
    resetReadableHighlights();
    const anchor = document.getElementById('genie-anchor');
    if (anchor) anchor.classList.remove('genie-alert');
    if (!keepWakeMode) {
        genieWakeEnabled = false;
        setMicState('OFF');
    } else {
        setMicState(genieWakeEnabled ? 'WAKE_STANDBY' : 'OFF');
    }
}

function pcmBase64ToWavUrl(base64Pcm, sampleRate) {
    const rate = sampleRate || 24000;
    const bin = atob(base64Pcm);
    const pcmLen = bin.length;
    const buf = new ArrayBuffer(44 + pcmLen);
    const view = new DataView(buf);
    const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + pcmLen, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, rate, true);
    view.setUint32(28, rate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, pcmLen, true);
    const out = new Uint8Array(buf, 44);
    for (let i = 0; i < pcmLen; i++) out[i] = bin.charCodeAt(i);
    return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}

function playAudioUrlSafely(id, audioUrl, text, startWordSweep, finish, fallback) {
    if (id !== gGen) return;
    try {
        const audio = new Audio(audioUrl);
        genieAudioEl = audio;
        audio.playbackRate = Math.min(1.25, Math.max(0.85, genieRate));
        const syncSweep = () => {
            if (id !== gGen) return;
            const durMs = (audio.duration && isFinite(audio.duration) && audio.duration > 0)
                ? (audio.duration * 1000) / audio.playbackRate
                : Math.max(2400, text.split(/\s+/).length * 360);
            startWordSweep(durMs);
        };
        audio.onloadedmetadata = () => { if (!audio.paused) syncSweep(); };
        audio.onplay = () => {
            if (id !== gGen) return;
            startGenieLipSync(text);
            syncSweep();
        };
        audio.onended = () => { if (id === gGen) finish(); };
        audio.onerror = () => { if (id === gGen) fallback(); };
        const p = audio.play();
        if (p && typeof p.catch === 'function') p.catch(() => { if (id === gGen) fallback(); });
    } catch (e) {
        fallback();
    }
}

function genieSpeak(text, opts) {
    opts = opts || {};
    if (!isTheoryScreenOpen()) return;
    gCancelVoice();
    enterBusySpeaking(); // Hard mutex: mic stopped BEFORE any fetch or speech!

    const id = gGen;
    const wordSpans = opts.wordSpans || [];

    const mark = (n) => {
        for (let i = 0; i < wordSpans.length; i++) {
            wordSpans[i].classList.toggle('word-now', i === n);
        }
    };

    const startWordSweep = (ms) => {
        if (!wordSpans.length) return;
        clearInterval(genieWordTimer);
        let idx = 0;
        mark(0);
        const per = Math.max(140, Math.floor(ms / wordSpans.length));
        genieWordTimer = setInterval(() => {
            if (id !== gGen) { clearInterval(genieWordTimer); return; }
            idx++;
            if (idx < wordSpans.length) mark(idx);
        }, per);
    };

    const finish = () => {
        if (id !== gGen) return;
        clearInterval(genieWordTimer); genieWordTimer = null;
        clearTimeout(genieFallbackTimer); genieFallbackTimer = null;
        clearInterval(genieKeepaliveTimer); genieKeepaliveTimer = null;
        stopGenieLipSync();
        if (typeof opts.onDone === 'function') {
            gBusy = false;
            opts.onDone();
        } else {
            exitBusySpeaking(id);
        }
    };

    // Single-Voice Lock Policy:
    // - If Gemini API Key is saved -> lock 100% of speech to Gemini AI TTS ('Leda') so ZERO voice switching!
    // - If NO Gemini API Key (offline) -> use Studio MP3s + soft female hi-IN Device TTS.
    const geminiKey = (localStorage.getItem('gemini_api_key') || '').trim();
    const useGeminiVoice = geminiKey.length > 10 && localStorage.getItem('genie_use_gemini_tts') !== '0';

    const fallbackToCloudOrDevice = () => {
        if (id !== gGen) return;
        playGeminiOrDeviceTTS(id, text, wordSpans, startWordSweep, mark, finish, useGeminiVoice, geminiKey);
    };

    if (!useGeminiVoice && !opts.skipStudio) {
        const lowerTxt = String(text || '').toLowerCase();
        let audioSrc = opts.audioSrc || (opts.audioKey && GENIE_CONFIG.studioAudio[opts.audioKey]) || '';
        if (!audioSrc) {
            if (lowerTxt.includes('samajh aaya')) audioSrc = GENIE_CONFIG.studioAudio.checkin;
            else if (lowerTxt.includes('chini') && lowerTxt.includes('dabbe')) audioSrc = GENIE_CONFIG.studioAudio.reallife;
            else if (lowerTxt.includes('namaste') && lowerTxt.includes('genie')) audioSrc = GENIE_CONFIG.studioAudio.welcome;
        }
        if (audioSrc) {
            playAudioUrlSafely(id, audioSrc, text, startWordSweep, finish, fallbackToCloudOrDevice);
            return;
        }
    }

    fallbackToCloudOrDevice();
}

async function playGeminiOrDeviceTTS(id, text, wordSpans, startWordSweep, mark, finish, useGeminiVoice, geminiKey) {
    if (id !== gGen) return;
    const cleanText = String(text || '').replace(/[\p{Extended_Pictographic}*_`#]/gu, '').trim();

    // Mode A: Single-Voice Lock on Gemini Native AI TTS ('Leda' — sweet child-like Hindi/Hinglish voice)
    if (useGeminiVoice && geminiKey && cleanText) {
        const voiceName = (localStorage.getItem('genie_gemini_voice') || 'Leda').trim();
        const stylePrompt = (localStorage.getItem('genie_voice_prompt') || DEFAULT_GENIE_VOICE_PROMPT).trim();
        const cacheKey = voiceName + '|' + stylePrompt.slice(0, 40) + '|' + cleanText;
        const fallbackNext = () => {
            if (id === gGen) playElevenLabsOrDeviceTTS(id, text, wordSpans, startWordSweep, mark, finish);
        };

        if (genieTtsCache.has(cacheKey)) {
            playAudioUrlSafely(id, genieTtsCache.get(cacheKey), text, startWordSweep, finish, fallbackNext);
            return;
        }

        const ctrl = new AbortController();
        gActiveFetchCtrl = ctrl;
        const timer = setTimeout(() => ctrl.abort(), 14000);
        try {
            const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GENIE_TTS_MODELS[0]}:generateContent`, {
                method: 'POST',
                signal: ctrl.signal,
                headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: `${stylePrompt}\n\nSay: ${cleanText}` }] }],
                    generationConfig: {
                        responseModalities: ['AUDIO'],
                        temperature: 1.0,
                        speechConfig: {
                            voiceConfig: {
                                prebuiltVoiceConfig: { voiceName }
                            }
                        }
                    }
                })
            });
            clearTimeout(timer);
            if (gActiveFetchCtrl === ctrl) gActiveFetchCtrl = null;
            if (id !== gGen) return;

            if (res.ok) {
                const data = await res.json().catch(() => ({}));
                const part = (data.candidates?.[0]?.content?.parts || []).find(p => p.inlineData?.data);
                if (part && part.inlineData?.data) {
                    const mime = String(part.inlineData.mimeType || '');
                    const rateMatch = mime.match(/rate=(\d+)/);
                    const rate = rateMatch ? parseInt(rateMatch[1], 10) : 24000;
                    const wavUrl = mime.includes('wav')
                        ? `data:${mime};base64,${part.inlineData.data}`
                        : pcmBase64ToWavUrl(part.inlineData.data, rate);
                    if (genieTtsCache.size > 40) {
                        const firstKey = genieTtsCache.keys().next().value;
                        const oldUrl = genieTtsCache.get(firstKey);
                        if (oldUrl && oldUrl.startsWith('blob:')) URL.revokeObjectURL(oldUrl);
                        genieTtsCache.delete(firstKey);
                    }
                    genieTtsCache.set(cacheKey, wavUrl);
                    playAudioUrlSafely(id, wavUrl, text, startWordSweep, finish, fallbackNext);
                    return;
                }
            } else {
                const errData = await res.json().catch(() => ({}));
                console.warn('[Genie TTS]', res.status, errData.error?.message || '');
            }
        } catch (e) {
            clearTimeout(timer);
            if (gActiveFetchCtrl === ctrl) gActiveFetchCtrl = null;
        }
        if (id !== gGen) return;
    }

    playElevenLabsOrDeviceTTS(id, text, wordSpans, startWordSweep, mark, finish);
}

function playElevenLabsOrDeviceTTS(id, text, wordSpans, startWordSweep, mark, finish) {
    if (id !== gGen) return;
    const elKey = (localStorage.getItem('genie_el_key') || '').trim();
    const elVoice = (localStorage.getItem('genie_el_voice') || '').trim();
    if (elKey && elVoice) {
        const ctrl = new AbortController();
        gActiveFetchCtrl = ctrl;
        fetch('https://api.elevenlabs.io/v1/text-to-speech/' + encodeURIComponent(elVoice), {
            method: 'POST',
            signal: ctrl.signal,
            headers: { 'Content-Type': 'application/json', 'xi-api-key': elKey },
            body: JSON.stringify({ text, model_id: 'eleven_multilingual_v2' })
        })
        .then(res => res.ok ? res.blob() : null)
        .then(blob => {
            if (gActiveFetchCtrl === ctrl) gActiveFetchCtrl = null;
            if (id !== gGen) return;
            if (!blob) return speakChunkedDeviceTTS(id, text, wordSpans, mark, finish);
            const url = URL.createObjectURL(blob);
            playAudioUrlSafely(
                id, url, text, startWordSweep,
                () => { URL.revokeObjectURL(url); finish(); },
                () => { URL.revokeObjectURL(url); speakChunkedDeviceTTS(id, text, wordSpans, mark, finish); }
            );
        })
        .catch(() => {
            if (gActiveFetchCtrl === ctrl) gActiveFetchCtrl = null;
            if (id === gGen) speakChunkedDeviceTTS(id, text, wordSpans, mark, finish);
        });
        return;
    }

    speakChunkedDeviceTTS(id, text, wordSpans, mark, finish);
}

function speakChunkedDeviceTTS(id, text, wordSpans, mark, finish) {
    if (id !== gGen) return;
    const words = String(text || '').trim().split(/\s+/).filter(Boolean);
    if (!words.length) { finish(); return; }

    // Split ONLY on true sentence endings or >= 28 words (never ':' — prevents choppy mid-sentence cuts!)
    const chunks = [];
    let from = 0;
    words.forEach((w, i) => {
        if (/[.!?।]$/.test(w) || i - from >= 28 || i === words.length - 1) {
            chunks.push({ from, list: words.slice(from, i + 1) });
            from = i + 1;
        }
    });

    const next = (k) => {
        if (id !== gGen) return;
        clearInterval(genieWordTimer); genieWordTimer = null;
        clearTimeout(genieFallbackTimer); genieFallbackTimer = null;
        clearInterval(genieKeepaliveTimer); genieKeepaliveTimer = null;

        if (k >= chunks.length) { finish(); return; }

        const c = chunks[k];
        const say = c.list.join(' ').replace(/[\p{Extended_Pictographic}*_`#]/gu, '').trim();
        if (!say) { next(k + 1); return; }

        if (!('speechSynthesis' in window)) {
            startGenieLipSync(text);
            let n = 0;
            if (wordSpans.length) mark(c.from);
            genieWordTimer = setInterval(() => {
                if (id !== gGen) return;
                if (wordSpans.length) mark(c.from + Math.min(++n, c.list.length - 1));
            }, 340 / genieRate);
            genieFallbackTimer = setTimeout(() => next(k + 1), Math.max(1000, (c.list.length * 340) / genieRate));
            return;
        }

        try {
            if (window.speechSynthesis.paused) { try { window.speechSynthesis.resume(); } catch (e) {} }

            const u = new SpeechSynthesisUtterance(say);
            if (genieVoice) u.voice = genieVoice;
            u.lang = (genieVoice && /hi/i.test(genieVoice.lang)) ? genieVoice.lang : 'hi-IN';
            u.rate = Math.min(1.0, Math.max(0.82, genieRate * 0.94));
            u.pitch = 1.26; // Soft sweet child-like Hindi tone
            u.volume = 1.0;

            let done = false;
            let startedChunk = false;
            let idleTicks = 0;
            let n = 0;
            let boundaryHits = 0;

            const end = () => {
                if (done || id !== gGen) return;
                done = true;
                clearInterval(genieWordTimer); genieWordTimer = null;
                clearTimeout(genieFallbackTimer); genieFallbackTimer = null;
                clearInterval(genieKeepaliveTimer); genieKeepaliveTimer = null;
                // 180ms breathing gap between chunks so last phoneme never clips
                setTimeout(() => { if (id === gGen) next(k + 1); }, 180);
            };

            u.onstart = () => {
                if (id !== gGen) return;
                startedChunk = true;
                idleTicks = 0;
                startGenieLipSync(text);
                if (wordSpans.length) mark(c.from);
                genieWordTimer = setInterval(() => {
                    if (id !== gGen) return;
                    if (wordSpans.length) mark(c.from + Math.min(++n, c.list.length - 1));
                }, Math.max(150, Math.floor(360 / genieRate)));

                // Chrome 15s TTS stall keepalive
                genieKeepaliveTimer = setInterval(() => {
                    if (id !== gGen || done) { clearInterval(genieKeepaliveTimer); return; }
                    if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
                        try { window.speechSynthesis.pause(); window.speechSynthesis.resume(); } catch (e) {}
                    }
                }, 10000);
            };

            u.onboundary = (e) => {
                if (id !== gGen || e.name !== 'word') return;
                if (wordSpans.length) {
                    boundaryHits++;
                    if (boundaryHits === 1) { clearInterval(genieWordTimer); genieWordTimer = null; }
                    const wOff = say.slice(0, e.charIndex).trim().split(/\s+/).filter(Boolean).length;
                    mark(Math.min(c.from + wOff, wordSpans.length - 1));
                }
                if (typeof setGenieMouth === 'function') setGenieMouth('open');
            };

            u.onend = end;
            u.onerror = (ev) => {
                if (id !== gGen) return;
                if (ev && (ev.error === 'canceled' || ev.error === 'interrupted')) return;
                if (!startedChunk && !window.__genieTtsHintShown) {
                    window.__genieTtsHintShown = true;
                    showGenieCaption('🔊 AI Voice', T('Is browser preview mein phone TTS silent hai — asli Sweet Genie Voice ke liye neeche "🔑 Key" dabakar apni Gemini API Key daalein!', 'Device TTS is silent in this preview — tap "🔑 Key" below to add your Gemini API Key for live Sweet Genie Voice!'), [], true);
                }
                end();
            };

            // Require 3 consecutive idle ticks after speech starts before watchdog ever forces end()
            const watch = () => {
                if (done || id !== gGen) return;
                if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
                    idleTicks = 0;
                    genieFallbackTimer = setTimeout(watch, 900);
                } else if (startedChunk && ++idleTicks < 3) {
                    genieFallbackTimer = setTimeout(watch, 900);
                } else {
                    if (!startedChunk && !window.__genieTtsHintShown) {
                        window.__genieTtsHintShown = true;
                        showGenieCaption('🔊 AI Voice', T('Is browser preview mein phone TTS silent hai — asli Sweet Genie Voice ke liye neeche "🔑 Key" dabakar apni Gemini API Key daalein!', 'Device TTS is silent in this preview — tap "🔑 Key" below to add your Gemini API Key for live Sweet Genie Voice!'), [], true);
                    }
                    end();
                }
            };

            // Safe 150ms post-cancel delay so Android Chrome never swallows speechSynthesis.speak()
            const startDelay = Math.max(0, 150 - (Date.now() - gLastCancelAt));
            setTimeout(() => {
                if (done || id !== gGen) return;
                window.speechSynthesis.speak(u);
                genieFallbackTimer = setTimeout(watch, Math.max(2600, 1800 + c.list.length * 650));
            }, startDelay);
        } catch (e) {
            next(k + 1);
        }
    };

    next(0);
}

// --- 5. LEFT / RIGHT TEXT-SIDE POSITIONING ---
function getGenieBounds() {
    const anchor = document.getElementById('genie-anchor');
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = (anchor && anchor.offsetWidth) || (vw < 768 ? 62 : 108);
    const h = (anchor && anchor.offsetHeight) || (vw < 768 ? 66 : 112);

    const safeTop = 64;
    const doubtBar = document.getElementById('genie-doubt-bar');
    const capBar = document.getElementById('genie-caption-bar');
    const doubtH = (doubtBar && getComputedStyle(doubtBar).display !== 'none') ? doubtBar.offsetHeight : 0;
    const capH = (capBar && getComputedStyle(capBar).display !== 'none') ? capBar.offsetHeight + 10 : 0;
    const bottomReserve = Math.max(122, 62 + doubtH + capH + 8);
    const safeMaxY = Math.max(safeTop, vh - bottomReserve - h);
    const padX = vw < 768 ? 6 : 12;

    return { vw, vh, w, h, safeTop, safeMaxY, padX };
}

function dockGenieQuietly() {
    const anchor = document.getElementById('genie-anchor');
    if (!anchor || !isTheoryScreenOpen()) return;
    const { vw, w, safeMaxY, padX } = getGenieBounds();
    const x = Math.max(padX, vw - w - padX);
    const y = safeMaxY;
    anchor.dataset.side = 'right';
    anchor.style.right = 'auto';
    anchor.style.bottom = 'auto';
    anchor.style.left = Math.round(x) + 'px';
    anchor.style.top = Math.round(y) + 'px';
}

function glideGenieToTarget(el, isAlert, preferredSide) {
    const anchor = document.getElementById('genie-anchor');
    if (!anchor || !isTheoryScreenOpen()) return;
    anchor.classList.toggle('genie-alert', !!isAlert);
    if (!el) return dockGenieQuietly();

    const { vw, w, h, safeTop, safeMaxY, padX } = getGenieBounds();
    const rect = el.getBoundingClientRect();
    const gap = vw < 768 ? 6 : 14;

    const spaceRight = vw - rect.right - gap - padX;
    const spaceLeft = rect.left - gap - padX;

    let side;
    if (spaceRight >= w && spaceLeft >= w) {
        side = preferredSide || (genieLastSide === 'right' ? 'left' : 'right');
    } else if (spaceRight >= w) {
        side = 'right';
    } else if (spaceLeft >= w) {
        side = 'left';
    } else {
        side = preferredSide || (genieLastSide === 'right' ? 'left' : 'right');
    }
    genieLastSide = side;
    anchor.dataset.side = side;

    let x;
    if (side === 'right') {
        x = (spaceRight >= w) ? (rect.right + gap) : (vw - w - padX);
    } else {
        x = (spaceLeft >= w) ? (rect.left - w - gap) : padX;
    }
    x = Math.max(padX, Math.min(vw - w - padX, x));

    let y;
    const hasSideGutter = (side === 'right' ? spaceRight >= w : spaceLeft >= w);
    if (hasSideGutter) {
        y = rect.top + (rect.height - h) / 2;
    } else {
        if (rect.bottom + 8 <= safeMaxY) y = rect.bottom + 8;
        else if (rect.top - h - 8 >= safeTop) y = rect.top - h - 8;
        else y = safeMaxY;
    }
    y = Math.max(safeTop, Math.min(safeMaxY, y));

    anchor.style.right = 'auto';
    anchor.style.bottom = 'auto';
    anchor.style.left = Math.round(x) + 'px';
    anchor.style.top = Math.round(y) + 'px';
}

// --- 6. PARAGRAPH DOUBLE-TAP & READING ---
function gParas() {
    return Array.from(document.querySelectorAll('#theory-text .genie-readable'));
}

function resetReadableHighlights(keepEl) {
    clearInterval(genieWordTimer);
    genieWordTimer = null;
    document.querySelectorAll('.genie-readable').forEach(el => {
        el.classList.remove('genie-active');
        if (el !== keepEl) el.classList.remove('genie-selected');
        const txt = el.querySelector('.genie-sentence-text');
        if (txt && txt.dataset.origText) txt.textContent = txt.dataset.origText;
    });
}

function attachGenieParagraph(el) {
    if (!el || el.dataset.genieBound) return;
    el.dataset.genieBound = '1';
    const rawText = el.textContent.trim();
    el.classList.add('genie-readable');
    el.setAttribute('title', T('Double-tap karein: Genie samjhayega', 'Double-tap: Genie will explain'));
    el.innerHTML = '';

    const textSpan = document.createElement('span');
    textSpan.className = 'genie-sentence-text';
    textSpan.textContent = rawText;
    textSpan.dataset.origText = rawText;
    el.appendChild(textSpan);

    const triggerDoubleAction = () => {
        if (!isTheoryScreenOpen()) return;
        getGenieAudioCtx();
        if (el.classList.contains('genie-active')) {
            stopGenieSpeaking(true);
        } else {
            readSingleGenieElement(el, false);
        }
    };

    el.addEventListener('dblclick', (e) => {
        e.preventDefault();
        triggerDoubleAction();
    });

    let lastTap = 0;
    el.addEventListener('touchend', (e) => {
        const now = Date.now();
        if (now - lastTap < 360 && now - lastTap > 40) {
            e.preventDefault();
            lastTap = 0;
            triggerDoubleAction();
        } else {
            lastTap = now;
        }
    }, { passive: false });
}

function readSingleGenieElement(el, autoNext) {
    if (!el || !isTheoryScreenOpen()) return;
    const textSpan = el.querySelector('.genie-sentence-text');
    if (!textSpan) return;

    gCancelVoice();
    hideGenieCaption();
    resetReadableHighlights(el);

    genieReadAllMode = !!autoNext;
    genieCurrentEl = el;
    genieConvState = 'idle';

    const raw = textSpan.dataset.origText || textSpan.textContent.trim();
    const words = raw.split(/\s+/);
    textSpan.textContent = '';
    const spans = words.map((w, i) => {
        const sp = document.createElement('span');
        sp.className = 'genie-word';
        sp.textContent = w;
        textSpan.appendChild(sp);
        if (i < words.length - 1) textSpan.appendChild(document.createTextNode(' '));
        return sp;
    });

    el.classList.add('genie-selected', 'genie-active');
    el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    glideGenieToTarget(el, false);
    playGenieChime('pop');

    const readId = gGen + 1;
    genieSpeak(raw, {
        wordSpans: spans,
        onDone: () => {
            if (!isTheoryScreenOpen() || readId !== gGen) return;
            if (autoNext && genieReadAllMode) {
                const all = gParas();
                const nextIdx = all.indexOf(el) + 1;
                if (nextIdx > 0 && nextIdx < all.length) {
                    setTimeout(() => {
                        if (genieReadAllMode && isTheoryScreenOpen()) readSingleGenieElement(all[nextIdx], true);
                    }, 450);
                    return;
                }
            }
            genieReadAllMode = false;
            resetReadableHighlights(el);
            // 600ms clean breathing delay before Check-In so last word NEVER clips!
            setTimeout(() => {
                if (readId === gGen && !gBusy && isTheoryScreenOpen()) {
                    askTeacherVoiceCheckIn();
                }
            }, 600);
        }
    });
}

function gNext() {
    const all = gParas();
    const idx = genieCurrentEl ? all.indexOf(genieCurrentEl) : -1;
    const el = all[idx + 1] || all[0];
    if (el) readSingleGenieElement(el, false);
    else gTeach(T('Is lesson ka explanation poora ho gaya. Koi sawaal hai?', 'That is the end of this lesson. Any questions?'));
}

// --- 7. CAPTIONS & TEACHER CHECK-INS ---
function showGenieCaption(title, text, buttons, isAlert) {
    if (!isTheoryScreenOpen()) return;
    const bar = document.getElementById('genie-caption-bar');
    const tEl = document.getElementById('genie-cap-title-text');
    const pEl = document.getElementById('genie-cap-text');
    const aEl = document.getElementById('genie-cap-actions');
    if (!bar) return;

    bar.classList.toggle('alert-mode', !!isAlert);
    if (tEl) tEl.textContent = title || '';
    if (pEl) pEl.textContent = text || '';
    if (aEl) aEl.innerHTML = '';
    bar.style.display = 'flex';
}

function hideGenieCaption() {
    const bar = document.getElementById('genie-caption-bar');
    if (bar) bar.style.display = 'none';
}

function gTeach(text, title, speakOpts) {
    if (!isTheoryScreenOpen()) return;
    showGenieCaption(title || '', text, [], false);
    const nextMic = (speakOpts && speakOpts.nextMicState) || null;
    const userDone = speakOpts && speakOpts.onDone;
    const opts = Object.assign({}, speakOpts || {}, {
        onDone: () => {
            if (typeof userDone === 'function') userDone();
            else exitBusySpeaking(gGen, nextMic);
        }
    });
    genieSpeak(text, opts);
}

function askTeacherVoiceCheckIn() {
    if (!isTheoryScreenOpen()) return;
    genieConvState = 'checkin';
    const checkMsg = T(
        'Samajh aaya dost? Haan ya na bolo — ya koi doubt ho to poochho!',
        'Did you understand this? Say yes or no, or ask any question!'
    );
    // If wake-word mode is ON, open 12s awake window right after check-in; otherwise stay calmly OFF
    gTeach(checkMsg, T('Check-In', 'Check-In'), {
        audioKey: 'checkin',
        nextMicState: genieWakeEnabled ? 'AWAKE_LISTENING' : 'OFF'
    });
}

function showComprehensionCheckIn() {
    askTeacherVoiceCheckIn();
}

function askInteractiveMiniQuestion() {
    const heading = (document.getElementById('theory-heading')?.innerText || '').toLowerCase();
    let q = {
        question: T('Chalo ek chhota sa sawaal! Kya coding sirf padhne se aati hai, ya chhota code run karna zaroori hai? Batao!', 'Quick question! Is reading enough for coding, or should you run small code examples too?'),
        rightKeywords: ['run', 'code', 'practice', 'zaroori', 'karna', 'likhna'],
        goodReply: T('Shabash! Ekdum sahi jawab! Cycle ki tarah coding bhi chhote code run karke pakki hoti hai.', 'Spot on! Coding clicks when you practice.'),
        fixReply: T('Arre dost, sirf padhne se bhool jaate hain — neeche chhota sa Task run karo, turant yaad ho jayega!', 'Reading alone fades fast — try running the task below and it will stick!')
    };

    if (heading.includes('parameter') || heading.includes('argument')) {
        q = {
            question: T('Achha batao! Agar hum function ko "2 cup chai" bolte hain, to "2" parameter hai ya asli argument?', 'Quick check! When you pass an actual value like 2 to a function, is it a parameter or an argument?'),
            rightKeywords: ['argument', 'asli', 'value'],
            goodReply: T('Wah, bilkul sahi! Jo asli value bhejte hain wo Argument hota hai, aur function ke andar ka slot Parameter hota hai!', 'Awesome! The actual value you pass is the Argument, and the slot inside def is the Parameter!'),
            fixReply: T('Koi baat nahi! Yaad rakho: def ke andar naam Parameter hai, aur call karte waqt jo asli value dete hain wo Argument hai!', 'No worries! The name inside def is the Parameter, and the actual value you pass is the Argument!')
        };
    } else if (heading.includes('return')) {
        q = {
            question: T('Achha batao! Agar function ka result kisi variable mein save karna ho, to print use karein ya return?', 'Quick check! To store a function result in a variable, should you use print or return?'),
            rightKeywords: ['return', 'vapas', 'wapas'],
            goodReply: T('Shabash! Ekdum sahi! Return result wapas bhejta hai jise aap variable mein rakh sakte ho!', 'Spot on! Return sends the result back so you can store it in a variable!'),
            fixReply: T('Yaad rakho dost! Print sirf screen par dikhata hai, lekin variable mein save karne ke liye hamesha return use hota hai!', 'Remember: print only displays on screen, while return gives the value back to store!')
        };
    } else if (heading.includes('variable') || heading.includes('naming') || heading.includes('keyword')) {
        q = {
            question: T('Achha batao! Kya Python mein variable ka naam number se start ho sakta hai, jaise 2name? Haan ya na?', 'Quick question! Can a Python variable name start with a number like 2name? Yes or no?'),
            rightKeywords: ['nahi', 'na', 'no', 'galat', 'nope', 'not'],
            goodReply: T('Shabash! Ekdum sahi! Variable hamesha letter ya underscore se start hota hai, jaise name2!', 'Awesome! Correct! Variables always start with a letter or underscore, like name2!'),
            fixReply: T('Arre nahi dost! 2name par SyntaxError aata hai — hamesha letter se start karo, jaise name2!', 'Not quite! Starting with a number gives a SyntaxError — use name2 instead!')
        };
    } else if (heading.includes('loop') || heading.includes('for') || heading.includes('while')) {
        q = {
            question: T('Achha batao! Ek hi kaam 10 baar repeat karne ke liye Loop use karein ya copy-paste?', 'Quick question! To repeat a task 10 times, should you use a loop or copy-paste?'),
            rightKeywords: ['loop', 'for', 'while'],
            goodReply: T('Ekdum correct! Loop ek hi kaam baar-baar sirf 2 line mein kar deta hai!', 'Correct! A loop repeats work cleanly in just 2 lines!'),
            fixReply: T('Copy-paste se code bahut lamba ho jata hai! Loop use karna sabse smart tareeka hai.', 'Copy-pasting gets messy! Using a loop is much cleaner.')
        };
    } else if (heading.includes('comment')) {
        q = {
            question: T('Achha batao! Python mein comment likhne ke liye kaunsa symbol lagate hain — hash ya dollar?', 'Quick question! Which symbol starts a comment in Python — hash or dollar?'),
            rightKeywords: ['hash', '#', 'hashtag'],
            goodReply: T('Shabash! Hash (#) ke baad jo bhi likhte hain Python use ignore karta hai!', 'Spot on! Python ignores everything after the hash (#) symbol!'),
            fixReply: T('Python mein comment ke liye hash (#) symbol lagate hain — dollar nahi!', 'In Python, comments start with the hash (#) symbol!')
        };
    }

    genieActiveQuiz = q;
    genieConvState = 'quiz';
    playGenieChime('pop');
    gTeach(q.question, T('🎯 Sawaal', '🎯 Question'), {
        skipStudio: true,
        nextMicState: genieWakeEnabled ? 'AWAKE_LISTENING' : 'OFF'
    });
}

// --- 8. SPOKEN COMMANDS & RELIABLE AI Q&A ---
function handleStudentSpokenReply(said, fromTextInput) {
    const raw = String(said || '').trim();
    const s = raw.toLowerCase().replace(/[.,!?।"']/g, ' ').replace(/\s+/g, ' ').trim();
    if (!s || !isTheoryScreenOpen()) return;

    gCancelVoice();
    showGenieCaption('🗣️ Aapne kaha', '"' + raw + '"', [], false);

    const isShortCmd = (list) => new RegExp(
        '^(?:(?:' + list + ')(?: |$)){1,3}(?:(?:karo|kijiye|karein|jao|please|sir|ji|चलो|करो|कीजिए|जाओ|सर|जी) ?)*$',
        'u'
    ).test(s);

    // 1. Stop / quiet command
    if (isShortCmd('ruko|stop|chup|band|bas|रुको|रुकिए|स्टॉप|चुप|बंद|बस')) {
        stopGenieSpeaking(true);
        showGenieCaption('🔇 Shant', T('Theek hai dost, main chup hoon.', 'Okay, I am quiet now.'), [], false);
        return;
    }

    // 2. Next paragraph command (skip generic "samjhao/start" when user typed a text question)
    const nextList = fromTextInput
        ? 'aage|agla|next|आगे|अगला|नेक्स्ट'
        : 'aage|agla|next|आगे|अगला|नेक्स्ट|chalo|badho|बढ़ो|padho|पढ़ो|samjhao|समझाओ|start';
    if (isShortCmd(nextList)) {
        genieConvState = 'idle';
        return gNext();
    }

    // 3. Repeat current paragraph
    if (isShortCmd('dubara|dobara|phir se|repeat|again|दोबारा|फिर से|रिपीट')) {
        genieConvState = 'idle';
        return readSingleGenieElement(genieCurrentEl || gParas()[0], false);
    }

    // 4. Evaluating oral mini-quiz reply
    if (genieConvState === 'quiz' && genieActiveQuiz) {
        const q = genieActiveQuiz;
        genieConvState = 'idle';
        const isCorrect = q.rightKeywords.some(k => s.includes(k));
        if (isCorrect) {
            playGenieChime('success');
            gTeach(q.goodReply, T('🎉 Shabash!', '🎉 Great!'), { skipStudio: true });
        } else {
            playGenieChime('alert');
            gTeach(q.fixReply, T('💡 Samajhte Hain', '💡 Quick Fix'), { skipStudio: true });
        }
        return;
    }

    // 5. Evaluating "Samajh aaya?" check-in
    if (genieConvState === 'checkin') {
        if (isShortCmd('nahi|na|no|example|नहीं|ना|उदाहरण')) {
            genieConvState = 'idle';
            return answerGenieDoubt('samajh nahi aaya real life example do');
        }
        if (isShortCmd('haan|ha|yes|samajh|clear|ok|ji|हाँ|हां|जी|समझ')) {
            genieConvState = 'idle';
            return askInteractiveMiniQuestion();
        }
    }

    // 6. Any spoken or typed question -> Gemini AI (with full lesson context) or smart offline fallback!
    genieConvState = 'idle';
    answerGenieDoubt(raw);
}

async function answerGenieDoubt(rawQuery) {
    const q = String(rawQuery || '').trim();
    if (!q || !isTheoryScreenOpen()) return;
    const low = q.toLowerCase();
    const heading = document.getElementById('theory-heading')?.innerText || currentLang;
    const targetEl = genieCurrentEl || gParas()[0];
    if (targetEl) glideGenieToTarget(targetEl, false);

    playGenieChime('pop');

    const apiKey = (localStorage.getItem('gemini_api_key') || '').trim();
    const lessonText = gParas().map(p => p.querySelector('.genie-sentence-text')?.dataset.origText || '').filter(Boolean).join('\n');
    const currentPara = genieCurrentEl?.querySelector('.genie-sentence-text')?.dataset.origText || '';

    if (apiKey.length > 10) {
        gCancelVoice();
        enterBusySpeaking(); // Lock mic continuously through AI fetch -> TTS fetch -> speech!
        const id = gGen;
        if (typeof setGenieState === 'function') setGenieState('thinking');
        showGenieCaption(T('💭 Soch raha hoon...', '💭 Thinking...'), q, [], false);

        const system = [
            `You are a warm, sweet, friendly young Indian coding teacher helping a student learn ${currentLang} (Lesson: ${heading}) in a live voice class.`,
            `Reply in ${T('simple, natural Roman Hinglish (easy Hindi words in English letters + English code terms)', 'simple, friendly English')}.`,
            `Keep your answer to 2-3 short spoken sentences, ZERO markdown symbols (*, #, backticks).`,
            `If the student is confused or asks for an example, give a relatable everyday real-life analogy first, then connect to code.`,
            `When helpful, end with one short check-in question like "Samajh aaya?"`,
            `Lesson Content:\n${lessonText}`,
            currentPara ? `Active Paragraph: ${currentPara}` : ''
        ].filter(Boolean).join('\n');

        const contents = [...gHistory, { role: 'user', parts: [{ text: q }] }];
        const models = (typeof CHAT_MODELS !== 'undefined' && Array.isArray(CHAT_MODELS))
            ? CHAT_MODELS
            : ['gemini-2.5-flash', 'gemini-flash-latest'];

        let reply = '';
        let apiErr = '';
        for (const model of models) {
            const ctrl = new AbortController();
            gActiveFetchCtrl = ctrl;
            const timer = setTimeout(() => ctrl.abort(), 14000);
            try {
                const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
                    method: 'POST',
                    signal: ctrl.signal,
                    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
                    body: JSON.stringify({
                        systemInstruction: { parts: [{ text: system }] },
                        contents
                    })
                });
                const data = await res.json().catch(() => ({}));
                if (!res.ok) {
                    const msg = data.error?.message || ('HTTP ' + res.status);
                    console.warn('[Genie LLM]', model, res.status, msg);
                    if (res.status === 403 || (res.status === 400 && /api key/i.test(msg))) {
                        apiErr = T('API key galat lag rahi hai — Genie Settings mein check karein.', 'API key looks invalid — check it in Genie Settings.');
                        break;
                    }
                    if (res.status === 429) {
                        apiErr = T('Gemini free limit poori ho gayi hai, 1 minute baad try karein.', 'Gemini rate limit reached, please wait a minute.');
                        break;
                    }
                    apiErr = msg;
                } else {
                    reply = (data.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
                }
            } catch (e) {
                if (id !== gGen) return;
                apiErr = e.name === 'AbortError'
                    ? T('AI response slow ho gaya, dubara poochhein.', 'AI response timed out, please ask again.')
                    : T('Network error: internet check karein.', 'Network error: check your internet.');
            } finally {
                clearTimeout(timer);
                if (gActiveFetchCtrl === ctrl) gActiveFetchCtrl = null;
            }
            if (reply || id !== gGen) break;
        }

        if (id !== gGen || !isTheoryScreenOpen()) return;

        if (reply) {
            gHistory = [...contents, { role: 'model', parts: [{ text: reply }] }].slice(-8);
            if (/samajh aaya|clear hua|did you understand/i.test(reply)) genieConvState = 'checkin';
            gTeach(reply, '', { skipStudio: true });
            return;
        }

        if (apiErr) {
            showGenieCaption('⚠️ AI Status', apiErr, [], true);
            exitBusySpeaking(id);
            return;
        }
    }

    // Fast Offline 16-Topic Real-Life Analogy Fallback (when no API key is saved)
    const topic = (heading + ' ' + low).toLowerCase();
    let reply = '';
    let audioKey = '';

    if (topic.includes('parameter') || topic.includes('argument') || topic.includes('*args') || topic.includes('kwargs')) {
        reply = 'Real life mein socho jaise chai wale ko bolte hain "2 cup adrak wali chai" — yahan "cup" aur "flavour" Parameters hain, aur "2" aur "adrak" Arguments hain!';
    } else if (topic.includes('return')) {
        reply = 'Real life mein socho jaise ATM machine: screen par message dikhana print hai, lekin haath mein asli cash milna return hai — jise aap variable mein rakh sakte ho!';
    } else if (topic.includes('comment')) {
        reply = 'Real life mein socho jaise notebook ke side mein pencil se chhota note likhna — Python use ignore karta hai, par aapko yaad rehta hai ki wo line kyun likhi thi!';
    } else if (topic.includes('function') || topic.includes('def ') || topic.includes('lambda')) {
        reply = 'Real life mein socho jaise chai banane ki recipe ek baar likh li — jab bhi chai chahiye bas naam le kar recipe chala do. Coding mein Function wahi reusable recipe hai!';
    } else if (topic.includes('keyword') || topic.includes('reserved')) {
        reply = 'Real life mein socho jaise school mein "Principal" ya "Exam" word fixed hai — aap apne friend ka naam "Exam" nahi rakh sakte. Waise hi if, for, class reserved keywords hain!';
    } else if (topic.includes('space') || topic.includes('underscore')) {
        reply = 'Real life mein jaise Instagram ID mein beech mein space nahi chalta — hum "yusuf_code" likhte hain! Bilkul waise hi "first_name" sahi hai.';
    } else if (topic.includes('loop') || topic.includes('for ') || topic.includes('while')) {
        reply = 'Real life mein socho jaise music player mein "Repeat" button dabane par gaana baar-baar bajta hai. Coding mein Loop wahi repeat button hai!';
    } else if (topic.includes('list') || topic.includes('array') || topic.includes('tuple')) {
        reply = 'Real life mein socho jaise grocery shopping list jisme items number 0, 1, 2 se likhe hote hain. Coding mein List aise hi kai values ek saath rakhti hai!';
    } else if (topic.includes('dict') || topic.includes('map') || topic.includes('json')) {
        reply = 'Real life mein socho jaise phone ke Contacts — har Naam ke saamne uska Phone Number saved hota hai. Dictionary bilkul waise hi key-value pairs rakhti hai!';
    } else if (topic.includes('if') || topic.includes('else') || topic.includes('condition') || topic.includes('switch')) {
        reply = 'Real life mein socho: agar baarish ho rahi hai (if) to chhata le jao, warna (else) sunglasses! Coding mein conditions bilkul aise hi faisla leti hain.';
    } else if (topic.includes('class') || topic.includes('object') || topic.includes('oop') || topic.includes('inherit')) {
        reply = 'Real life mein socho: ghar ka naksha Class hai, aur us nakshe se bana asli ghar Object hai! Ek hi naksha use karke aap kai ghar bana sakte ho.';
    } else if (topic.includes('try') || topic.includes('except') || topic.includes('error') || topic.includes('exception')) {
        reply = 'Real life mein socho jaise bike chalate waqt helmet pehnna — galti ya rukawat aane par bhi program crash nahi hota, safely sambhal jata hai!';
    } else if (topic.includes('file') || topic.includes('read') || topic.includes('write')) {
        reply = 'Real life mein socho jaise diary kholna (open), usme likhna ya padhna (read/write), aur kaam hone par band kar dena (close)!';
    } else if (topic.includes('linux') || topic.includes('shell') || topic.includes('termux') || topic.includes('bash') || topic.includes('command')) {
        reply = 'Real life mein socho jaise TV ka remote control — mouse se dhoondhne ke bajaye seedha short command type karke computer se turant kaam karwa lena!';
    } else if (topic.includes('ip') || topic.includes('port') || topic.includes('router') || topic.includes('network') || topic.includes('dns')) {
        reply = 'Real life mein socho: IP Address aapke ghar ka pata hai, aur Port number us ghar ke alag-alag darwaze hain jahan se specific data aata-jaata hai!';
    } else if (topic.includes('variable') || topic.includes('naming')) {
        reply = 'Real life se samjho: Ghar ke kitchen mein alag-alag dabbe hote hain aur har dabbe par naam ka sticker hota hai (Chini, Chai, Namak). Coding mein wahi naam wala dabba Variable hai aur andar rakha data uski Value hai!';
        audioKey = 'reallife';
    } else {
        reply = T(
            `"${heading}" ka main kaam coding ko aasaan banana hai. Koi bhi custom sawaal poochhne ke liye neeche "🔑 Key" dabakar apni Gemini API key save kar dein!`,
            `"${heading}" helps make your code cleaner and easier. Tap "🔑 Key" below to save your Gemini API key for custom AI answers!`
        );
    }

    gTeach(reply, T('🌍 Example', '🌍 Example'), audioKey ? { audioKey } : { skipStudio: true });
}

function genieHelpOnTaskError(errorText) {
    if (!isTheoryScreenOpen()) return;
    const clean = String(errorText || '').replace(/[❌💡]/g, '').split('\n').slice(0, 2).join(' ');
    playGenieChime('alert');
    showGenieCaption(T('💡 Hint', '💡 Hint'), clean, [], true);
    genieSpeak(clean, { skipStudio: true });
}

// Mic button: toggles "Hello Genie" Wake-Word Standby mode (WAKE_STANDBY <-> OFF)
function toggleWakeWordMode() {
    if (!isTheoryScreenOpen()) return;
    getGenieAudioCtx();
    if (genieMicState === 'BUSY_SPEAKING') {
        gCancelVoice();
        gBusy = false;
        genieWakeEnabled = false;
        setMicState('OFF');
        return;
    }
    if (genieMicState === 'OFF') {
        genieWakeEnabled = true;
        genieNoSpeechStreak = 0;
        genieNetworkErrors = 0;
        playGenieChime('pop');
        showGenieCaption('🎙️ Hello Genie ON', T('Ab jab bhi "Hello Genie" bolenge tab main sununga.', 'Say "Hello Genie" anytime to ask me a question.'), [], false);
        setMicState('WAKE_STANDBY');
    } else {
        genieWakeEnabled = false;
        setMicState('OFF');
        hideGenieCaption();
    }
}

// Tap on Genie avatar: interrupt speaking or wake for 1 immediate question
function onGenieAnchorTap() {
    if (!isTheoryScreenOpen()) return;
    getGenieAudioCtx();
    if (genieMicState === 'BUSY_SPEAKING') {
        gCancelVoice();
        gBusy = false;
        resetReadableHighlights();
        playGenieChime('pop');
        setMicState('AWAKE_LISTENING');
        return;
    }
    if (genieMicState === 'AWAKE_LISTENING') {
        setMicState(genieWakeEnabled ? 'WAKE_STANDBY' : 'OFF');
        hideGenieCaption();
        return;
    }
    playGenieChime('pop');
    showGenieCaption('🎙️ Sun raha hoon...', T('Haan dost, apna sawaal bolein ya neeche type karein.', 'Listening! Ask your question or type below.'), [], false);
    setMicState('AWAKE_LISTENING');
}

function gToggle() {
    toggleWakeWordMode();
}

// --- 9. SETTINGS MODAL (GEMINI API KEY + SINGLE VOICE LOCK) ---
function openGenieSettingsModal() {
    loadGenieVoices();
    const m = document.getElementById('genie-settings-modal');
    const rt = document.getElementById('genie-cfg-rate');
    const gmK = document.getElementById('genie-cfg-gemini-key');
    const gmV = document.getElementById('genie-cfg-gemini-voice');
    const vp = document.getElementById('genie-cfg-voice-prompt');
    const elV = document.getElementById('genie-cfg-el-voice');
    const elK = document.getElementById('genie-cfg-el-key');
    if (rt) rt.value = String(genieRate);
    if (gmK) gmK.value = localStorage.getItem('gemini_api_key') || '';
    if (gmV) gmV.value = localStorage.getItem('genie_gemini_voice') || 'Leda';
    if (vp) vp.value = localStorage.getItem('genie_voice_prompt') || DEFAULT_GENIE_VOICE_PROMPT;
    if (elV) elV.value = localStorage.getItem('genie_el_voice') || '';
    if (elK) elK.value = localStorage.getItem('genie_el_key') || '';
    if (m) m.style.display = 'flex';
}

function closeGenieSettingsModal() {
    const m = document.getElementById('genie-settings-modal');
    if (m) m.style.display = 'none';
}

function saveGenieSettings() {
    const rt = parseFloat(document.getElementById('genie-cfg-rate')?.value || '1.0');
    const vSel = document.getElementById('genie-voice-select')?.value || '';
    const gmK = document.getElementById('genie-cfg-gemini-key')?.value.trim() || '';
    const gmV = document.getElementById('genie-cfg-gemini-voice')?.value.trim() || 'Leda';
    const vpVal = document.getElementById('genie-cfg-voice-prompt')?.value.trim() || '';
    const elV = document.getElementById('genie-cfg-el-voice')?.value.trim() || '';
    const elK = document.getElementById('genie-cfg-el-key')?.value.trim() || '';

    genieRate = isNaN(rt) ? 1.0 : rt;
    localStorage.setItem('genie_rate', String(genieRate));
    localStorage.setItem('genie_gemini_voice', gmV);
    localStorage.setItem('genie_el_voice', elV);
    localStorage.setItem('genie_el_key', elK);
    if (vpVal) localStorage.setItem('genie_voice_prompt', vpVal);
    else localStorage.removeItem('genie_voice_prompt');

    if (gmK.length > 10) localStorage.setItem('gemini_api_key', gmK);
    else if (!gmK) localStorage.removeItem('gemini_api_key');

    // Clear TTS cache if voice/prompt changed so new voice takes effect immediately
    genieTtsCache.forEach(u => { if (u && u.startsWith('blob:')) URL.revokeObjectURL(u); });
    genieTtsCache.clear();

    const qInp = document.getElementById('gemini-api-key');
    if (qInp) qInp.value = gmK;
    if (typeof checkApiKey === 'function') checkApiKey();
    updateGenieKeyBtn();

    if (vSel && 'speechSynthesis' in window) {
        localStorage.setItem('genie_voice_name', vSel);
        const found = window.speechSynthesis.getVoices().find(v => v.name === vSel);
        if (found) genieVoice = found;
    }

    if (typeof applyGenieCharacterVisuals === 'function') applyGenieCharacterVisuals();
    closeGenieSettingsModal();
    playGenieChime('success');
}

function resetGenieCustomCharacter() {
    GENIE_CONFIG.customIdleData = '';
    GENIE_CONFIG.customTalkData = '';
    localStorage.removeItem('genie_img_idle');
    localStorage.removeItem('genie_img_talk');
    if (typeof applyGenieCharacterVisuals === 'function') applyGenieCharacterVisuals();
    closeGenieSettingsModal();
}

// --- 10. INITIALIZATION & STRICT LESSON-ONLY VISIBILITY ---
function initGenieTutor() {
    const anchor = document.getElementById('genie-anchor');
    if (!anchor) return;

    if ('speechSynthesis' in window) {
        loadGenieVoices();
        window.speechSynthesis.onvoiceschanged = loadGenieVoices;
    }
    if (typeof applyGenieCharacterVisuals === 'function') applyGenieCharacterVisuals();

    let dragging = false, moved = false, ox = 0, oy = 0;
    const start = (cx, cy) => {
        if (!isTheoryScreenOpen()) return;
        dragging = true; moved = false;
        anchor.classList.add('dragging');
        const r = anchor.getBoundingClientRect();
        ox = cx - r.left; oy = cy - r.top;
    };
    const move = (cx, cy) => {
        if (!dragging) return;
        moved = true;
        const { vw, vh, w, h, padX } = getGenieBounds();
        const x = Math.max(padX, Math.min(vw - w - padX, cx - ox));
        const y = Math.max(58, Math.min(vh - h - 70, cy - oy));
        anchor.dataset.side = (x + w / 2 < vw / 2) ? 'left' : 'right';
        anchor.style.right = 'auto';
        anchor.style.bottom = 'auto';
        anchor.style.left = Math.round(x) + 'px';
        anchor.style.top = Math.round(y) + 'px';
    };
    const end = () => {
        if (!dragging) return;
        dragging = false;
        anchor.classList.remove('dragging');
        if (!moved) onGenieAnchorTap();
    };

    anchor.addEventListener('mousedown', e => {
        if (Date.now() - genieTouchEndTs < 400) return;
        start(e.clientX, e.clientY);
    });
    window.addEventListener('mousemove', e => move(e.clientX, e.clientY));
    window.addEventListener('mouseup', () => {
        if (Date.now() - genieTouchEndTs < 400) return;
        end();
    });
    anchor.addEventListener('touchstart', e => { const t = e.touches[0]; start(t.clientX, t.clientY); }, { passive: true });
    window.addEventListener('touchmove', e => { if (!dragging) return; const t = e.touches[0]; move(t.clientX, t.clientY); }, { passive: true });
    window.addEventListener('touchend', () => {
        if (dragging) genieTouchEndTs = Date.now();
        end();
    });

    const idleInput = document.getElementById('genie-upload-idle');
    const talkInput = document.getElementById('genie-upload-talk');
    const readImg = (inp, key, prop) => {
        const f = inp.files && inp.files[0];
        if (!f) return;
        const r = new FileReader();
        r.onload = () => {
            GENIE_CONFIG[prop] = r.result;
            try { localStorage.setItem(key, r.result); } catch (e) {}
            if (typeof applyGenieCharacterVisuals === 'function') applyGenieCharacterVisuals();
        };
        r.readAsDataURL(f);
    };
    if (idleInput) idleInput.addEventListener('change', () => readImg(idleInput, 'genie_img_idle', 'customIdleData'));
    if (talkInput) talkInput.addEventListener('change', () => readImg(talkInput, 'genie_img_talk', 'customTalkData'));

    // Doubt bar submit: unlock AudioContext synchronously & route with fromTextInput = true
    const doubtForm = document.getElementById('genie-doubt-bar');
    if (doubtForm) {
        doubtForm.addEventListener('submit', (e) => {
            e.preventDefault();
            getGenieAudioCtx();
            const inp = document.getElementById('genie-doubt-input');
            const val = inp ? inp.value.trim() : '';
            if (!val) return;
            inp.value = '';
            handleStudentSpokenReply(val, true);
        });
    }
    const micBtn = document.getElementById('genie-mic-btn');
    if (micBtn) micBtn.addEventListener('click', toggleWakeWordMode);

    window.addEventListener('resize', () => {
        clearTimeout(genieResizeTimer);
        genieResizeTimer = setTimeout(() => {
            if (!isTheoryScreenOpen()) return;
            if (genieCurrentEl && document.body.contains(genieCurrentEl)) {
                glideGenieToTarget(genieCurrentEl, false, genieLastSide);
            } else {
                dockGenieQuietly();
            }
        }, 150);
    });

    updateGenieScreenVisibility('home-screen');
}

function updateGenieScreenVisibility(screenId) {
    const show = (screenId === 'theory-screen') && !document.body.classList.contains('auth-locked');
    const anchor = document.getElementById('genie-anchor');
    const doubtBar = document.getElementById('genie-doubt-bar');
    const capBar = document.getElementById('genie-caption-bar');

    if (!show) {
        genieCurrentEl = null;
        genieConvState = 'idle';
        gHistory = [];
        stopGenieSpeaking(false);
        hideGenieCaption();
        if (anchor) anchor.style.display = 'none';
        if (capBar) capBar.style.display = 'none';
        if (doubtBar) doubtBar.style.display = 'none';
        if (typeof setGenieState === 'function') setGenieState('hidden');
        return;
    }

    // Lesson opens calmly in OFF mic state (zero unsolicited blinking!)
    if (doubtBar) doubtBar.style.display = 'flex';
    if (anchor) anchor.style.display = 'block';
    updateGenieKeyBtn();
    genieCurrentEl = null;
    genieConvState = 'idle';
    gHistory = [];
    genieNoSpeechStreak = 0;
    genieNetworkErrors = 0;
    genieWakeEnabled = false;
    setMicState('OFF');

    if (typeof setGenieState === 'function') setGenieState('idle');
    requestAnimationFrame(() => dockGenieQuietly());
}

function playEntireLessonWithGenie() {
    if (!isTheoryScreenOpen()) return;
    getGenieAudioCtx();
    const first = gParas()[0];
    if (first) readSingleGenieElement(first, true);
}
