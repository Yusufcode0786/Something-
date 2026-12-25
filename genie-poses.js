// =============================================================
// genie-poses.js — Event-Driven Pose State Machine for Genie
// (ZERO random roaming, ZERO idle spinning/bobbing — animates
//  ONLY while speaking/explaining, pointing toward the text!)
// =============================================================

const POSE_NAMES = ['wave', 'explain', 'idea', 'right', 'left', 'present', 'thinking', 'celebrate', 'crossed'];
const POSES = Object.fromEntries(POSE_NAMES.map(n => [n, `assets/poses/${n}.webp`]));

let gPose = '';
let gLayer = 0;
let gSpeakPoseTimer = null;
let gSpeakStep = 0;
window.genieState = 'hidden'; // 'hidden' | 'idle' | 'standby' | 'listening' | 'thinking' | 'speaking'

function gShow(name, withPop) {
    const box = document.querySelector('#genie-custom-wrap .g3d');
    if (!box || !POSES[name] || name === gPose) return;
    gPose = name;
    gLayer ^= 1;
    const imgs = box.querySelectorAll('img');
    if (imgs.length < 2) return;
    imgs[gLayer].src = POSES[name];
    imgs.forEach((im, i) => { im.style.opacity = i === gLayer ? '1' : '0'; });
    if (withPop) {
        box.classList.remove('pop');
        void box.offsetWidth;
        box.classList.add('pop');
    } else {
        box.classList.remove('pop');
    }
}

function gClearSpeakPoseTimer() {
    if (gSpeakPoseTimer) {
        clearInterval(gSpeakPoseTimer);
        gSpeakPoseTimer = null;
    }
}

function gGetDirectionalPose() {
    const anchor = document.getElementById('genie-anchor');
    const side = anchor?.dataset?.side || 'right';
    return side === 'left' ? 'right' : 'left';
}

function setGenieState(state, spokenText) {
    window.genieState = state;
    const anchor = document.getElementById('genie-anchor');
    const box = document.querySelector('#genie-custom-wrap .g3d');
    gClearSpeakPoseTimer();

    if (anchor) {
        anchor.classList.remove(
            'genie-state-hidden', 'genie-state-idle', 'genie-state-standby',
            'genie-state-listening', 'genie-state-thinking', 'genie-state-speaking',
            'genie-speaking', 'genie-listening', 'genie-standby', 'idle-mode', 'active-mode'
        );
        anchor.classList.add('genie-state-' + state);
    }

    if (state === 'hidden') {
        if (box) box.classList.remove('talk', 'pop');
        return;
    }

    if (state === 'idle') {
        if (anchor) anchor.classList.add('idle-mode');
        if (box) box.classList.remove('talk', 'pop');
        gShow('crossed', false);
        return;
    }

    if (state === 'standby') {
        if (anchor) anchor.classList.add('idle-mode', 'genie-standby');
        if (box) box.classList.remove('talk', 'pop');
        gShow('crossed', false);
        return;
    }

    if (state === 'listening') {
        if (anchor) anchor.classList.add('genie-listening', 'active-mode');
        if (box) box.classList.remove('talk', 'pop');
        gShow('present', false);
        return;
    }

    if (state === 'thinking') {
        if (anchor) anchor.classList.add('active-mode');
        if (box) box.classList.remove('talk', 'pop');
        gShow('thinking', false);
        return;
    }

    if (state === 'speaking') {
        if (anchor) anchor.classList.add('genie-speaking', 'active-mode');
        const txt = String(spokenText || document.getElementById('genie-cap-text')?.textContent || '');
        if (/शाबाश|बिल्कुल सही|shabaash|shabash|bilkul sahi|well done|spot on|awesome/i.test(txt)) {
            gShow('celebrate', true);
            return;
        }
        const dirPose = gGetDirectionalPose();
        const cycle = [dirPose, 'explain', 'idea', 'present', dirPose];
        gSpeakStep = 0;
        gShow(cycle[0], true);
        gSpeakPoseTimer = setInterval(() => {
            if (window.genieState !== 'speaking') {
                gClearSpeakPoseTimer();
                return;
            }
            gSpeakStep = (gSpeakStep + 1) % cycle.length;
            const d = gGetDirectionalPose();
            const pose = (gSpeakStep === 0 || gSpeakStep === 4) ? d : cycle[gSpeakStep];
            gShow(pose, true);
        }, 1700);
    }
}

function setGenieMouth(shape) {
    const ids = ['g-mouth-closed', 'g-mouth-small', 'g-mouth-open', 'g-mouth-tongue', 'g-mouth-round'];
    ids.forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        if (id === 'g-mouth-closed') el.style.display = shape === 'closed' ? '' : 'none';
        else if (id === 'g-mouth-small') el.style.display = shape === 'small' ? '' : 'none';
        else if (id === 'g-mouth-open' || id === 'g-mouth-tongue') el.style.display = shape === 'open' ? '' : 'none';
        else if (id === 'g-mouth-round') el.style.display = shape === 'round' ? '' : 'none';
    });

    const box = document.querySelector('#genie-custom-wrap .g3d');
    if (box) {
        box.classList.toggle('talk', shape === 'open' || shape === 'round');
        return;
    }

    const img = document.getElementById('genie-custom-img');
    if (img && typeof GENIE_CONFIG !== 'undefined' && String(GENIE_CONFIG.customIdleData).startsWith('data:image/')) {
        const talkSrc = GENIE_CONFIG.customTalkData;
        if ((shape === 'open' || shape === 'round') && talkSrc) img.src = talkSrc;
        else img.src = GENIE_CONFIG.customIdleData;
    }
}

function applyGenieCharacterVisuals() {
    const own = typeof GENIE_CONFIG !== 'undefined' && String(GENIE_CONFIG.customIdleData).startsWith('data:image/');
    const svg = document.getElementById('genie-default-svg');
    const wrap = document.getElementById('genie-custom-wrap');
    if (!wrap) return;

    if (svg) svg.style.display = 'none';
    wrap.style.display = 'block';

    if (own) {
        wrap.innerHTML = '<img id="genie-custom-img" alt="Genie">';
        wrap.firstChild.src = GENIE_CONFIG.customIdleData;
        gPose = '';
    } else if (!wrap.querySelector('.g3d')) {
        wrap.innerHTML = '<div class="g3d"><img alt=""><img id="genie-custom-img" alt="Genie"></div>';
        gPose = '';
        gShow('crossed', false);
    }
}

window.addEventListener('DOMContentLoaded', () => {
    Object.values(POSES).forEach(src => { const im = new Image(); im.src = src; });
    applyGenieCharacterVisuals();
});
