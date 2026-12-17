// Bots the site refuses. robots.txt asks them to stay away; proxy.ts enforces it for those that ignore it.

// Heavy scrapers that bring no visitors.
export const BLOCKED_BOTS = [
  'AhrefsBot', 'SemrushBot', 'MJ12bot', 'DotBot', 'BLEXBot', 'DataForSeoBot', 'PetalBot', 'Bytespider',
  'SeekportBot', 'Barkrowler', 'serpstatbot', 'ImagesiftBot', 'Diffbot', 'omgili', 'Timpibot', 'MegaIndex',
];

// Hacking and vulnerability-scanning tools.
const SCANNERS = [
  'sqlmap', 'nikto', 'nmap', 'masscan', 'zgrab', 'nuclei', 'acunetix', 'wpscan', 'dirbuster', 'gobuster',
  'ffuf', 'feroxbuster', 'netsparker', 'openvas', 'w3af', 'havij', 'jorgee', 'censysinspect', 'fuzz faster',
];

const BAD_AGENT = new RegExp(BLOCKED_BOTS.concat(SCANNERS).map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'i');

// Paths that only attackers ask for: WordPress, PHP, secrets and server files. This site has none of them.
const PROBE = /(^|\/)(wp-admin|wp-login|wp-content|wp-includes|xmlrpc\.php|phpmyadmin|pma|cgi-bin|\.env|\.git|\.svn|\.hg|\.aws|\.ssh|\.htaccess|\.htpasswd|\.ds_store|server-status|actuator|vendor\/phpunit|config\.(php|json|yml|yaml)|backup|dump\.sql)(?=\/|$)|\.(php\d?|asp|aspx|jsp|cgi|sql|bak|old|ini|log)$/i;

export function badAgent(ua: string | null) {
  return !!ua && BAD_AGENT.test(ua);
}

export function probePath(path: string) {
  return PROBE.test(path);
}
