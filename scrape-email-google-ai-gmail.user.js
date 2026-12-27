// ==UserScript==
// @name         Scrape Email -> Google Search Prompt -> Gmail Compose (iOS Safari)
// @namespace    http://tampermonkey.net
// @version      2.4
// @description  iOS Safari compatible: lazily finds emails, runs a Google Search prompt, and opens Gmail compose.
// @author       You
// @match        *://*/*
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    if (window.top !== window.self) {
        return;
    }
    if (window.location.hostname.includes('google.com')) {
        return;
    }

    let cachedEmail = null;

    function extractEmail() {
        const mailto = document.querySelector('a[href^="mailto:"]');
        if (mailto) {
            const cleanMail = mailto.href.replace(/^mailto:/i, '').split('?')[0].trim();
            if (cleanMail && cleanMail.includes('@')) {
                return cleanMail;
            }
        }

        const bodyText = document.body ? document.body.innerText : '';
        if (!bodyText) {
            return null;
        }

        const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
        const matches = bodyText.match(emailRegex);

        if (matches && matches.length > 0) {
            const validEmails = matches.filter((email) => !/\.(png|jpg|jpeg|gif|svg|webp)$/i.test(email));
            if (validEmails.length > 0) {
                return validEmails[0];
            }
        }

        return null;
    }

    function createFloatingButton(emailFound) {
        if (document.getElementById('tg-outreach-btn')) {
            return;
        }

        const btn = document.createElement('a');
        btn.id = 'tg-outreach-btn';
        btn.href = '#';
        btn.textContent = `✨ Draft Email (${emailFound})`;
        Object.assign(btn.style, {
            position: 'fixed',
            bottom: '70px',
            right: '16px',
            zIndex: '2147483647',
            padding: '10px 14px',
            backgroundColor: '#1a73e8',
            color: '#ffffff',
            textDecoration: 'none',
            borderRadius: '20px',
            boxShadow: '0 4px 12px rgba(0,0,0,0.25)',
            fontWeight: 'bold',
            fontSize: '13px',
            fontFamily: '-apple-system, BlinkMacSystemFont, sans-serif',
            WebkitTapHighlightColor: 'transparent'
        });

        btn.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            runWorkflow();
        });

        document.body.appendChild(btn);
    }

    function runWorkflow() {
        if (!cachedEmail) {
            return;
        }

        const pageTitle = document.title;
        const pageUrl = window.location.href;
        const pageSnippet = document.body.innerText.replace(/\s+/g, ' ').trim().slice(0, 1000);

        const promptText =
`Write a concise email to ${cachedEmail} based on this website.
Determine the site's purpose first:
- If booking/travel/rental/event/appointment: Ask for confirmation, availability, exact pricing/fees, policies, and missing details (use [brackets] for my dates/details).
- If business/service: Write a relevant inquiry tailored to their offerings.
- If support/info: Write a direct question about the page's topic.

Output a Subject line and email body.

Title: ${pageTitle}
URL: ${pageUrl}
Content: "${pageSnippet}"`;

        const googleSearchUrl = new URL('https://www.google.com/search');
        googleSearchUrl.searchParams.set('q', promptText);

        const gmailUrl = new URL('https://mail.google.com/mail/');
        gmailUrl.searchParams.set('view', 'cm');
        gmailUrl.searchParams.set('fs', '1');
        gmailUrl.searchParams.set('to', cachedEmail);

        window.open(gmailUrl.toString(), '_blank');

        setTimeout(() => {
            window.open(googleSearchUrl.toString(), '_blank');
        }, 150);
    }

    function performScan() {
        cachedEmail = extractEmail();
        if (cachedEmail) {
            createFloatingButton(cachedEmail);
        }
    }

    function initScanner() {
        const currentUrl = window.location.href.toLowerCase();
        if (currentUrl.includes('contact') || currentUrl.includes('email')) {
            setTimeout(performScan, 300);
            return;
        }

        setTimeout(performScan, 2500);
    }

    if (document.readyState === 'complete') {
        initScanner();
    } else {
        window.addEventListener('load', initScanner);
    }
})();
