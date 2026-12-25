// =============================================================
// app.js — App ki global state aur startup setup
// =============================================================

let currentLang = "Python";
let currentLessonNum = 1;
let currentLevelName = "Basic";
let totalLessonsInLevel = 20;

window.addEventListener('DOMContentLoaded', () => {
    // 1. Pyodide startup par load NAHI kar rahe (Lazy Loading -> fast startup!)
    checkApiKey();

    // 2. Dark / Light theme set karein
    const dark = localStorage.getItem('theme') === 'dark';
    const toggle = document.getElementById('dark-toggle');
    if (toggle) toggle.checked = dark;
    setTheme(dark);

    // 3. Account & Auth Gate init karein
    if (typeof initAccountSystem === 'function') initAccountSystem();

    // 4. Language, Home Progress aur Continue Learning card update karein
    applyLanguage();
    updateHomeProgress();
    if (typeof renderContinueCard === 'function') renderContinueCard();
    if (typeof initGenieTutor === 'function') initGenieTutor();

    // 5. Offline PWA Service Worker (sirf http/https par register hoga)
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
        navigator.serviceWorker.register('sw.js').catch(() => {});
    }
});
