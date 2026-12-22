// ==UserScript==
// @name         Microsoft Rewards Daily Claim (All Sites)
// @namespace    http://tampermonkey.net
// @version      3.0
// @description  Daily floating button on any website to open Microsoft Rewards and auto-claim points.
// @match        *://*/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function () {
    'use strict';

    const getTodayKey = () => {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    };

    const isRewardsPage = window.location.hostname === 'rewards.bing.com';

    if (isRewardsPage && window.location.hash.includes('autoclaim')) {
        const findAndClickAll = (keywords, exactOnly = false) => {
            let clickedAny = false;
            const elements = Array.from(
                document.querySelectorAll('a, button, span[role="button"], div[role="button"]')
            );

            for (const el of elements) {
                const text = (el.innerText || el.textContent || '').trim().toLowerCase();
                if (!text || text.length > 40) {
                    continue;
                }

                const isMatch = exactOnly
                    ? keywords.some((keyword) => text === keyword)
                    : keywords.some((keyword) => text === keyword || text.startsWith(keyword));

                if (isMatch && !el.dataset.msClaimed) {
                    el.dataset.msClaimed = 'true';
                    el.click();
                    clickedAny = true;
                }
            }
            return clickedAny;
        };

        let attempts = 0;
        const interval = setInterval(() => {
            attempts++;

            if (findAndClickAll(['sign in', 'sign in now'], true)) {
                return;
            }

            if (
                findAndClickAll([
                    'claim',
                    'claim now',
                    'claim points',
                    'check in',
                    'collect',
                    'got it'
                ])
            ) {
                setTimeout(() => {
                    history.replaceState(null, '', window.location.pathname);
                    clearInterval(interval);
                }, 2000);
                return;
            }

            if (attempts >= 20) {
                history.replaceState(null, '', window.location.pathname);
                clearInterval(interval);
            }
        }, 1000);

        return;
    }

    const storageKey = 'ms_rewards_claimed_date';

    function createClaimButton() {
        if (document.getElementById('ms-rewards-claim-btn')) {
            return;
        }
        if (localStorage.getItem(storageKey) === getTodayKey()) {
            return;
        }

        const btn = document.createElement('button');
        btn.id = 'ms-rewards-claim-btn';
        btn.textContent = '🪙 Claim Points';

        Object.assign(btn.style, {
            position: 'fixed',
            bottom: '80px',
            left: '14px',
            zIndex: '2147483647',
            padding: '10px 14px',
            fontSize: '13px',
            fontWeight: '600',
            fontFamily: '-apple-system, BlinkMacSystemFont, sans-serif',
            color: '#ffffff',
            backgroundColor: '#0078D4',
            border: '1px solid rgba(255,255,255,0.25)',
            borderRadius: '20px',
            boxShadow: '0 4px 12px rgba(0,0,0,0.35)',
            opacity: '0.95',
            cursor: 'pointer',
            touchAction: 'manipulation',
            WebkitTapHighlightColor: 'transparent'
        });

        btn.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();

            localStorage.setItem(storageKey, getTodayKey());
            btn.remove();

            window.open('https://rewards.bing.com/#autoclaim', '_blank');
        });

        document.body.appendChild(btn);
    }

    createClaimButton();
    setInterval(createClaimButton, 1000);
})();
