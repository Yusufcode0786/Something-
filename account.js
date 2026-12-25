// Yusufcode Academy — Email ID + 6-Digit OTP Account System (EmailJS Live Mode + Offline Demo Mode)

const YCA_USERS_KEY = 'yca_users_v2';
const YCA_ACTIVE_KEY = 'yca_active_user_v2';
const YCA_EMAILJS_KEY = 'yca_emailjs_cfg_v1';
const YCA_AVATARS = ['🦊', '🐼', '🚀', '🦁', '🐉', '👨‍💻', '👩‍💻', '⚡'];

let selectedSignupAvatar = '🚀';
let activeAuthMode = 'login'; // 'login' | 'signup'
let otpSession = null; // { email, mode, name, avatar, code, expiresAt, attempts, resendAt }
let otpTimerHandle = null;

function getAllUsers() {
    try {
        const raw = JSON.parse(localStorage.getItem(YCA_USERS_KEY));
        return (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
    } catch (e) {
        return {};
    }
}

function saveAllUsers(users) {
    localStorage.setItem(YCA_USERS_KEY, JSON.stringify(users));
}

function getEmailJsConfig() {
    try {
        const cfg = JSON.parse(localStorage.getItem(YCA_EMAILJS_KEY));
        if (cfg && cfg.serviceId && cfg.templateId && cfg.publicKey) return cfg;
    } catch (e) {}
    return null;
}

function getActiveEmail() {
    const em = localStorage.getItem(YCA_ACTIVE_KEY);
    if (!em) return null;
    const users = getAllUsers();
    return users[em] ? em : null;
}

function getActiveUser() {
    const em = getActiveEmail();
    if (!em) return null;
    return getAllUsers()[em] || null;
}

// Prefix for localStorage keys in progress.js (guest keeps '' for backward compatibility)
function getUserStoragePrefix() {
    const em = getActiveEmail();
    return em ? ('u_' + em.replace(/[^a-z0-9]/g, '_') + '_') : '';
}

function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function generateOtpCode() {
    if (window.crypto && window.crypto.getRandomValues) {
        const arr = new Uint32Array(1);
        window.crypto.getRandomValues(arr);
        return String(100000 + (arr[0] % 900000));
    }
    return String(Math.floor(100000 + Math.random() * 900000));
}

function todayStr() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function yesterdayStr() {
    const d = new Date(Date.now() - 86400000);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function recordUserActivity(xpGain) {
    const em = getActiveEmail();
    if (!em) return;
    const users = getAllUsers();
    const user = users[em];
    if (!user) return;

    user.xp = (user.xp || 0) + (xpGain || 0);
    const today = todayStr();
    if (user.lastActiveDate !== today) {
        if (user.lastActiveDate === yesterdayStr()) {
            user.streak = (user.streak || 0) + 1;
        } else {
            user.streak = 1;
        }
        user.lastActiveDate = today;
    }
    saveAllUsers(users);
    updateTopBarAccountBadge();
    if (typeof syncProgressToFirestore === 'function') syncProgressToFirestore();
}

function getRankInfo(xp) {
    if (xp >= 5000) return { label: 'Legend', icon: '👑' };
    if (xp >= 2000) return { label: 'Pro Coder', icon: '🔥' };
    if (xp >= 800) return { label: 'Developer', icon: '⚡' };
    if (xp >= 200) return { label: 'Learner', icon: '🌱' };
    return { label: 'Beginner', icon: '🎯' };
}

function getAllCoursesSummary() {
    const prefix = getUserStoragePrefix();
    const courseNames = [
        'Python', 'C++', 'C#', 'Java', 'Kotlin',
        'Linux OS', 'Shell Programming', 'Termux & ADB',
        'Computer Networking', 'IP & Routers'
    ];
    const levels = ['Basic', 'Intermediate', 'Advanced', 'Projects'];
    let grandTotal = 0;
    let grandDone = 0;
    const perCourse = [];

    courseNames.forEach(c => {
        let cTotal = 0;
        let cDone = 0;
        levels.forEach(lv => {
            let listLen = 0;
            if (typeof LESSON_DATA !== 'undefined' && LESSON_DATA[c + '/' + lv] && Array.isArray(LESSON_DATA[c + '/' + lv].hi)) {
                listLen = LESSON_DATA[c + '/' + lv].hi.length;
            }
            cTotal += listLen;
            try {
                const saved = JSON.parse(localStorage.getItem(prefix + 'passed_' + c + '_' + lv)) || [];
                cDone += saved.filter(n => n <= listLen).length;
            } catch (e) {}
        });
        grandTotal += cTotal;
        grandDone += cDone;
        perCourse.push({ name: c, done: cDone, total: cTotal });
    });

    return { grandDone, grandTotal: grandTotal || 1850, perCourse };
}

function updateTopBarAccountBadge() {
    const badge = document.getElementById('top-account-badge');
    const user = getActiveUser();
    if (badge) {
        badge.textContent = user ? (user.avatar + ' ' + user.name.split(' ')[0]) : ('📧 ' + T('Sign In', 'Sign In'));
    }

    const greetEl = document.querySelector('#home-screen .header h1');
    if (greetEl) {
        if (user) {
            const firstName = user.name.split(' ')[0];
            greetEl.textContent = T('Namaste, ' + firstName + '! 👋', 'Hello, ' + firstName + '! 👋');
        } else {
            greetEl.textContent = T('Namaste! 👋', 'Hello! 👋');
        }
    }

    const statsStrip = document.getElementById('home-gamified-strip');
    if (statsStrip) {
        if (user) {
            statsStrip.style.display = 'flex';
            const streakEl = document.getElementById('strip-streak');
            const xpEl = document.getElementById('strip-xp');
            const rankEl = document.getElementById('strip-rank');
            const rank = getRankInfo(user.xp || 0);
            if (streakEl) streakEl.textContent = '🔥 ' + (user.streak || 1) + 'd';
            if (xpEl) xpEl.textContent = '⚡ ' + (user.xp || 0) + ' XP';
            if (rankEl) rankEl.textContent = rank.icon + ' ' + rank.label;
        } else {
            statsStrip.style.display = 'none';
        }
    }
}

function setAuthStatus(msg, isError) {
    const el = document.getElementById('auth-status-msg');
    if (!el) return;
    el.textContent = msg;
    el.className = 'auth-status ' + (isError ? 'err' : 'ok');
    el.style.display = msg ? 'block' : 'none';
}

function setDemoOtpBanner(msg) {
    const el = document.getElementById('demo-otp-banner');
    if (!el) return;
    el.textContent = msg;
    el.style.display = msg ? 'block' : 'none';
}

function resetOtpStep() {
    otpSession = null;
    if (otpTimerHandle) {
        clearInterval(otpTimerHandle);
        otpTimerHandle = null;
    }
    const step1 = document.getElementById('otp-step-1');
    const step2 = document.getElementById('otp-step-2');
    const otpInp = document.getElementById('auth-otp-input');
    if (step1) step1.style.display = 'block';
    if (step2) step2.style.display = 'none';
    if (otpInp) otpInp.value = '';
    setDemoOtpBanner('');
    setAuthStatus('', false);
}

function switchAuthTab(mode) {
    activeAuthMode = mode;
    resetOtpStep();
    const loginTab = document.getElementById('tab-login');
    const signupTab = document.getElementById('tab-signup');
    const signupFields = document.getElementById('signup-only-fields');
    const sendBtn = document.getElementById('send-otp-btn');
    const verifyBtn = document.getElementById('verify-otp-btn');

    if (loginTab) loginTab.classList.toggle('active', mode === 'login');
    if (signupTab) signupTab.classList.toggle('active', mode === 'signup');
    if (signupFields) signupFields.style.display = (mode === 'signup') ? 'block' : 'none';
    if (sendBtn) {
        sendBtn.textContent = T('📨 Email par OTP Bhejein', '📨 Send OTP to Email');
    }
    if (verifyBtn) {
        verifyBtn.textContent = (mode === 'signup')
            ? T('✅ OTP Verify & Account Banayein', '✅ Verify OTP & Create Account')
            : T('🔓 OTP Verify & Sign In', '🔓 Verify OTP & Sign In');
    }
}

function renderAvatarPicker() {
    const picker = document.getElementById('avatar-picker');
    if (!picker) return;
    picker.innerHTML = '';
    YCA_AVATARS.forEach(av => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'avatar-opt' + (av === selectedSignupAvatar ? ' active' : '');
        btn.textContent = av;
        btn.onclick = () => {
            selectedSignupAvatar = av;
            renderAvatarPicker();
        };
        picker.appendChild(btn);
    });
}

function startOtpTimer() {
    if (otpTimerHandle) clearInterval(otpTimerHandle);
    const update = () => {
        if (!otpSession) return;
        const now = Date.now();
        const expLeft = Math.max(0, Math.ceil((otpSession.expiresAt - now) / 1000));
        const resendLeft = Math.max(0, Math.ceil((otpSession.resendAt - now) / 1000));
        const timerEl = document.getElementById('otp-timer-text');
        const resendBtn = document.getElementById('resend-otp-btn');

        const mins = Math.floor(expLeft / 60);
        const secs = String(expLeft % 60).padStart(2, '0');
        if (timerEl) {
            timerEl.textContent = expLeft > 0
                ? T('OTP valid hai: ' + mins + ':' + secs, 'OTP expires in: ' + mins + ':' + secs)
                : T('OTP expire ho gaya. Resend karein.', 'OTP expired. Please resend.');
        }
        if (resendBtn) {
            resendBtn.disabled = resendLeft > 0;
            resendBtn.textContent = resendLeft > 0
                ? T('Resend (' + resendLeft + 's)', 'Resend (' + resendLeft + 's)')
                : T('🔄 OTP Dobara Bhejein', '🔄 Resend OTP');
        }
        if (expLeft === 0) {
            clearInterval(otpTimerHandle);
            otpTimerHandle = null;
        }
    };
    update();
    otpTimerHandle = setInterval(update, 1000);
}

async function sendRealEmailOtp(email, name, otpCode) {
    const cfg = getEmailJsConfig();
    if (!cfg) return { sentLive: false };
    const resp = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            service_id: cfg.serviceId,
            template_id: cfg.templateId,
            user_id: cfg.publicKey,
            template_params: {
                to_email: email,
                user_name: name || 'Learner',
                otp_code: otpCode,
                app_name: 'Yusufcode Academy'
            }
        })
    });
    if (!resp.ok) {
        const errText = await resp.text().catch(() => '');
        throw new Error(errText || 'EmailJS error ' + resp.status);
    }
    return { sentLive: true };
}

async function requestEmailOtp(e) {
    if (e) e.preventDefault();
    const emailInput = document.getElementById('auth-email');
    const nameInput = document.getElementById('auth-fullname');
    const sendBtn = document.getElementById('send-otp-btn');

    const email = (emailInput ? emailInput.value : '').trim().toLowerCase();
    const fullName = (nameInput ? nameInput.value : '').trim();

    if (!isValidEmail(email)) {
        setAuthStatus(T('Sahi Email ID daalein (jaise name@gmail.com).', 'Please enter a valid Email ID (e.g. name@gmail.com).'), true);
        return;
    }

    const users = getAllUsers();

    if (activeAuthMode === 'signup') {
        if (fullName.length < 2) {
            setAuthStatus(T('Apna naam likhein (kam se kam 2 letters).', 'Please enter your name (at least 2 letters).'), true);
            return;
        }
        if (users[email]) {
            setAuthStatus(T('Ye Email ID pehle se registered hai. Sign In tab use karein.', 'This Email ID is already registered. Please use Sign In.'), true);
            return;
        }
    } else {
        if (!users[email]) {
            setAuthStatus(T('Ye Email ID registered nahi hai. Pehle Create Account karein.', 'Email ID not found. Please Create Account first.'), true);
            return;
        }
    }

    const code = generateOtpCode();
    const now = Date.now();
    otpSession = {
        email: email,
        mode: activeAuthMode,
        name: activeAuthMode === 'signup' ? fullName : users[email].name,
        avatar: activeAuthMode === 'signup' ? selectedSignupAvatar : users[email].avatar,
        code: code,
        expiresAt: now + 5 * 60 * 1000,
        resendAt: now + 30 * 1000,
        attempts: 0
    };

    if (sendBtn) sendBtn.disabled = true;
    setAuthStatus(T('OTP bheja ja raha hai...', 'Sending OTP...'), false);

    try {
        const res = await sendRealEmailOtp(email, otpSession.name, code);
        const step1 = document.getElementById('otp-step-1');
        const step2 = document.getElementById('otp-step-2');
        const sentToEl = document.getElementById('otp-sent-to');
        if (step1) step1.style.display = 'none';
        if (step2) step2.style.display = 'block';
        if (sentToEl) sentToEl.textContent = T('6-digit OTP bheja gaya: ', '6-digit OTP sent to: ') + email;

        if (res.sentLive) {
            setDemoOtpBanner('');
            setAuthStatus(T('Live OTP aapke Email Inbox (ya Spam folder) mein bhej diya gaya hai! 📩', 'Live OTP sent to your Email Inbox (check Spam if needed)! 📩'), false);
        } else {
            setAuthStatus(T('OTP ready hai! (Offline/Demo Mode — neeche EmailJS setup karke live email bhej sakte hain)', 'OTP ready! (Offline/Demo Mode — configure EmailJS below for live emails)'), false);
            setDemoOtpBanner(T('🔑 Demo OTP Code: ' + code + '  (5 min valid)', '🔑 Demo OTP Code: ' + code + '  (valid 5 min)'));
        }
        startOtpTimer();
        const otpInp = document.getElementById('auth-otp-input');
        if (otpInp) otpInp.focus();
    } catch (err) {
        setAuthStatus(T('EmailJS se mail nahi gaya, Demo OTP mode use ho raha hai.', 'EmailJS delivery failed; falling back to Demo OTP mode.'), true);
        const step1 = document.getElementById('otp-step-1');
        const step2 = document.getElementById('otp-step-2');
        if (step1) step1.style.display = 'none';
        if (step2) step2.style.display = 'block';
        setDemoOtpBanner(T('🔑 Demo OTP Code: ' + code + '  (5 min valid)', '🔑 Demo OTP Code: ' + code + '  (valid 5 min)'));
        startOtpTimer();
    } finally {
        if (sendBtn) sendBtn.disabled = false;
    }
}

async function resendEmailOtp() {
    if (!otpSession) return;
    if (Date.now() < otpSession.resendAt) return;
    const code = generateOtpCode();
    const now = Date.now();
    otpSession.code = code;
    otpSession.expiresAt = now + 5 * 60 * 1000;
    otpSession.resendAt = now + 30 * 1000;
    otpSession.attempts = 0;

    try {
        const res = await sendRealEmailOtp(otpSession.email, otpSession.name, code);
        if (res.sentLive) {
            setDemoOtpBanner('');
            setAuthStatus(T('Naya OTP aapke email par bhej diya gaya hai! 📩', 'New OTP sent to your email! 📩'), false);
        } else {
            setAuthStatus(T('Naya OTP generate ho gaya!', 'New OTP generated!'), false);
            setDemoOtpBanner(T('🔑 Demo OTP Code: ' + code + '  (5 min valid)', '🔑 Demo OTP Code: ' + code + '  (valid 5 min)'));
        }
    } catch (e) {
        setDemoOtpBanner(T('🔑 Demo OTP Code: ' + code + '  (5 min valid)', '🔑 Demo OTP Code: ' + code + '  (valid 5 min)'));
    }
    startOtpTimer();
}

function verifyEmailOtp(e) {
    if (e) e.preventDefault();
    if (!otpSession) {
        resetOtpStep();
        return;
    }
    const otpInp = document.getElementById('auth-otp-input');
    const entered = (otpInp ? otpInp.value : '').trim().replace(/\s+/g, '');

    if (Date.now() > otpSession.expiresAt) {
        setAuthStatus(T('OTP expire ho gaya hai. Resend OTP dabayein.', 'OTP expired. Please tap Resend OTP.'), true);
        return;
    }
    if (otpSession.attempts >= 5) {
        setAuthStatus(T('5 galat attempts ho gaye. Naya OTP mangwayein.', 'Too many wrong attempts (5). Please request a new OTP.'), true);
        return;
    }
    if (entered !== otpSession.code) {
        otpSession.attempts += 1;
        setAuthStatus(T('Galat OTP! (' + (5 - otpSession.attempts) + ' attempts bache hain)', 'Incorrect OTP! (' + (5 - otpSession.attempts) + ' attempts left)'), true);
        return;
    }

    const users = getAllUsers();
    if (otpSession.mode === 'signup') {
        users[otpSession.email] = {
            email: otpSession.email,
            name: otpSession.name,
            avatar: otpSession.avatar,
            verified: true,
            xp: 50,
            streak: 1,
            lastActiveDate: todayStr(),
            createdAt: todayStr()
        };
        saveAllUsers(users);
    }

    localStorage.setItem(YCA_ACTIVE_KEY, otpSession.email);
    localStorage.setItem(YCA_LAST_EMAIL_KEY, otpSession.email);
    closeOtherLoginSheet();
    if (otpSession.mode === 'login') {
        recordUserActivity(0);
    }
    resetOtpStep();
    onAccountChanged();
}

function saveEmailJsSettings() {
    const sid = (document.getElementById('ejs-service-id') || {}).value?.trim() || '';
    const tid = (document.getElementById('ejs-template-id') || {}).value?.trim() || '';
    const pk = (document.getElementById('ejs-public-key') || {}).value?.trim() || '';
    if (!sid || !tid || !pk) {
        setAuthStatus(T('Service ID, Template ID aur Public Key teeno bhariye.', 'Please fill Service ID, Template ID, and Public Key.'), true);
        return;
    }
    localStorage.setItem(YCA_EMAILJS_KEY, JSON.stringify({ serviceId: sid, templateId: tid, publicKey: pk }));
    updateEmailJsBadge();
        if (typeof updateChatGptQuickAccountBtn === 'function') updateChatGptQuickAccountBtn();
    setAuthStatus(T('EmailJS Live OTP mode save ho gaya! ✅', 'EmailJS Live OTP mode saved! ✅'), false);
}

function clearEmailJsSettings() {
    localStorage.removeItem(YCA_EMAILJS_KEY);
    ['ejs-service-id', 'ejs-template-id', 'ejs-public-key'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    updateEmailJsBadge();
        if (typeof updateChatGptQuickAccountBtn === 'function') updateChatGptQuickAccountBtn();
    setAuthStatus(T('Offline/Demo OTP mode active kar diya gaya.', 'Switched back to Offline/Demo OTP mode.'), false);
}

function updateEmailJsBadge() {
    const badge = document.getElementById('otp-mode-badge');
    const cfg = getEmailJsConfig();
    if (badge) {
        badge.textContent = cfg
            ? T('🟢 Live EmailJS OTP Active', '🟢 Live EmailJS OTP Active')
            : T('🟡 Demo/Offline OTP Mode', '🟡 Demo/Offline OTP Mode');
    }
    if (cfg) {
        const s = document.getElementById('ejs-service-id');
        const t = document.getElementById('ejs-template-id');
        const p = document.getElementById('ejs-public-key');
        if (s && !s.value) s.value = cfg.serviceId;
        if (t && !t.value) t.value = cfg.templateId;
        if (p && !p.value) p.value = cfg.publicKey;
    }
}

function logoutAccount() {
    if (typeof signOutFirebase === 'function') signOutFirebase();
    localStorage.removeItem(YCA_ACTIVE_KEY);
    onAccountChanged();
}

function editProfileName() {
    const user = getActiveUser();
    if (!user) return;
    const nextName = prompt(T('Apna naya naam likhein:', 'Enter your new display name:'), user.name);
    if (!nextName || nextName.trim().length < 2) return;
    const users = getAllUsers();
    users[user.email].name = nextName.trim();
    saveAllUsers(users);
    onAccountChanged();
}

function cycleProfileAvatar() {
    const user = getActiveUser();
    if (!user) return;
    const idx = YCA_AVATARS.indexOf(user.avatar);
    const nextAv = YCA_AVATARS[(idx + 1) % YCA_AVATARS.length];
    const users = getAllUsers();
    users[user.email].avatar = nextAv;
    saveAllUsers(users);
    onAccountChanged();
}

function exportAccountBackup() {
    const user = getActiveUser();
    const prefix = getUserStoragePrefix();
    const progressData = {};
    for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && (k.startsWith(prefix + 'passed_') || k.startsWith(prefix + 'tasks_'))) {
            progressData[k] = localStorage.getItem(k);
        }
    }
    const safeName = user ? user.email.replace(/[^a-z0-9]/g, '_') : 'guest';
    const payload = {
        app: 'Yusufcode Academy',
        version: 2,
        exportedAt: new Date().toISOString(),
        user: user || { email: 'guest', name: 'Guest' },
        progress: progressData
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'yusufcode_backup_' + safeName + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function triggerImportBackup() {
    const inp = document.getElementById('backup-file-input');
    if (inp) inp.click();
}

function handleImportBackupFile(e) {
    const file = e.target && e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
        try {
            const data = JSON.parse(reader.result);
            if (!data || data.app !== 'Yusufcode Academy' || !data.progress || typeof data.progress !== 'object') {
                alert(T('Ye valid Yusufcode Academy backup file nahi hai.', 'This is not a valid Yusufcode Academy backup file.'));
                return;
            }
            if (data.user && data.user.email && isValidEmail(data.user.email)) {
                const users = getAllUsers();
                users[data.user.email] = data.user;
                saveAllUsers(users);
                localStorage.setItem(YCA_ACTIVE_KEY, data.user.email);
            }
            Object.keys(data.progress).forEach(k => {
                if (typeof data.progress[k] === 'string' && (k.includes('passed_') || k.includes('tasks_'))) {
                    localStorage.setItem(k, data.progress[k]);
                }
            });
            onAccountChanged();
            alert(T('Backup successfully restore ho gaya! 🎉', 'Backup restored successfully! 🎉'));
        } catch (err) {
            alert(T('Backup file read nahi ho payi.', 'Could not read backup file.'));
        }
    };
    reader.readAsText(file);
    e.target.value = '';
}

function resetCurrentProgress() {
    const ok = confirm(T('Kya aap is account ki saari lesson progress reset karna chahte hain?', 'Reset all lesson progress for this account?'));
    if (!ok) return;
    const prefix = getUserStoragePrefix();
    const toRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && (k.startsWith(prefix + 'passed_') || k.startsWith(prefix + 'tasks_'))) {
            toRemove.push(k);
        }
    }
    toRemove.forEach(k => localStorage.removeItem(k));
    const em = getActiveEmail();
    if (em) {
        const users = getAllUsers();
        if (users[em]) {
            users[em].xp = 0;
            saveAllUsers(users);
        }
    }
    onAccountChanged();
}


function enforceAuthGate() {
    const user = getActiveUser();
    const vid = document.getElementById('auth-bg-video');
    if (!user) {
        document.body.classList.add('auth-locked');
        if (typeof updateGenieScreenVisibility === 'function') updateGenieScreenVisibility(null);
        if (vid) {
            vid.muted = true;
            vid.play().catch(() => {});
        }
        renderAvatarPicker();
        updateEmailJsBadge();
        if (typeof updateChatGptQuickAccountBtn === 'function') updateChatGptQuickAccountBtn();
        const guestHint = document.getElementById('guest-mode-note');
        if (guestHint) {
            guestHint.textContent = T(
                'App use karne ke liye apni Email ID aur 6-digit OTP se Sign In ya Create Account karein.',
                'Sign In or Create Account with your Email ID and 6-digit OTP to unlock the app.'
            );
        }
        return false;
    } else {
        document.body.classList.remove('auth-locked');
        if (vid) {
            try { vid.pause(); } catch (e) {}
        }
        return true;
    }
}

function renderAccountScreen() {
    const titleEl = document.getElementById('account-screen-title');
    if (titleEl) titleEl.textContent = T('👤 Mera Account', '👤 My Account');
    const profileBox = document.getElementById('account-profile-view');
    const user = getActiveUser();
    if (!user) {
        enforceAuthGate();
        return;
    }
    if (profileBox) profileBox.style.display = 'block';

    const summary = getAllCoursesSummary();
    const rank = getRankInfo(user.xp || 0);

    const avEl = document.getElementById('prof-avatar');
    const nameEl = document.getElementById('prof-name');
    const emailEl = document.getElementById('prof-username');
    const rankEl = document.getElementById('prof-rank');
    const streakEl = document.getElementById('prof-stat-streak');
    const xpEl = document.getElementById('prof-stat-xp');
    const doneEl = document.getElementById('prof-stat-done');

    if (avEl) {
        avEl.innerHTML = '';
        if (user.picture && /^https:\/\//.test(user.picture)) {
            const img = document.createElement('img');
            img.src = user.picture;
            img.alt = user.name;
            img.style.width = '100%';
            img.style.height = '100%';
            img.style.objectFit = 'cover';
            img.style.borderRadius = '17px';
            img.onerror = () => { avEl.textContent = user.avatar || '🚀'; };
            avEl.appendChild(img);
        } else {
            avEl.textContent = user.avatar || '🚀';
        }
    }
    if (nameEl) nameEl.textContent = user.name;
    if (emailEl) emailEl.textContent = '✅ ' + user.email + ' • ' + (user.createdAt || todayStr());
    if (rankEl) rankEl.textContent = rank.icon + ' ' + rank.label;
    if (streakEl) streakEl.textContent = (user.streak || 1) + 'd';
    if (xpEl) xpEl.textContent = String(user.xp || 0);
    if (doneEl) doneEl.textContent = summary.grandDone + '/' + summary.grandTotal;

    const listEl = document.getElementById('prof-course-progress');
    if (listEl) {
        listEl.innerHTML = '';
        summary.perCourse.forEach(c => {
            const pct = c.total ? Math.round((c.done / c.total) * 100) : 0;
            const row = document.createElement('div');
            row.className = 'prof-course-row';

            const head = document.createElement('div');
            head.className = 'prof-course-head';
            const left = document.createElement('span');
            left.textContent = c.name;
            const right = document.createElement('span');
            right.textContent = c.done + ' / ' + c.total + ' (' + pct + '%)';
            head.appendChild(left);
            head.appendChild(right);

            const bar = document.createElement('div');
            bar.className = 'progress-bar';
            const fill = document.createElement('div');
            fill.className = 'progress-fill';
            fill.style.width = pct + '%';
            bar.appendChild(fill);

            row.appendChild(head);
            row.appendChild(bar);
            listEl.appendChild(row);
        });
    }
}

function onAccountChanged() {
    const unlocked = enforceAuthGate();
    updateTopBarAccountBadge();
    if (unlocked) {
        renderAccountScreen();
        if (typeof updateHomeProgress === 'function') updateHomeProgress();
        const listContainer = document.getElementById('lesson-list-container');
        if (listContainer) listContainer.innerHTML = '';
        if (typeof switchTab === 'function') switchTab('home-screen');
    } else {
        switchAuthTab('login');
    }
}

function initAccountSystem() {
    if (typeof initFirebaseBridge === 'function') initFirebaseBridge();
    const unlocked = enforceAuthGate();
    updateTopBarAccountBadge();
    if (unlocked) {
        renderAccountScreen();
    } else {
        switchAuthTab('login');
        setTimeout(initGoogleGsiIfReady, 600);
    }
}


// ================= CONTINUE WITH GOOGLE (GSI LIVE + OFFLINE CHOOSER FALLBACK) =================
const YCA_GOOGLE_CID_KEY = 'yca_google_client_id_v1';
// Optional: apna Google Cloud Web OAuth Client ID yahan directly paste kar sakte hain (HTTPS/localhost par live Google Sign-In chalega)
const DEFAULT_GOOGLE_CLIENT_ID = '';

function getGoogleClientId() {
    return (localStorage.getItem(YCA_GOOGLE_CID_KEY) || DEFAULT_GOOGLE_CLIENT_ID || '').trim();
}

function saveGoogleClientId() {
    const inp = document.getElementById('google-client-id-input');
    const val = (inp ? inp.value : '').trim();
    if (!val || !val.includes('.apps.googleusercontent.com')) {
        setAuthStatus(T('Valid Google Client ID daalein (....apps.googleusercontent.com).', 'Enter a valid Google Client ID (....apps.googleusercontent.com).'), true);
        return;
    }
    localStorage.setItem(YCA_GOOGLE_CID_KEY, val);
    initGoogleGsiIfReady();
    updateEmailJsBadge();
        if (typeof updateChatGptQuickAccountBtn === 'function') updateChatGptQuickAccountBtn();
    setAuthStatus(T('Google Sign-In Client ID save ho gaya! ✅', 'Google Sign-In Client ID saved! ✅'), false);
}

function clearGoogleClientId() {
    localStorage.removeItem(YCA_GOOGLE_CID_KEY);
    const inp = document.getElementById('google-client-id-input');
    if (inp) inp.value = '';
    const slot = document.getElementById('gsi-button-slot');
    if (slot) { slot.innerHTML = ''; slot.style.display = 'none'; }
    updateEmailJsBadge();
        if (typeof updateChatGptQuickAccountBtn === 'function') updateChatGptQuickAccountBtn();
    setAuthStatus(T('Google Client ID hata diya gaya (Local Account Chooser active).', 'Google Client ID cleared (Local Account Chooser active).'), false);
}

function decodeJwtPayload(jwt) {
    try {
        const parts = jwt.split('.');
        if (parts.length < 2) return null;
        const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const json = decodeURIComponent(atob(b64).split('').map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join(''));
        return JSON.parse(json);
    } catch (e) {
        return null;
    }
}

function completeGoogleSignIn(profile) {
    const email = (profile.email || '').trim().toLowerCase();
    const name = (profile.name || email.split('@')[0] || 'Learner').trim();
    if (!isValidEmail(email)) {
        setAuthStatus(T('Valid Gmail / Email ID zaroori hai.', 'A valid Gmail / Email ID is required.'), true);
        return;
    }
    const users = getAllUsers();
    if (!users[email]) {
        users[email] = {
            email: email,
            name: name,
            avatar: '🚀',
            picture: profile.picture || '',
            provider: 'google',
            verified: true,
            xp: 50,
            streak: 1,
            lastActiveDate: todayStr(),
            createdAt: todayStr()
        };
    } else {
        users[email].name = users[email].name || name;
        if (profile.picture) users[email].picture = profile.picture;
        users[email].provider = 'google';
    }
    saveAllUsers(users);
    localStorage.setItem(YCA_ACTIVE_KEY, email);
    localStorage.setItem(YCA_LAST_EMAIL_KEY, email);
    recordUserActivity(0);
    closeGoogleChooser();
    resetOtpStep();
    onAccountChanged();
}

function handleGoogleCredentialResponse(response) {
    if (!response || !response.credential) return;
    const payload = decodeJwtPayload(response.credential);
    if (!payload || !payload.email) {
        setAuthStatus(T('Google account verify nahi ho paya. Dobara try karein.', 'Could not verify Google account. Please try again.'), true);
        return;
    }
    completeGoogleSignIn({
        email: payload.email,
        name: payload.name || payload.given_name || payload.email.split('@')[0],
        picture: payload.picture || ''
    });
}

function initGoogleGsiIfReady() {
    const cid = getGoogleClientId();
    const inp = document.getElementById('google-client-id-input');
    if (inp && cid && !inp.value) inp.value = cid;
    if (!cid) return false;
    if (location.protocol === 'file:') return false;
    if (!(window.google && window.google.accounts && window.google.accounts.id)) return false;

    try {
        window.google.accounts.id.initialize({
            client_id: cid,
            callback: handleGoogleCredentialResponse,
            auto_select: false,
            cancel_on_tap_outside: true
        });
        const slot = document.getElementById('gsi-button-slot');
        if (slot) {
            slot.innerHTML = '';
            slot.style.display = 'flex';
            window.google.accounts.id.renderButton(slot, {
                theme: 'outline',
                size: 'large',
                shape: 'pill',
                width: 310,
                text: 'continue_with'
            });
        }
        return true;
    } catch (e) {
        return false;
    }
}

async function startGoogleSignIn() {
    if (typeof isFirebaseLive === 'function' && isFirebaseLive()) {
        const handled = await signInWithFirebaseGoogle();
        if (handled) return;
    }
    const cid = getGoogleClientId();
    if (cid && location.protocol !== 'file:' && window.google && window.google.accounts && window.google.accounts.id) {
        initGoogleGsiIfReady();
        try {
            window.google.accounts.id.prompt();
            return;
        } catch (e) {}
    }
    openGoogleChooser();
}

function openGoogleChooser() {
    const modal = document.getElementById('google-chooser-modal');
    const listEl = document.getElementById('g-saved-accounts-list');
    if (!modal || !listEl) return;

    listEl.innerHTML = '';
    const users = getAllUsers();
    const savedEmails = Object.keys(users);
    savedEmails.forEach(em => {
        const u = users[em];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'gms-account-row';

        const av = document.createElement('span');
        av.className = 'gms-av';
        if (u.picture && /^https:\/\//.test(u.picture)) {
            const img = document.createElement('img');
            img.src = u.picture;
            img.style.width = '100%';
            img.style.height = '100%';
            img.style.objectFit = 'cover';
            img.style.borderRadius = '50%';
            av.appendChild(img);
        } else {
            av.style.background = getColorForEmail(u.email);
            av.textContent = (u.name || u.email || 'U').trim().charAt(0).toUpperCase();
        }

        const info = document.createElement('div');
        info.className = 'gms-info';
        const nm = document.createElement('div');
        nm.className = 'gms-name';
        nm.textContent = u.name;
        const ml = document.createElement('div');
        ml.className = 'gms-email';
        ml.textContent = u.email;
        info.appendChild(nm);
        info.appendChild(ml);

        btn.appendChild(av);
        btn.appendChild(info);
        btn.onclick = () => completeGoogleSignIn({ email: u.email, name: u.name, picture: u.picture || '' });
        listEl.appendChild(btn);
    });

    // If no accounts saved yet, open the Add Account form immediately; otherwise show list + "Add another account"
    toggleAddGoogleForm(savedEmails.length === 0);
    modal.style.display = 'flex';
}

function closeGoogleChooser() {
    const modal = document.getElementById('google-chooser-modal');
    if (modal) modal.style.display = 'none';
}

function submitLocalGoogleAccount(e) {
    if (e) e.preventDefault();
    const nm = (document.getElementById('g-local-name') || {}).value || '';
    const em = (document.getElementById('g-local-email') || {}).value || '';
    if (nm.trim().length < 2 || !isValidEmail(em.trim().toLowerCase())) {
        alert(T('Sahi naam aur Gmail ID daalein.', 'Please enter a valid name and Gmail ID.'));
        return;
    }
    completeGoogleSignIn({ name: nm.trim(), email: em.trim().toLowerCase(), picture: '' });
}


// ================= CHATGPT-STYLE SPLASH + MATERIAL DARK ACCOUNT CHOOSER =================
const YCA_LAST_EMAIL_KEY = 'yca_last_email_v1';
const GMS_AV_COLORS = ['#1a73e8', '#188038', '#d93025', '#e37400', '#9334e6', '#007b83'];

function getColorForEmail(em) {
    let h = 0;
    for (let i = 0; i < em.length; i++) h = (h * 31 + em.charCodeAt(i)) >>> 0;
    return GMS_AV_COLORS[h % GMS_AV_COLORS.length];
}

function updateChatGptQuickAccountBtn() {
    const btn = document.getElementById('cgpt-quick-account-btn');
    const avEl = document.getElementById('cgpt-quick-av');
    const emEl = document.getElementById('cgpt-quick-email');
    if (!btn) return;

    const users = getAllUsers();
    const lastEm = localStorage.getItem(YCA_LAST_EMAIL_KEY);
    const candidate = (lastEm && users[lastEm]) ? users[lastEm] : (Object.values(users)[0] || null);

    if (!candidate) {
        btn.style.display = 'none';
        return;
    }
    btn.style.display = 'flex';
    btn.dataset.email = candidate.email;
    if (emEl) emEl.textContent = candidate.email;
    if (avEl) {
        avEl.innerHTML = '';
        if (candidate.picture && /^https:\/\//.test(candidate.picture)) {
            const img = document.createElement('img');
            img.src = candidate.picture;
            img.style.width = '100%';
            img.style.height = '100%';
            img.style.objectFit = 'cover';
            img.style.borderRadius = '50%';
            avEl.appendChild(img);
        } else {
            avEl.style.background = getColorForEmail(candidate.email);
            avEl.textContent = (candidate.name || candidate.email || 'U').trim().charAt(0).toUpperCase();
        }
    }
}

function quickContinueLastAccount() {
    const btn = document.getElementById('cgpt-quick-account-btn');
    const em = btn ? btn.dataset.email : null;
    const users = getAllUsers();
    if (em && users[em]) {
        completeGoogleSignIn({ email: users[em].email, name: users[em].name, picture: users[em].picture || '' });
    } else {
        openGoogleChooser();
    }
}

function toggleAddGoogleForm(show) {
    const form = document.getElementById('gms-add-form');
    const addBtn = document.getElementById('gms-add-toggle-btn');
    if (form) form.style.display = show ? 'block' : 'none';
    if (addBtn) addBtn.style.display = show ? 'none' : 'flex';
    if (show) {
        const inp = document.getElementById('g-local-name');
        if (inp) inp.focus();
    }
}

function openOtherLoginSheet() {
    const m = document.getElementById('other-login-modal');
    if (m) m.style.display = 'flex';
    renderAvatarPicker();
    updateEmailJsBadge();
}

function closeOtherLoginSheet() {
    const m = document.getElementById('other-login-modal');
    if (m) m.style.display = 'none';
}
