// ==UserScript==
// @name         One-Click Microsoft Rewards Daily Claim
// @namespace    http://tampermonkey.net
// @version      1.3
// @description  Shows a daily button on Google and Bing to open Microsoft Rewards and click daily claim buttons.
// @match        https://google.com/*
// @match        https://*.google.com/*
// @match        https://bing.com/*
// @match        https://*.bing.com/*
// @match        https://microsoft.com/*
// @match        https://*.microsoft.com/*
// @grant        GM_openInTab
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_registerMenuCommand
// @run-at       document-idle
// ==/UserScript==

(function () {
    'use strict';

    const host = window.location.hostname;

    GM_registerMenuCommand('Reset Daily Rewards Button', () => {
        GM_setValue('lastClickedDate', '');
        window.location.reload();
    });

    const getTodayKey = () => {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    };

    const isGoogle = host === 'google.com' || host.endsWith('.google.com');
    const isBing = host === 'bing.com' || host.endsWith('.bing.com');
    const isMicrosoft = host === 'microsoft.com' || host.endsWith('.microsoft.com');

    if (isGoogle || (isBing && host !== 'rewards.bing.com')) {
        const today = getTodayKey();
        const lastClickedDate = GM_getValue('lastClickedDate', '');

        if (lastClickedDate === today) {
            return;
        }

        const btn = document.createElement('button');
        btn.textContent = '🪙 Claim Daily Points';
        Object.assign(btn.style, {
            position: 'fixed',
            bottom: '20px',
            right: '20px',
            zIndex: '2147483647',
            padding: '10px 16px',
            backgroundColor: '#0078D4',
            color: '#ffffff',
            border: 'none',
            borderRadius: '8px',
            fontSize: '14px',
            fontFamily: 'system-ui, -apple-system, sans-serif',
            fontWeight: 'bold',
            cursor: 'pointer',
            boxShadow: '0 4px 10px rgba(0,0,0,0.25)'
        });

        btn.addEventListener('mouseenter', () => {
            btn.style.backgroundColor = '#005A9E';
        });
        btn.addEventListener('mouseleave', () => {
            btn.style.backgroundColor = '#0078D4';
        });

        btn.addEventListener('click', () => {
            GM_setValue('lastClickedDate', getTodayKey());
            GM_setValue('autoClaimActive', true);
            GM_setValue('autoClaimTimestamp', Date.now());
            btn.remove();

            GM_openInTab('https://rewards.bing.com/', { active: true, insert: true });
        });

        document.body.appendChild(btn);
    }

    if (isBing || isMicrosoft) {
        const isActive = GM_getValue('autoClaimActive', false);
        const timestamp = GM_getValue('autoClaimTimestamp', 0);

        if (!isActive || Date.now() - timestamp > 120000) {
            GM_setValue('autoClaimActive', false);
            return;
        }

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

                if (isMatch && !el.dataset.tmClaimed) {
                    el.dataset.tmClaimed = 'true';
                    el.click();
                    clickedAny = true;
                }
            }
            return clickedAny;
        };

        let attempts = 0;
        const maxAttempts = 20;

        const interval = setInterval(() => {
            attempts++;

            const clickedSignIn = findAndClickAll(['sign in', 'sign in now'], true);
            if (clickedSignIn) {
                return;
            }

            const clickedClaim = findAndClickAll([
                'claim',
                'claim now',
                'claim points',
                'check in',
                'collect',
                'got it'
            ]);

            if (clickedClaim) {
                setTimeout(() => {
                    GM_setValue('autoClaimActive', false);
                    clearInterval(interval);
                }, 2000);
                return;
            }

            if (attempts >= maxAttempts) {
                GM_setValue('autoClaimActive', false);
                clearInterval(interval);
            }
        }, 1000);
    }
})();
