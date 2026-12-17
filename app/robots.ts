import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/site';
import { BLOCKED_BOTS } from '@/lib/bots';

// Who may crawl the site, and where.
// Private parts (studio admin, client galleries, loyalty cards, invoices, booking links, API)
// are closed to every bot. Bad bots that ignore these rules are refused in proxy.ts.

const PRIVATE = ['/admin', '/api/', '/g/', '/card/', '/invoice/', '/confirm/', '/journal/*/preview'];

// Search engines, AI answer engines and link previews: the whole public site, photos included.
const SEARCH_AND_ANSWERS = [
  'Googlebot', 'Googlebot-Image', 'Bingbot', 'DuckDuckBot', 'Applebot', 'YandexBot', 'Slurp',
  'OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User',
  'DuckAssistBot', 'MistralAI-User',
  'facebookexternalhit', 'meta-externalfetcher', 'Twitterbot', 'LinkedInBot', 'WhatsApp', 'TelegramBot',
  'Slackbot', 'Discordbot', 'Pinterestbot',
];

// AI training crawlers: they may learn the studio's pages (so AI assistants know and suggest Tboss)
// but not copy the photographs themselves.
const AI_TRAINING = ['GPTBot', 'ClaudeBot', 'Google-Extended', 'Applebot-Extended', 'CCBot', 'meta-externalagent', 'Amazonbot'];
const PHOTOS = ['/media/', '/photos/'];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: SEARCH_AND_ANSWERS, allow: '/', disallow: PRIVATE },
      { userAgent: AI_TRAINING, allow: '/', disallow: [...PRIVATE, ...PHOTOS] },
      { userAgent: BLOCKED_BOTS, disallow: '/' },
      { userAgent: '*', allow: '/', disallow: PRIVATE },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
