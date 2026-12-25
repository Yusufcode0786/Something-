// Menu kholna-band karna aur screens badalna (strict Auth Gate enforced)

function _isLoggedIn() {
    if (typeof getActiveUser === 'function') {
        return !!getActiveUser();
    }
    return true;
}

function toggleMenu() {
    if (!_isLoggedIn()) {
        if (typeof enforceAuthGate === 'function') enforceAuthGate();
        return;
    }
    var sidebar = document.getElementById("mySidebar");
    var overlay = document.getElementById("overlay");
    if (sidebar && overlay) {
        if (sidebar.style.left === "0px") {
            sidebar.style.left = "-250px"; overlay.style.display = "none";
        } else {
            sidebar.style.left = "0px"; overlay.style.display = "block";
        }
    }
}

function switchTab(screenId) {
    if (!_isLoggedIn()) {
        if (typeof enforceAuthGate === 'function') enforceAuthGate();
        return;
    }
    const screens = ['home-screen', 'lesson-screen', 'theory-screen', 'practice-screen', 'questions-screen', 'account-screen'];
    screens.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
    });

    const target = document.getElementById(screenId);
    if (target) target.style.display = 'block';

    let navItems = document.querySelectorAll('.nav-item');
    if (navItems.length >= 5) {
        navItems.forEach(item => item.classList.remove('active'));
        if (screenId === 'home-screen') navItems[0].classList.add('active');
        if (screenId === 'lesson-screen' || screenId === 'theory-screen') navItems[1].classList.add('active');
        if (screenId === 'practice-screen') navItems[2].classList.add('active');
        if (screenId === 'questions-screen') navItems[3].classList.add('active');
        if (screenId === 'account-screen') navItems[4].classList.add('active');
    }

    if (screenId === 'lesson-screen' && !document.getElementById('lesson-list-container').innerHTML) openLevel(currentLevelName);
    if (screenId === 'home-screen') {
        updateHomeProgress();
        if (typeof updateTopBarAccountBadge === 'function') updateTopBarAccountBadge();
        if (typeof renderContinueCard === 'function') renderContinueCard();
    }
    if (typeof updateGenieScreenVisibility === 'function') updateGenieScreenVisibility(screenId);
    if (screenId === 'account-screen' && typeof renderAccountScreen === 'function') {
        renderAccountScreen();
    }
}
