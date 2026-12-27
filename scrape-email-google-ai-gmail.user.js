// ==UserScript==
// @name         Scrape Email -> Google AI Mode -> Gmail Compose
// @namespace    http://tampermonkey.net
// @version      2.0
// @description  Fast-tracks contact/email URLs, lazily scans other pages, opens Google AI Mode with a context-aware prompt, and opens Gmail compose.
// @author       You
// @match        *://*/*
// @grant        none
// ==/UserScript==

(function() {
    'use strict';

    // Ignore iframes and skip running the scraper on Google Search/Mail itself
    if (window.top !== window.self) return;
    const currentHost = window.location.hostname;
    if (currentHost.includes('google.com')) return;

    let cachedEmail = null;

    function extractEmail() {
        // Fast check 1: Look for explicit mailto links in HTML
        const mailto = document.querySelector('a[href^="mailto:"]');
        if (mailto) {
            const cleanMail = mailto.href.replace(/^mailto:/i, '').split('?')[0].trim();
            if (cleanMail && cleanMail.includes('@')) return cleanMail;
        }

        // Fast check 2: Regex scan on visible text
        const bodyText = document.body ? document.body.innerText : '';
        if (!bodyText) return null;

        const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
        const matches = bodyText.match(emailRegex);

        if (matches && matches.length > 0) {
            const validEmails = matches.filter(e => !/\.(png|jpg|jpeg|gif|svg|webp)$/i.test(e));
            if (validEmails.length > 0) return validEmails[0];
        }

        return null;
    }

    function createFloatingButton(emailFound) {
        if (document.getElementById('tg-outreach-btn')) return;

        const btn = document.createElement('button');
        btn.id = 'tg-outreach-btn';
        btn.innerText = `✨ AI Draft (${emailFound})`;
        Object.assign(btn.style, {
            position: 'fixed',
            bottom: '20px',
            right: '20px',
            zIndex: '999999',
            padding: '10px 16px',
            backgroundColor: '#1a73e8',
            color: '#ffffff',
            border: 'none',
            borderRadius: '20px',
            boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
            cursor: 'pointer',
            fontWeight: 'bold',
            fontSize: '13px',
            fontFamily: 'sans-serif',
            opacity: '0.92',
            transition: 'opacity 0.2s'
        });

        btn.addEventListener('mouseenter', () => btn.style.opacity = '1');
        btn.addEventListener('mouseleave', () => btn.style.opacity = '0.92');
        btn.addEventListener('click', runWorkflow);
        document.body.appendChild(btn);
    }

    function runWorkflow() {
        if (!cachedEmail) return;

        const pageTitle = document.title;
        const pageUrl = window.location.href;
        // Keep snippet around 1,500 chars so the encoded URL stays safely under browser/server limits
        const pageSnippet = document.body.innerText.replace(/\s+/g, ' ').trim().slice(0, 1500);

        const promptText =
`Analyze this website and write a concise email to ${cachedEmail}.
Determine the website's purpose first:
- If booking/travel/rental/event/appointment: Ask for confirmation, availability, exact pricing/fees, policies, and clarify missing details (use [brackets] for my dates/details).
- If business/service: Write a relevant inquiry tailored to their offerings.
- If support/info: Write a direct question about the page's topic.

Output a clear Subject line and ready-to-copy email body.

Title: ${pageTitle}
URL: ${pageUrl}
Content: "${pageSnippet}"`;

        // 1. Open Google AI Mode (udm=50) with the prompt pre-submitted via URL
        const aiModeUrl = 'https://google.com' + encodeURIComponent(promptText);
        window.open(aiModeUrl, '_blank');

        // 2. Open Gmail Compose in a new tab pre-filled with the recipient
        const gmailUrl = 'https://google.com' + encodeURIComponent(cachedEmail);
        window.open(gmailUrl, '_blank');
    }

    function performScan() {
        cachedEmail = extractEmail();
        if (cachedEmail) {
            createFloatingButton(cachedEmail);
        }
    }

    function initScanner() {
        const currentUrl = window.location.href.toLowerCase();
        const isHighPriorityUrl = currentUrl.includes('contact') || currentUrl.includes('email');

        // 1. FAST PATH: If URL contains 'contact' or 'email', scan right away
        if (isHighPriorityUrl) {
            setTimeout(performScan, 300);
            return;
        }

        // 2. LAZY PATH: For all other pages, wait until page is settled and browser CPU is idle
        setTimeout(() => {
            if ('requestIdleCallback' in window) {
                window.requestIdleCallback(performScan, { timeout: 8000 });
            } else {
                setTimeout(performScan, 3000);
            }
        }, 2500);
    }

    if (document.readyState === 'complete') {
        initScanner();
    } else {
        window.addEventListener('load', initScanner);
    }
})();
