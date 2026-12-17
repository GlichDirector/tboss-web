import { test } from 'node:test';
import assert from 'node:assert/strict';
import { badAgent, probePath } from '../lib/bots.ts';

test('good bots and browsers pass', () => {
  for (const ua of [
    'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)',
    'Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0)',
    'facebookexternalhit/1.1', 'WhatsApp/2.23.20.0',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
    'curl/8.5.0', null,
  ]) assert.equal(badAgent(ua), false, String(ua));
});

test('bad bots are refused', () => {
  for (const ua of ['sqlmap/1.7', 'Mozilla/5.0 (compatible; AhrefsBot/7.0)', 'Mozilla/5.0 (Linux) Bytespider', 'Nuclei - Open-source project', 'Mozilla/5.00 (Nikto/2.5.0)'])
    assert.equal(badAgent(ua), true, ua);
});

test('attack probes are caught, real pages are not', () => {
  for (const p of ['/wp-login.php', '/wp-admin/', '/.env', '/.git/config', '/phpmyadmin/', '/index.php', '/backup.sql', '/api/.env', '/backup', '/wp-content/plugins/x.js'])
    assert.equal(probePath(p), true, p);
  for (const p of ['/', '/work', '/work/weddings', '/journal/our-story', '/media/work/abc/w1600.webp', '/admin', '/g/amaka-2026', '/api/cron/daily', '/sitemap.xml', '/robots.txt', '/preserving-legacy', '/journal/backup-your-photos', '/journal/pma-portraits'])
    assert.equal(probePath(p), false, p);
});
