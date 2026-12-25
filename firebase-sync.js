// Yusufcode Academy — Firebase Auth (Google Sign-In) + Cloud Firestore Progress Sync

const YCA_FB_CFG_KEY = 'yca_firebase_cfg_v1';
let fbApp = null;
let fbAuth = null;
let fbDb = null;
let fbReady = false;
let fbSyncDebounce = null;

function getEffectiveFirebaseConfig() {
    // 1. Check config saved via in-app setup panel
    try {
        const saved = JSON.parse(localStorage.getItem(YCA_FB_CFG_KEY));
        if (saved && saved.apiKey && saved.authDomain && saved.projectId) return saved;
    } catch (e) {}
    // 2. Fallback to firebase-config.js
    if (window.YCA_FIREBASE_CONFIG && window.YCA_FIREBASE_CONFIG.apiKey && window.YCA_FIREBASE_CONFIG.authDomain && window.YCA_FIREBASE_CONFIG.projectId) {
        return window.YCA_FIREBASE_CONFIG;
    }
    return null;
}

function isFirebaseLive() {
    return fbReady && !!fbAuth;
}

function updateFirebaseStatusBadge() {
    const dot = document.getElementById('otp-mode-badge');
    const cfg = getEffectiveFirebaseConfig();
    if (dot) {
        if (fbReady) {
            dot.textContent = '🔥 Firebase Live • 10 Courses • 1,850 Lessons';
        } else if (cfg && location.protocol === 'file:') {
            dot.textContent = '⚠️ Host on HTTPS for Firebase Google Login';
        } else {
            dot.textContent = '10 Courses • 1,850 Lessons';
        }
    }
    if (cfg) {
        const map = {
            'fb-api-key': cfg.apiKey,
            'fb-auth-domain': cfg.authDomain,
            'fb-project-id': cfg.projectId,
            'fb-app-id': cfg.appId || ''
        };
        Object.keys(map).forEach(id => {
            const el = document.getElementById(id);
            if (el && !el.value) el.value = map[id];
        });
    }
}

function initFirebaseBridge() {
    const cfg = getEffectiveFirebaseConfig();
    if (!cfg || typeof window.firebase === 'undefined') {
        fbReady = false;
        updateFirebaseStatusBadge();
        return false;
    }
    try {
        fbApp = window.firebase.apps && window.firebase.apps.length
            ? window.firebase.app()
            : window.firebase.initializeApp(cfg);
        fbAuth = window.firebase.auth();
        fbDb = window.firebase.firestore ? window.firebase.firestore() : null;
        fbReady = true;
        updateFirebaseStatusBadge();

        // Listen for real Firebase Auth state changes (Google Sign-In / Sign-Out / Redirect)
        fbAuth.onAuthStateChanged(async (fbUser) => {
            if (fbUser && fbUser.email) {
                const email = fbUser.email.trim().toLowerCase();
                const name = fbUser.displayName || email.split('@')[0] || 'Learner';
                const picture = fbUser.photoURL || '';
                const users = getAllUsers();
                if (!users[email]) {
                    users[email] = {
                        email: email,
                        name: name,
                        avatar: '🚀',
                        picture: picture,
                        uid: fbUser.uid,
                        provider: 'firebase-google',
                        verified: true,
                        xp: 50,
                        streak: 1,
                        lastActiveDate: todayStr(),
                        createdAt: todayStr()
                    };
                } else {
                    users[email].uid = fbUser.uid;
                    if (picture) users[email].picture = picture;
                    users[email].provider = 'firebase-google';
                }
                saveAllUsers(users);
                localStorage.setItem(YCA_ACTIVE_KEY, email);
                localStorage.setItem(YCA_LAST_EMAIL_KEY, email);

                // Pull cloud progress from Firestore if available
                await pullProgressFromFirestore(fbUser.uid, email);

                if (typeof closeGoogleChooser === 'function') closeGoogleChooser();
                if (typeof closeOtherLoginSheet === 'function') closeOtherLoginSheet();
                if (typeof onAccountChanged === 'function') onAccountChanged();
            }
        });

        // Handle redirect result if mobile browser used signInWithRedirect
        fbAuth.getRedirectResult().catch(() => {});
        return true;
    } catch (err) {
        console.error('Firebase init failed:', err);
        fbReady = false;
        updateFirebaseStatusBadge();
        return false;
    }
}

async function signInWithFirebaseGoogle() {
    if (!isFirebaseLive()) return false;
    if (location.protocol === 'file:') {
        alert(T(
            'Firebase Google Sign-In ke liye app ko HTTPS (GitHub Pages / Firebase Hosting / localhost) par open karein. Abhi Local Account Chooser khol rahe hain.',
            'Firebase Google Sign-In requires HTTPS (GitHub Pages / Firebase Hosting / localhost). Opening Local Account Chooser for now.'
        ));
        return false;
    }
    const provider = new window.firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
        await fbAuth.signInWithPopup(provider);
        return true;
    } catch (err) {
        // On mobile WebViews where popups are blocked, fall back to redirect
        if (err && (err.code === 'auth/popup-blocked' || err.code === 'auth/operation-not-supported-in-this-environment')) {
            try {
                await fbAuth.signInWithRedirect(provider);
                return true;
            } catch (e2) {
                console.error('Firebase redirect failed:', e2);
            }
        }
        if (err && err.code !== 'auth/popup-closed-by-user') {
            alert(T('Firebase Google Sign-In error: ', 'Firebase Google Sign-In error: ') + (err.message || err.code));
        }
        return true; // handled
    }
}

async function signOutFirebase() {
    if (fbAuth && fbAuth.currentUser) {
        try {
            await fbAuth.signOut();
        } catch (e) {}
    }
}

function collectCurrentUserProgressMap() {
    const prefix = getUserStoragePrefix();
    const map = {};
    for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && (k.startsWith(prefix + 'passed_') || k.startsWith(prefix + 'tasks_'))) {
            map[k] = localStorage.getItem(k);
        }
    }
    return map;
}

function syncProgressToFirestore() {
    if (!fbReady || !fbDb || !fbAuth || !fbAuth.currentUser) return;
    clearTimeout(fbSyncDebounce);
    fbSyncDebounce = setTimeout(async () => {
        try {
            const user = getActiveUser();
            if (!user) return;
            const uid = fbAuth.currentUser.uid;
            await fbDb.collection('users').doc(uid).set({
                email: user.email,
                name: user.name,
                avatar: user.avatar || '🚀',
                picture: user.picture || '',
                xp: user.xp || 0,
                streak: user.streak || 1,
                lastActiveDate: user.lastActiveDate || todayStr(),
                progress: collectCurrentUserProgressMap(),
                updatedAt: new Date().toISOString()
            }, { merge: true });
        } catch (e) {
            console.warn('Firestore sync skipped:', e.message || e);
        }
    }, 800);
}

async function pullProgressFromFirestore(uid, email) {
    if (!fbReady || !fbDb || !uid) return;
    try {
        const snap = await fbDb.collection('users').doc(uid).get();
        if (!snap.exists) {
            // First time user: upload local state to Firestore
            syncProgressToFirestore();
            return;
        }
        const data = snap.data() || {};
        const users = getAllUsers();
        if (users[email]) {
            if (typeof data.xp === 'number' && data.xp > (users[email].xp || 0)) users[email].xp = data.xp;
            if (typeof data.streak === 'number' && data.streak > (users[email].streak || 0)) users[email].streak = data.streak;
            if (data.name) users[email].name = data.name;
            if (data.avatar) users[email].avatar = data.avatar;
            saveAllUsers(users);
        }
        if (data.progress && typeof data.progress === 'object') {
            Object.keys(data.progress).forEach(k => {
                if (typeof data.progress[k] === 'string' && (k.includes('passed_') || k.includes('tasks_'))) {
                    localStorage.setItem(k, data.progress[k]);
                }
            });
        }
    } catch (e) {
        console.warn('Firestore pull skipped:', e.message || e);
    }
}

function saveFirebaseSettings() {
    const apiKey = ((document.getElementById('fb-api-key') || {}).value || '').trim();
    const authDomain = ((document.getElementById('fb-auth-domain') || {}).value || '').trim();
    const projectId = ((document.getElementById('fb-project-id') || {}).value || '').trim();
    const appId = ((document.getElementById('fb-app-id') || {}).value || '').trim();

    if (!apiKey || !authDomain || !projectId) {
        setAuthStatus(T('Firebase apiKey, authDomain aur projectId zaroori hain.', 'Firebase apiKey, authDomain, and projectId are required.'), true);
        return;
    }
    localStorage.setItem(YCA_FB_CFG_KEY, JSON.stringify({ apiKey, authDomain, projectId, appId }));
    const ok = initFirebaseBridge();
    setAuthStatus(
        ok
            ? T('Firebase connected! Ab "Continue with Google" real Firebase Auth & Cloud Sync use karega 🔥', 'Firebase connected! "Continue with Google" now uses live Firebase Auth & Cloud Sync 🔥')
            : T('Firebase config save ho gaya. Online/HTTPS par reload karein.', 'Firebase config saved. Reload on HTTPS/online to activate.'),
        false
    );
}

function clearFirebaseSettings() {
    localStorage.removeItem(YCA_FB_CFG_KEY);
    ['fb-api-key', 'fb-auth-domain', 'fb-project-id', 'fb-app-id'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    fbReady = false;
    updateFirebaseStatusBadge();
    setAuthStatus(T('Firebase config clear kar diya gaya (Local/Offline mode active).', 'Firebase config cleared (Local/Offline mode active).'), false);
}
