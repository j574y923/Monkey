// ==UserScript==
// @name         Microsoft Rewards Daily Claim (iOS)
// @namespace    http://tampermonkey.net
// @version      1.5
// @description  Floating button on Google and Bing to open Rewards in a new tab and auto-claim daily points.
// @match        *://google.com/*
// @match        *://*.google.com/*
// @match        *://bing.com/*
// @match        *://*.bing.com/*
// @match        *://microsoft.com/*
// @match        *://*.microsoft.com/*
// @grant        GM.getValue
// @grant        GM.setValue
// @grant        GM_registerMenuCommand
// @run-at       document-idle
// ==/UserScript==

(async function () {
    'use strict';

    const host = window.location.hostname;

    GM_registerMenuCommand('Reset Daily Rewards Button', async () => {
        await GM.setValue('lastClickedDate', '');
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
        const lastClickedDate = await GM.getValue('lastClickedDate', '');

        if (lastClickedDate === today) {
            return;
        }

        const injectButton = () => {
            if (document.getElementById('ms-rewards-claim-btn')) {
                return;
            }

            const btn = document.createElement('button');
            btn.id = 'ms-rewards-claim-btn';
            btn.textContent = '🪙 Claim Daily Points';
            Object.assign(btn.style, {
                position: 'fixed',
                bottom: '90px',
                right: '16px',
                zIndex: '2147483647',
                padding: '12px 16px',
                backgroundColor: '#0078D4',
                color: '#ffffff',
                border: 'none',
                borderRadius: '10px',
                fontSize: '15px',
                fontFamily: '-apple-system, BlinkMacSystemFont, sans-serif',
                fontWeight: '600',
                boxShadow: '0 4px 12px rgba(0,0,0,0.35)',
                WebkitAppearance: 'none',
                touchAction: 'manipulation',
                WebkitTapHighlightColor: 'transparent'
            });

            btn.addEventListener('click', async () => {
                const rewardsTab = window.open('about:blank', '_blank');
                if (!rewardsTab) {
                    return;
                }

                await GM.setValue('lastClickedDate', getTodayKey());
                await GM.setValue('autoClaimActive', true);
                await GM.setValue('autoClaimTimestamp', Date.now());
                btn.remove();
                rewardsTab.location.href = 'https://rewards.bing.com/';
            });

            document.body.appendChild(btn);
        };

        if (document.body) {
            injectButton();
        } else {
            window.addEventListener('DOMContentLoaded', injectButton, { once: true });
        }
    }

    if (isBing || isMicrosoft) {
        const isActive = await GM.getValue('autoClaimActive', false);
        const timestamp = await GM.getValue('autoClaimTimestamp', 0);

        if (!isActive || Date.now() - timestamp > 120000) {
            await GM.setValue('autoClaimActive', false);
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

        const interval = setInterval(async () => {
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
                setTimeout(async () => {
                    await GM.setValue('autoClaimActive', false);
                    clearInterval(interval);
                }, 2000);
                return;
            }

            if (attempts >= maxAttempts) {
                await GM.setValue('autoClaimActive', false);
                clearInterval(interval);
            }
        }, 1000);
    }
})();
