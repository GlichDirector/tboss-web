import Link from 'next/link';
import NavIcon from '@/components/admin/NavIcon';
import { report } from '@/lib/analytics';
import { q } from '@/lib/db';
import { bookingsBetween, countNewEnquiries, lagosDate, listOrders, listPayments, longDate, naira, time12 } from '@/lib/studio';
import { requireArea } from '@/lib/team';

const C1 = '#9E3F35';
const C2 = '#C98A2E';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const short = (n: number) => (n >= 1e6 ? `₦${(n / 1e6).toFixed(1)}m` : n >= 1e3 ? `₦${Math.round(n / 1e3)}k` : naira(n));
const change = (now: number, before: number) => (!before ? (now ? 'New this period' : '') : `${now >= before ? '▲' : '▼'} ${Math.abs(Math.round(((now - before) / before) * 100))}% vs last month`);

// The last n months as 'YYYY-MM', oldest first.
function lastMonths(today: string, n: number) {
  const y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7)) - 1;
  return Array.from({ length: n }, (_, i) => { const d = new Date(Date.UTC(y, m - (n - 1 - i), 1)); return d.toISOString().slice(0, 7); });
}

function Spark({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  const pts = values.map((v, i) => `${Math.round((i / Math.max(1, values.length - 1)) * 96) + 1},${Math.round(28 - (v / max) * 26)}`).join(' ');
  return <svg aria-hidden="true" width="98" height="30" viewBox="0 0 98 30" fill="none"><polyline points={pts} stroke={C1} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function Kpi({ label, value, note, tone, icon, href, spark }: { label: string; value: string; note: string; tone?: string; icon: string; href: string; spark: number[] }) {
  return (
    <Link href={href} className="d-kpi">
      <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><span className="d-ico"><NavIcon name={icon} size={17} /></span><span className="a-sub" style={{ fontSize: 13 }}>{label}</span></span>
      <span style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 }}>
        <span style={{ display: 'flex', flexDirection: 'column' }}><span className="d-val">{value}</span><span style={{ fontSize: 12, fontWeight: 700, color: tone || 'var(--muted)' }}>{note}</span></span>
        <Spark values={spark} />
      </span>
    </Link>
  );
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const staff = await requireArea('dashboard');
  const { denied } = await searchParams;
  const can = (a: Parameters<typeof staff.areas.has>[0]) => staff.areas.has(a);
  const user = staff.user;
  const [orders, newEnq, payments, visits] = await Promise.all([
    can('clients') || can('payments') ? listOrders() : Promise.resolve([]),
    can('clients') ? countNewEnquiries() : Promise.resolve(0),
    can('payments') ? listPayments() : Promise.resolve([]),
    can('website') ? report(30).catch(() => null) : Promise.resolve(null),
  ]);
  const today = lagosDate();
  const upcoming = await bookingsBetween(today, lagosDate(14));
  const live = orders.filter((o) => o.stage !== 'Cancelled');
  const months = lastMonths(today, 7);
  const paidBy = (m: string) => payments.filter((p) => p.paid_on.startsWith(m)).reduce((s, p) => s + Number(p.amount), 0);
  const paidSeries = months.map(paidBy);
  const received = paidSeries[6];
  const owing = live.filter((o) => o.invoice?.sent_at && o.balance > 0);
  const outstanding = owing.reduce((s, o) => s + o.balance, 0);
  const owedBy = (m: string) => owing.filter((o) => (o.invoice?.sent_at || o.order.created_at).startsWith(m)).reduce((s, o) => s + o.balance, 0);
  const bookedBy = (m: string) => orders.filter((o) => o.booking?.session_date.startsWith(m)).length;
  const waitingPicks = !can('galleries') ? [] : await q<{ id: number; client_name: string; title: string }>(
    `SELECT g.id, g.client_name, g.title FROM galleries g WHERE g.stage = 'selection'
     AND EXISTS (SELECT 1 FROM selections s WHERE s.gallery_id = g.id)
     AND NOT EXISTS (SELECT 1 FROM photos p WHERE p.gallery_id = g.id AND p.folder = 'edited' AND p.ready = 1)`);

  type Todo = { text: string; href: string; tone?: 'urgent' };
  const todos: Todo[] = [];
  if (newEnq) todos.push({ text: `${newEnq} new enquir${newEnq === 1 ? 'y' : 'ies'} to answer`, href: '/admin/enquiries', tone: 'urgent' });
  for (const o of live) {
    const name = `${o.client.name} · ${o.order.title}`;
    if (o.stage === 'New') todos.push({ text: `Send the invoice: ${name}`, href: `/admin/orders/${o.order.id}?open=invoice` });
    if (o.booking?.change_request) todos.push({ text: `${o.client.name} asked to change their session`, href: `/admin/orders/${o.order.id}`, tone: 'urgent' });
    if ((o.stage === 'Paid' || o.stage === 'Part paid')) todos.push({ text: `Book the session: ${name}`, href: `/admin/orders/${o.order.id}?open=book` });
    if (o.stage === 'Shot') todos.push({ text: `Upload unedited photos: ${name}`, href: `/admin/orders/${o.order.id}` });
    if (o.booking && o.balance > 0 && o.booking.session_date >= today && o.booking.session_date <= lagosDate(7)) todos.push({ text: `${naira(o.balance)} still due before ${o.client.name}’s session on ${longDate(o.booking.session_date)}`, href: `/admin/orders/${o.order.id}`, tone: 'urgent' });
    if (o.stage === 'Gallery' && o.next === 'Mark the order delivered') todos.push({ text: `Edited photos delivered — mark the order delivered: ${name}`, href: `/admin/orders/${o.order.id}` });
  }
  for (const g of waitingPicks) todos.push({ text: `${g.client_name} sent their picks: edit and upload to Edited`, href: `/admin/galleries/${g.id}?tab=selections` });

  const strip = ['New', 'Invoice sent', 'Paid', 'Booked', 'Confirmed', 'Shot', 'Gallery'].map((s) => ({ s, n: live.filter((o) => o.stage === s || (s === 'Paid' && o.stage === 'Part paid')).length }));
  const stripMax = Math.max(1, ...strip.map((x) => x.n));

  // Income chart: the last 6 months.
  const chart = months.slice(1).map((m) => ({ m, paid: paidBy(m), owed: owedBy(m) }));
  const chartMax = Math.max(1, ...chart.map((c) => c.paid + c.owed));

  // Bookings by package (or title) this year.
  const year = today.slice(0, 4);
  const typeCount = new Map<string, number>();
  for (const o of orders) if (o.stage !== 'Cancelled' && o.order.created_at.startsWith(year)) {
    const k = (o.order.package_name || o.order.title || 'Other').trim();
    typeCount.set(k, (typeCount.get(k) || 0) + 1);
  }
  const types = [...typeCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const typeMax = Math.max(1, ...types.map((t) => t[1]));

  // Visitors line, last 30 days.
  const series = visits?.series || [];
  const vMax = Math.max(1, ...series.map((s) => s.visitors));
  const pts = series.map((s, i) => [Math.round((i / Math.max(1, series.length - 1)) * 600), Math.round(150 - (s.visitors / vMax) * 135)]);
  const line = pts.length ? 'M' + pts.map((p) => p.join(' ')).join(' L') : '';
  const visitors7 = series.slice(-7).reduce((s, d) => s + d.visitors, 0);
  const visitorsPrev7 = series.slice(-14, -7).reduce((s, d) => s + d.visitors, 0);

  const dueList = owing.sort((a, b) => (a.invoice?.due_date || '9999').localeCompare(b.invoice?.due_date || '9999')).slice(0, 5);
  const hour = Number(new Date(Date.now() + 3600000).toISOString().slice(11, 13));

  return (
    <>
      <div className="a-head">
        <div><p className="a-kicker">{longDate(today)}</p><h1>Good {hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, {user?.name.split(' ')[0]}</h1></div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {can('clients') && <Link href="/admin/clients/new" className="btn btn-outline a-sm"><NavIcon name="clients" size={16} />Add clients</Link>}
          {can('galleries') && <Link href="/admin/galleries/new" className="btn btn-accent a-sm"><NavIcon name="plus" size={16} />New gallery</Link>}
        </div>
      </div>
      {denied && <div className="alert" style={{ marginBottom: 16 }}>Your role doesn’t include that page. Ask the owner if you need it.</div>}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="d-kpis">
          {can('payments') && <Kpi label="Income this month" value={short(received)} note={change(received, paidSeries[5])} tone={received >= paidSeries[5] ? '#2F6B45' : '#A12C22'} icon="payments" href="/admin/payments" spark={paidSeries} />}
          {(can('clients') || can('calendar')) && <Kpi label="Sessions, next 2 weeks" value={String(upcoming.length)} note={`${upcoming.filter((b) => b.session_date <= lagosDate(7)).length} this week`} icon="calendar" href="/admin/calendar" spark={months.map(bookedBy)} />}
          {can('payments') && <Kpi label="Outstanding" value={short(outstanding)} note={`${owing.length} invoice${owing.length === 1 ? '' : 's'} not fully paid`} tone={outstanding ? '#A12C22' : undefined} icon="orders" href="/admin/payments" spark={months.map(owedBy)} />}
          {visits && <Kpi label="Website visitors, 7 days" value={String(visitors7)} note={visitorsPrev7 ? `${visitors7 >= visitorsPrev7 ? '▲' : '▼'} ${Math.abs(Math.round(((visitors7 - visitorsPrev7) / visitorsPrev7) * 100))}% vs the week before` : 'Counting since launch'} tone={visitors7 >= visitorsPrev7 ? '#2F6B45' : '#A12C22'} icon="analytics" href="/admin/analytics" spark={series.slice(-14).map((s) => s.visitors)} />}
        </div>

        {(can('payments') || can('clients')) && (
          <div className="d-grid2">
            {can('payments') ? (
              <section className="d-panel" aria-labelledby="inc-h">
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <div><h2 id="inc-h">Income</h2><span className="d-note">Last 6 months · paid, and still owed on invoices sent that month</span></div>
                  <div style={{ display: 'flex', gap: 14, fontSize: 12.5 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: C1 }} />Paid</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: C2 }} />Still owed</span>
                  </div>
                </div>
                <div className="d-bars" role="img" aria-label={`Income by month: ${chart.map((c) => `${MONTHS[Number(c.m.slice(5)) - 1]} ${naira(c.paid)} paid, ${naira(c.owed)} owed`).join('; ')}`}>
                  {chart.map((c) => (
                    <div key={c.m} className="d-bar" title={`${MONTHS[Number(c.m.slice(5)) - 1]}: ${naira(c.paid)} paid, ${naira(c.owed)} still owed`}>
                      <span className="a-sub" style={{ fontSize: 11, marginBottom: 4, width: 'auto' }}>{c.paid + c.owed ? short(c.paid + c.owed) : ''}</span>
                      {c.owed > 0 && <span style={{ height: `${(c.owed / chartMax) * 160}px`, background: C2, borderRadius: c.paid ? '4px 4px 0 0' : 4 }} />}
                      {c.owed > 0 && c.paid > 0 && <span style={{ height: 2, background: '#fff' }} />}
                      {c.paid > 0 && <span style={{ height: `${(c.paid / chartMax) * 160}px`, background: C1, borderRadius: c.owed ? 0 : '4px 4px 0 0' }} />}
                    </div>
                  ))}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 14, padding: '0 4px', fontSize: 11.5, color: 'var(--muted)', textAlign: 'center' }}>
                  {chart.map((c) => <span key={c.m}>{MONTHS[Number(c.m.slice(5)) - 1]}</span>)}
                </div>
              </section>
            ) : <div />}
            <section className="d-panel" aria-labelledby="types-h">
              <div><h2 id="types-h">Bookings by package</h2><span className="d-note">Orders this year</span></div>
              {types.length === 0 ? <p className="a-sub" style={{ margin: 0 }}>No orders yet this year.</p> : types.map(([name, n]) => (
                <div key={name} style={{ display: 'flex', flexDirection: 'column', gap: 5 }} title={`${name}: ${n}`}>
                  <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13 }}><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span><strong>{n}</strong></span>
                  <span className="d-track"><span className="d-fill" style={{ width: `${(n / typeMax) * 100}%` }} /></span>
                </div>
              ))}
              <Link href="/admin/orders" className="d-link" style={{ marginTop: 'auto' }}>All orders →</Link>
            </section>
          </div>
        )}

        <div className="d-half">
          {(can('clients') || can('payments')) && (
            <section className="d-panel" aria-labelledby="jr-h">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}><h2 id="jr-h">Client journey</h2><span className="d-note">Orders at each step now</span></div>
              {strip.map((x, i) => (
                <Link key={x.s} href="/admin/orders" className="d-jrow">
                  <span style={{ width: 22, height: 22, borderRadius: 999, background: '#F6EEEC', color: C1, fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{i + 1}</span>
                  <span style={{ fontSize: 13 }}>{x.s}</span>
                  <span className="d-track"><span className="d-fill" style={{ width: `${(x.n / stripMax) * 100}%`, opacity: 1 - i * 0.08 }} /></span>
                  <strong style={{ textAlign: 'right', fontSize: 13 }}>{x.n}</strong>
                </Link>
              ))}
            </section>
          )}
          {visits && (
            <section className="d-panel" aria-labelledby="vis-h">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}><div><h2 id="vis-h">Website visitors</h2><span className="d-note">Last 30 days</span></div><Link href="/admin/analytics" className="d-link">Analytics →</Link></div>
              <svg role="img" aria-label={`Website visitors each day for the last 30 days, ${visits.now.visitors} in total`} viewBox="0 0 600 160" preserveAspectRatio="none" style={{ width: '100%', height: 160 }}>
                <line x1="0" y1="15" x2="600" y2="15" stroke="#F0EEEA" /><line x1="0" y1="82" x2="600" y2="82" stroke="#F0EEEA" /><line x1="0" y1="150" x2="600" y2="150" stroke="#DDD9D3" />
                {line && <path d={`${line} L600 150 L0 150 Z`} fill={C1} fillOpacity="0.08" />}
                {line && <path d={line} fill="none" stroke={C1} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
              </svg>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--muted)' }}><span>{longDate(visits.from)}</span><span>Today</span></div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, fontSize: 12.5 }}>
                <span style={{ padding: 10, borderRadius: 8, background: '#F7F6F3', display: 'flex', flexDirection: 'column', minWidth: 0 }}><span className="a-sub">Visitors</span><strong>{visits.now.visitors}</strong></span>
                <span style={{ padding: 10, borderRadius: 8, background: '#F7F6F3', display: 'flex', flexDirection: 'column', minWidth: 0 }}><span className="a-sub">Top page</span><strong style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{visits.pages[0]?.name || '—'}</strong></span>
                <span style={{ padding: 10, borderRadius: 8, background: '#F7F6F3', display: 'flex', flexDirection: 'column', minWidth: 0 }}><span className="a-sub">Top source</span><strong>{visits.sources[0]?.name || '—'}</strong></span>
              </div>
            </section>
          )}
        </div>

        <div className="d-half">
          <section className="d-panel" aria-labelledby="up-h">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}><h2 id="up-h"><NavIcon name="calendar" size={17} />Next 2 weeks</h2><Link href="/admin/calendar" className="d-link">Open calendar</Link></div>
            {upcoming.length === 0 ? <p className="a-sub" style={{ margin: 0 }}>No sessions booked.</p> : upcoming.map((b) => (
              <Link key={b.id} href={`/admin/orders/${b.order_id}`} className="d-row" style={{ display: 'grid', gridTemplateColumns: '46px minmax(0, 1fr) auto', gap: 12, alignItems: 'center', padding: '10px 0' }}>
                <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', lineHeight: 1.1, padding: '6px 0', borderRadius: 8, background: '#F7F6F3' }}>
                  <span style={{ fontSize: 10.5, fontWeight: 700, color: C1 }}>{new Date(`${b.session_date}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short' }).toUpperCase()}</span>
                  <span style={{ fontSize: 17, fontWeight: 600 }}>{Number(b.session_date.slice(8, 10))}</span>
                </span>
                <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}><strong>{b.client_name} · {b.title}</strong><span className="a-sub" style={{ fontSize: 12.5 }}>{time12(b.session_time)}</span></span>
                <span className="d-tag" style={{ color: b.confirmed_at ? '#2F6B45' : '#8A5A14' }}>{b.confirmed_at ? 'Confirmed' : 'Not confirmed'}</span>
              </Link>
            ))}
          </section>
          {can('payments') ? (
            <section className="d-panel" aria-labelledby="due-h">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}><h2 id="due-h"><NavIcon name="payments" size={17} />Payments due</h2><Link href="/admin/payments" className="d-link">All payments</Link></div>
              {dueList.length === 0 ? <p className="a-sub" style={{ margin: 0 }}>Nothing owed right now.</p> : dueList.map((o) => {
                const late = o.invoice?.due_date && o.invoice.due_date < today;
                return (
                  <Link key={o.order.id} href={`/admin/orders/${o.order.id}`} className="d-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '10px 0' }}>
                    <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}><strong>{o.client.name}</strong><span style={{ fontSize: 12.5, color: late ? '#A12C22' : 'var(--muted)' }}>{o.invoice?.due_date ? `${late ? 'Was due' : 'Due'} ${longDate(o.invoice.due_date)}` : o.order.title}</span></span>
                    <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}><strong>{naira(o.balance)}</strong><span className="a-sub" style={{ fontSize: 12 }}>{o.paid ? 'Balance' : 'Not paid yet'}</span></span>
                  </Link>
                );
              })}
            </section>
          ) : <div />}
        </div>

        <section className="d-panel" aria-labelledby="todo-h">
          <h2 id="todo-h">Needs your attention ({todos.length})</h2>
          {todos.length === 0 ? <p className="a-sub" style={{ margin: 0 }}>All caught up.</p> : todos.map((t, i) => (
            <div key={i} className="d-row" style={{ display: 'grid', gridTemplateColumns: '34px minmax(0, 1fr) auto', gap: 12, alignItems: 'center', padding: '10px 0' }}>
              <span style={{ width: 34, height: 34, borderRadius: 10, background: '#F7F6F3', color: t.tone ? '#A12C22' : '#8A5A14', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><NavIcon name="alert" size={17} /></span>
              <span style={{ fontWeight: 600, minWidth: 0 }}>{t.text}</span>
              <Link href={t.href} className="btn btn-outline a-sm">Open</Link>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}
