'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { addSectionAction, deleteSectionAction, movePhotosAction, moveSectionAction, renameSectionAction } from '@/app/admin/actions';
import { PhotoTile } from './GalleryTools';
import NavIcon from './NavIcon';

type Sec = { id: number; name: string; count: number };
type Ph = { id: number; filename: string; thumb: string; width: number; height: number; section_id: number | null };

// The row of sections (Church wedding, Reception, After party…) above the photos, with add / rename / reorder / delete.
export function SectionBar({ galleryId, tab, current, sections, total, unsorted }: {
  galleryId: number; tab: string; current: string; sections: Sec[]; total: number; unsorted: number;
}) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const href = (s: string) => `/admin/galleries/${galleryId}?tab=${tab}${s === 'all' ? '' : `&s=${s}`}`;
  const cur = sections.find((s) => String(s.id) === current);

  const add = () => start(async () => {
    const r = await addSectionAction(galleryId, name);
    if (r.error) { setError(r.error); return; }
    setName(''); setAdding(false); setError('');
    router.push(href(String(r.id)));
  });

  return (
    <div className="a-card" style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <strong style={{ display: 'flex', alignItems: 'center', gap: 8 }}><NavIcon name="galleries" size={17} />Sections</strong>
        <span className="a-hint">Split the gallery into parts like Church wedding, Reception, After party. Clients see them as tabs.</span>
      </div>
      <nav aria-label="Gallery sections" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', opacity: busy ? 0.6 : 1 }}>
        <Link href={href('all')} className="chip-f" aria-current={current === 'all' ? 'true' : undefined}>All photos <span style={{ opacity: 0.7 }}>{total}</span></Link>
        {sections.map((s) => (
          <Link key={s.id} href={href(String(s.id))} className="chip-f" aria-current={current === String(s.id) ? 'true' : undefined}>{s.name} <span style={{ opacity: 0.7 }}>{s.count}</span></Link>
        ))}
        {sections.length > 0 && unsorted > 0 && (
          <Link href={href('none')} className="chip-f" aria-current={current === 'none' ? 'true' : undefined}>No section <span style={{ opacity: 0.7 }}>{unsorted}</span></Link>
        )}
        {adding ? (
          <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
            <label htmlFor="secname" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Section name</label>
            <input id="secname" className="input" autoFocus value={name} maxLength={80} placeholder="e.g. Reception" style={{ minHeight: 36, width: 180 }}
              onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } if (e.key === 'Escape') setAdding(false); }} />
            <button type="button" className="btn btn-dark a-sm" style={{ minHeight: 36 }} disabled={busy} onClick={add}>Add</button>
            <button type="button" className="a-link" onClick={() => { setAdding(false); setError(''); }}>Cancel</button>
          </span>
        ) : (
          <button type="button" className="chip-f" style={{ borderStyle: 'dashed', background: 'none', cursor: 'pointer' }} onClick={() => setAdding(true)}><NavIcon name="plus" size={14} />Add section</button>
        )}
      </nav>
      {error && <p className="a-danger" role="alert" style={{ margin: 0, fontSize: 13 }}>{error}</p>}
      {cur && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center', paddingTop: 10, borderTop: '1px solid #ECEAE6', fontSize: 13 }}>
          <span className="a-sub">“{cur.name}”:</span>
          <button type="button" className="a-link" disabled={busy} onClick={() => { const n = prompt('Rename this section', cur.name); if (n && n.trim()) start(() => renameSectionAction(galleryId, cur.id, n)); }}>Rename</button>
          <button type="button" className="a-link" disabled={busy || sections[0].id === cur.id} onClick={() => start(() => moveSectionAction(galleryId, cur.id, -1))}>← Move earlier</button>
          <button type="button" className="a-link" disabled={busy || sections[sections.length - 1].id === cur.id} onClick={() => start(() => moveSectionAction(galleryId, cur.id, 1))}>Move later →</button>
          <button type="button" className="a-link a-danger" disabled={busy} onClick={() => { if (confirm(`Delete the section “${cur.name}”? Its photos stay in the gallery under No section.`)) start(async () => { await deleteSectionAction(galleryId, cur.id); router.push(href('all')); }); }}>Delete section</button>
        </div>
      )}
    </div>
  );
}

// The photo grid, with tick boxes to move several photos into a section at once.
export function PhotoGrid({ galleryId, photos, sections, coverId, counts }: {
  galleryId: number; photos: Ph[]; sections: { id: number; name: string }[]; coverId: number | null; counts: Record<number, number>;
}) {
  const [picked, setPicked] = useState<number[]>([]);
  const [busy, start] = useTransition();
  const [to, setTo] = useState('');
  const name = new Map(sections.map((s) => [s.id, s.name]));
  const toggle = (id: number) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const move = () => start(async () => {
    await movePhotosAction(galleryId, picked, to === 'none' ? null : Number(to));
    setPicked([]); setTo('');
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {sections.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between', fontSize: 13, position: 'sticky', top: 0, zIndex: 5, background: '#fff', padding: '8px 0' }}>
          <span className="a-sub">{picked.length ? `${picked.length} photo${picked.length > 1 ? 's' : ''} ticked` : 'Tick photos to move them into a section.'}</span>
          <span style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="a-link" onClick={() => setPicked(picked.length === photos.length ? [] : photos.map((p) => p.id))}>{picked.length === photos.length ? 'Untick all' : 'Tick all'}</button>
            <label htmlFor="moveto" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Move to section</label>
            <select id="moveto" className="input" value={to} onChange={(e) => setTo(e.target.value)} style={{ minHeight: 36, width: 'auto' }} disabled={!picked.length}>
              <option value="">Move to…</option>
              {sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              <option value="none">No section</option>
            </select>
            <button type="button" className="btn btn-dark a-sm" style={{ minHeight: 36 }} disabled={!picked.length || !to || busy} onClick={move}>{busy ? 'Moving…' : 'Move'}</button>
          </span>
        </div>
      )}
      <div className="a-photos" style={{ opacity: busy ? 0.6 : 1 }}>
        {photos.map((p) => (
          <PhotoTile key={p.id} galleryId={galleryId} photo={p} isCover={coverId === p.id} picks={counts[p.id] || 0} section={p.section_id ? name.get(p.section_id) : undefined}
            tick={sections.length > 0 ? (
              <label style={{ position: 'absolute', bottom: 8, left: 8, width: 32, height: 32, borderRadius: 8, background: 'rgba(255,255,255,0.94)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                <input type="checkbox" checked={picked.includes(p.id)} onChange={() => toggle(p.id)} aria-label={`Tick ${p.filename}`} style={{ width: 17, height: 17, accentColor: '#9E3F35', margin: 0 }} />
              </label>
            ) : undefined} />
        ))}
      </div>
    </div>
  );
}
