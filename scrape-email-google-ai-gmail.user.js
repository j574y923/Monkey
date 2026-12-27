// ==UserScript==
// @name         Contact Page -> Google Prompt + Gmail Draft (iOS Safari)
// @namespace    http://tampermonkey.net
// @version      3.1
// @description  Adds two buttons on contact/email pages: ask Google for a draft, then compose in Gmail.
// @author       You
// @match        *://*/*
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    if (window.top !== window.self) {
        return;
    }
    if (/(^|\.)google\.[a-z.]+$/i.test(window.location.hostname)) {
        return;
    }

    const BOX_ID = 'tg-outreach-box';
    let email = '';

    function extractEmail() {
        for (const link of document.querySelectorAll('a[href^="mailto:" i]')) {
            let address = link.getAttribute('href').slice(7).split('?')[0];
            try {
                address = decodeURIComponent(address);
            } catch {
                // Keep the original value if it contains malformed percent-encoding.
            }
            address = address.split(',')[0].trim();
            if (address.includes('@')) {
                return address;
            }
        }

        const source = document.documentElement.innerHTML;
        const matches = source.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi) || [];
        return matches.find((match) => !/\.(png|jpe?g|gif|svg|webp)$/i.test(match)) || '';
    }

    function isContactPage() {
        return /contact|e-?mail/i.test(window.location.href);
    }

    function buildPrompt() {
        const snippet = document.body.innerText.replace(/\s+/g, ' ').trim().slice(0, 800);
        return `Write a concise email to ${email || '[recipient]'} based on this website.
If it is booking/travel/rental/event/appointment: ask about availability, exact price and fees, policies and missing details (use [brackets] for my dates/details).
If it is a business/service: write a relevant enquiry about their offerings.
If it is support/info: ask a direct question about the page topic.
Give a Subject line and email body.

Title: ${document.title}
URL: ${window.location.href}
Content: "${snippet}"`;
    }

    function googleUrl() {
        return 'https://www.google.com/search?q=' + encodeURIComponent(buildPrompt());
    }

    function gmailUrl() {
        const subject = encodeURIComponent(`Enquiry: ${document.title}`);
        return `https://mail.google.com/mail/mu/mp/997/#co?to=${encodeURIComponent(email)}&subject=${subject}`;
    }

    function makeButton(label, color, getUrl, newTab) {
        const link = document.createElement('a');
        link.textContent = label;
        link.href = '#';
        if (newTab) {
            link.target = '_blank';
            link.rel = 'noopener';
        }
        link.style.cssText = `display:block;padding:11px 16px;border-radius:20px;background:${color};` +
            'color:#fff;font:bold 14px -apple-system,sans-serif;text-decoration:none;text-align:center;' +
            'box-shadow:0 4px 12px rgba(0,0,0,.25)';
        link.addEventListener('click', (event) => {
            link.href = getUrl();
            event.stopPropagation();
        });
        return link;
    }

    function scan() {
        if (!document.body) {
            return;
        }
        email = extractEmail();
        const existingBox = document.getElementById(BOX_ID);
        if (!email && !isContactPage()) {
            if (existingBox) {
                existingBox.remove();
            }
            return;
        }
        if (existingBox) {
            return;
        }

        const box = document.createElement('div');
        box.id = BOX_ID;
        box.style.cssText = 'position:fixed;right:16px;bottom:calc(80px + env(safe-area-inset-bottom));' +
            'z-index:2147483647;display:flex;flex-direction:column;gap:8px';
        box.append(
            makeButton('1. ✨ Ask Google', '#1a73e8', googleUrl, true),
            makeButton('2. ✉️ Open Gmail', '#d93025', gmailUrl, true)
        );
        document.body.appendChild(box);
    }

    setTimeout(scan, 500);
    setTimeout(scan, 2500);
    setInterval(scan, 5000);
})();
