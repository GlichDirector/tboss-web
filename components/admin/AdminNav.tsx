'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import NavIcon from './NavIcon';

type Area = 'dashboard' | 'calendar' | 'clients' | 'galleries' | 'payments' | 'website' | 'settings';
const groups: { title: string; items: { href: string; label: string; area: Area; badge?: 'enq' | 'leg' }[] }[] = [
  { title: 'Overview', items: [{ href: '/admin', label: 'Dashboard', area: 'dashboard' }, { href: '/admin/calendar', label: 'Calendar', area: 'calendar' }] },
  { title: 'Clients', items: [
    { href: '/admin/clients', label: 'Clients', area: 'clients' }, { href: '/admin/enquiries', label: 'Enquiries', area: 'clients', badge: 'enq' },
    { href: '/admin/legacy', label: 'Legacy nominations', area: 'clients', badge: 'leg' },
    { href: '/admin/orders', label: 'Orders & bookings', area: 'clients' }, { href: '/admin/galleries', label: 'Client galleries', area: 'galleries' },
    { href: '/admin/payments', label: 'Payments & invoices', area: 'payments' }, { href: '/admin/loyalty', label: 'Loyalty card', area: 'clients' },
  ] },
  { title: 'Website', items: [
    { href: '/admin/website', label: 'Pages & design', area: 'website' }, { href: '/admin/journal', label: 'Journal', area: 'website' },
    { href: '/admin/work', label: 'Work', area: 'website' }, { href: '/admin/analytics', label: 'Analytics', area: 'website' },
    { href: '/admin/emails', label: 'Emails', area: 'website' },
  ] },
  { title: 'Studio', items: [{ href: '/admin/settings', label: 'Settings', area: 'settings' }, { href: '/admin/team', label: 'Team', area: 'settings' }] },
];

const ICON: Record<string, string> = {
  '/admin': 'dashboard', '/admin/calendar': 'calendar', '/admin/clients': 'clients', '/admin/enquiries': 'enquiries', '/admin/legacy': 'legacy',
  '/admin/orders': 'orders', '/admin/galleries': 'galleries', '/admin/payments': 'payments', '/admin/website': 'website', '/admin/journal': 'journal',
  '/admin/work': 'work', '/admin/analytics': 'analytics', '/admin/emails': 'emails', '/admin/settings': 'settings', '/admin/team': 'team', '/admin/loyalty': 'loyalty',
};

export default function AdminNav({ newEnquiries, newNominations = 0, areas }: { newEnquiries: number; newNominations?: number; areas: Area[] }) {
  const path = usePathname() || '/admin';
  const on = (href: string) => (href === '/admin' ? path === '/admin' : path.startsWith(href));
  return (
    <nav aria-label="Studio" className="a-nav">
      {groups.map((g) => {
        const items = g.items.filter((i) => areas.includes(i.area));
        if (!items.length) return null;
        return (
          <div key={g.title} className="a-group">
            <span className="a-gtitle">{g.title}</span>
            {items.map((i) => (
              <Link key={i.href} href={i.href} aria-current={on(i.href) ? 'page' : undefined}>
                <NavIcon name={ICON[i.href] || 'dashboard'} />
                <span style={{ flex: '1 1 auto' }}>{i.label}</span>
                {i.badge === 'enq' && newEnquiries > 0 && <span className="a-count">{newEnquiries}</span>}
                {i.badge === 'leg' && newNominations > 0 && <span className="a-count">{newNominations}</span>}
              </Link>
            ))}
          </div>
        );
      })}
    </nav>
  );
}
