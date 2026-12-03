import Link from 'next/link';
import NavIcon from '@/components/admin/NavIcon';
import { requireArea } from '@/lib/team';
import { coverKey, listGalleries } from '@/lib/galleries';
import { viewUrl } from '@/lib/storage';
import { formatDate } from '@/lib/content';
import { gb, uploadStatus } from '@/lib/uploadLimit';

const stageLabel = { draft: 'Draft · not shared', selection: 'Client choosing', finished: 'Delivered' } as const;
const stageTone = { draft: '#6B6460', selection: '#8A5A14', finished: '#2F6B45' } as const;
const FILTERS = [['all', 'All'], ['selection', 'Client choosing'], ['finished', 'Delivered'], ['draft', 'Drafts']] as const;

export default async function GalleriesAdmin({ searchParams }: { searchParams: Promise<{ show?: string; q?: string }> }) {
  await requireArea('galleries');
  const { show = 'all', q = '' } = await searchParams;
  const [all, up] = await Promise.all([listGalleries(), uploadStatus()]);
  const term = q.trim().toLowerCase();
  const rows = all.filter((g) => (show === 'all' || g.stage === show) && (!term || `${g.client_name} ${g.title} ${g.location || ''}`.toLowerCase().includes(term)));
  const covers = await Promise.all(rows.map(async (g) => { const k = await coverKey(g, 'thumb').catch(() => null); return k ? viewUrl(k) : null; }));
  const href = (s: string) => `/admin/galleries?show=${s}${q ? `&q=${encodeURIComponent(q)}` : ''}`;

  return (
    <>
      <div className="a-head">
        <div><p className="a-kicker">Clients</p><h1>Client galleries</h1></div>
        <Link href="/admin/galleries/new" className="btn btn-accent a-sm"><NavIcon name="plus" size={16} />New gallery</Link>
      </div>
      {all.length === 0 ? (
        <div className="a-card" style={{ textAlign: 'center', padding: 48 }}>
          <p className="serif" style={{ fontSize: 28, margin: '0 0 8px' }}>No galleries yet</p>
          <p style={{ margin: '0 0 18px', color: 'var(--muted)' }}>Create one for your next client, upload the unedited photos, then send them the link.</p>
          <Link href="/admin/galleries/new" className="btn btn-dark">Create the first gallery</Link>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="a-card" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16, padding: 16 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><span className="a-sub">Uploaded today</span><strong>{gb(up.used)} of {gb(up.limit)}</strong></span>
              <span className="a-progress"><span style={{ width: `${Math.min(100, (up.used / up.limit) * 100)}%`, background: up.used >= up.limit * 0.9 ? '#A12C22' : undefined }} /></span>
              <span className="a-hint">Uploads stop for the day at {gb(up.limit)} and start again at midnight.</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><span className="a-sub">Stored in all galleries</span><strong>{gb(up.stored)}</strong></span>
              <span className="a-hint">Photo storage is billed on this total. Deleting old, expired galleries brings it down.</span>
            </div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
            <nav aria-label="Show galleries" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {FILTERS.map(([k, l]) => (
                <Link key={k} href={href(k)} className="chip-f" aria-current={show === k ? 'true' : undefined}>
                  {l} <span style={{ opacity: 0.7 }}>{k === 'all' ? all.length : all.filter((g) => g.stage === k).length}</span>
                </Link>
              ))}
            </nav>
            <form method="get" role="search" style={{ display: 'flex', gap: 8 }}>
              {show !== 'all' && <input type="hidden" name="show" value={show} />}
              <label htmlFor="gq" className="sr-only" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Search galleries</label>
              <input id="gq" name="q" defaultValue={q} type="search" className="input" placeholder="Search by client or session" style={{ width: 240, minHeight: 40 }} />
            </form>
          </div>
          {rows.length === 0 && <p className="a-sub" style={{ margin: 0 }}>No galleries match. <Link href="/admin/galleries" className="a-link">Show all</Link></p>}
          <div className="ag-grid">
            {show === 'all' && !term && (
              <Link href="/admin/galleries/new" className="ag-add">
                <span style={{ width: 44, height: 44, borderRadius: 999, background: '#F3F1EE', color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><NavIcon name="plus" size={20} /></span>
                <span style={{ fontWeight: 600, color: 'var(--ink)' }}>New client gallery</span>
                <span style={{ fontSize: 13 }}>Name it, add the client’s email, then upload the photos.</span>
              </Link>
            )}
            {rows.map((g, i) => {
              const total = Number(g.unedited) + Number(g.edited);
              const fresh = g.stage === 'selection' && Number(g.picks) > 0 && Number(g.edited) === 0;
              return (
                <Link key={g.id} href={`/admin/galleries/${g.id}`} className="ag-card">
                  <span className="ag-cover">
                    {covers[i] ? <img src={covers[i]!} alt="" loading="lazy" /> : (
                      <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#A39889' }}><NavIcon name="galleries" size={34} /></span>
                    )}
                    <span className="ag-pill" style={{ color: stageTone[g.stage] }}>{stageLabel[g.stage]}</span>
                    {fresh && <span className="ag-new">New picks</span>}
                    <span className="ag-count">{total} photo{total === 1 ? '' : 's'}</span>
                  </span>
                  <span style={{ padding: '14px 16px 16px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span style={{ fontWeight: 600, fontSize: 15 }}>{g.client_name} · {g.title}</span>
                    <span style={{ fontSize: 13, color: 'var(--muted)' }}>{g.session_date ? formatDate(g.session_date) : 'No date'}{g.location ? ` · ${g.location}` : ''}</span>
                    <span style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px', marginTop: 8, paddingTop: 10, borderTop: '1px solid #ECEAE6', fontSize: 12.5, color: '#3E3834' }}>
                      <span>{g.unedited} unedited</span><span>{g.edited} edited</span><span>{g.picks} pick{Number(g.picks) === 1 ? "" : "s"}</span><span>{g.downloads} download{Number(g.downloads) === 1 ? "" : "s"}</span>
                    </span>
                    <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>{g.expires_on ? `Expires ${formatDate(g.expires_on)}` : 'No expiry date'}</span>
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
