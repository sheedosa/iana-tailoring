import { Fragment, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useSheet } from "../lib/sheet";
import { EMPTY, apply, appliedCount, countFor, type Chosen, type Filter, type FilterKey } from "../lib/facets";
import type { Product } from "../lib/store";
import type { Sizes } from "../data/site";

type Ctl = { base: Product[]; filters: Filter[]; chosen: Chosen; choose: (c: Chosen) => void; sizes: Sizes | null; aware: boolean };

const toggle = (c: Chosen, k: FilterKey, id: string): Chosen => ({ ...c, [k]: c[k].includes(id) ? c[k].filter((x) => x !== id) : [...c[k], id] });
const MINE = "Cut in my saved size";

const Wrap = ({ g, children }: { g: string; children: React.ReactNode }) => (g ? <div className="fgroup">{children}</div> : <Fragment>{children}</Fragment>);

/** The values of one filter: text toggles, or for sizes one row of keys per size (chest, leg, UK size and so on).
    Each shows how many pieces it would give with the other filters as they are; one that would give none is greyed. */
function Options({ f, base, chosen, choose, sizes }: Ctl & { f: Filter }) {
  const groups = [...new Set(f.options.map((o) => o.group ?? ""))];
  return (
    <div role="group" aria-label={f.label} className={groups[0] ? "fgroups" : "flex flex-col items-center gap-3"}>
      {groups.map((g) => {
        const opts = f.options.filter((o) => (o.group ?? "") === g);
        return (
          <Wrap key={g} g={g}>
            {g && <span className="text-mute" aria-hidden="true">{g}</span>}
            <div className={g ? "keys" : "flex flex-wrap justify-center gap-x-5"}>
              {opts.map((o) => {
                const on = chosen[f.key].includes(o.id);
                const k = countFor(base, chosen, sizes, f.key, o.id);
                const name = g ? `${g} ${o.label}` : o.label;
                return (
                  <button key={o.id} type="button" className={g ? "mx-cell" : "opt fopt"} aria-pressed={on} disabled={!on && k === 0}
                    aria-label={`${name}, ${k} ${k === 1 ? "piece" : "pieces"}`} onClick={() => choose(toggle(chosen, f.key, o.id))}>
                    {o.label}{!g && <span className="num pl-1.5 text-mute">{k}</span>}
                  </button>
                );
              })}
            </div>
          </Wrap>
        );
      })}
    </div>
  );
}

/** "Cut in my saved size": a toggle once sizes are saved, otherwise the way to save them. */
function Mine({ chosen, choose, sizes }: Ctl) {
  return sizes
    ? <button type="button" className="fbtn" aria-pressed={chosen.mine} onClick={() => choose({ ...chosen, mine: !chosen.mine })}>{MINE}</button>
    : <Link to="/find-my-sizes" className="fbtn">Find my sizes</Link>;
}

/** From 768px: one row of filters above the plates. Each opens its values in a band beneath the row (one at a time);
    Escape or a click elsewhere closes it. Choices apply at once and are kept in the address. */
export function FilterBar(ctl: Ctl) {
  const { filters, chosen, aware } = ctl;
  const [open, setOpen] = useState<FilterKey | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(null); box.current?.querySelector<HTMLElement>(`[data-f="${open}"]`)?.focus(); } };
    const onDown = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(null); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", onDown); };
  }, [open]);
  if (!filters.length && !aware) return null;
  const f = filters.find((x) => x.key === open);
  return (
    <div ref={box} className="hidden md:block">
      <div className="fbar" role="group" aria-label="Filter by">
        {filters.map((x) => (
          <button key={x.key} type="button" data-f={x.key} className="fbtn" aria-expanded={open === x.key} aria-controls="fpanel" onClick={() => setOpen(open === x.key ? null : x.key)}>
            {x.label}{chosen[x.key].length > 0 && <span className="num pl-1.5">({chosen[x.key].length})</span>}
          </button>
        ))}
        {aware && <Mine {...ctl} />}
      </div>
      {f && <div id="fpanel" className="fpanel swap"><Options {...ctl} f={f} /></div>}
    </div>
  );
}

/** The filters chosen, each one a word that takes it off, and "Clear all". */
export function Applied({ filters, chosen, choose, sizes }: Ctl) {
  const tags = filters.flatMap((f) => chosen[f.key].map((id) => {
    const o = f.options.find((x) => x.id === id);
    return { k: f.key, id, label: o ? (o.group ? `${o.group} ${o.label}` : o.label) : id };
  }));
  const mine = chosen.mine && sizes !== null;
  if (!tags.length && !mine) return null;
  return (
    <div className="applied" role="group" aria-label="Filters chosen">
      <span className="text-mute">Chosen:</span>
      {tags.map((t) => (
        <button key={`${t.k}-${t.id}`} type="button" className="ftag" onClick={() => choose(toggle(chosen, t.k, t.id))}>
          {t.label}<span aria-hidden="true" className="pl-1">&times;</span><span className="sr-only">, take this filter off</span>
        </button>
      ))}
      {mine && <button type="button" className="ftag" onClick={() => choose({ ...chosen, mine: false })}>{MINE}<span aria-hidden="true" className="pl-1">&times;</span><span className="sr-only">, take this filter off</span></button>}
      <button type="button" className="ftag ftag-clear" onClick={() => choose({ ...EMPTY })}>Clear all</button>
    </div>
  );
}

/** Below 768px: every filter in one sheet. The count on the button follows each choice; "Show N pieces" closes it,
    and so do Close, Escape, a tap outside and Back. What was chosen is kept in the address on closing. */
export function FilterSheet(ctl: Ctl & { close: () => void }) {
  const { base, filters, chosen, choose, sizes, aware, close } = ctl;
  const box = useRef<HTMLDivElement>(null);
  const { shut } = useSheet(true, close, "filter", box);
  const k = apply(base, chosen, sizes).length;
  return (
    <div className="sheet-layer md:hidden" role="presentation">
      <div className="backdrop" onClick={shut} aria-hidden="true" />
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="fsheet-h" className="sheet sheet-in">
        <div className="on-green flex items-center justify-between gap-4 bg-green pl-[max(var(--gutter),env(safe-area-inset-left))] pr-[max(var(--gutter),env(safe-area-inset-right))] pt-[env(safe-area-inset-top)] text-chalk">
          <h2 id="fsheet-h" className="navlink !m-0 ![font-size:var(--t-nav)]">Filter{appliedCount(chosen) > 0 && <span className="num pl-1.5">({appliedCount(chosen)})</span>}</h2>
          <button type="button" className="navlink navitem" onClick={shut} data-autofocus>Close</button>
        </div>
        <span className="block h-[2px] shrink-0 bg-brass" aria-hidden="true" />
        <div className="sheet-scroll flex-1 px-[max(var(--gutter),env(safe-area-inset-left))] pb-6 pt-2">
          <div className="mx-auto flex max-w-[28rem] flex-col">
            {filters.map((f) => (
              <section key={f.key} className="flex flex-col items-center gap-2 border-b border-hair py-5" aria-labelledby={`fs-${f.key}`}>
                <h3 id={`fs-${f.key}`}>{f.label}</h3>
                <Options {...ctl} f={f} />
              </section>
            ))}
            {aware && (
              <section className="flex flex-col items-center gap-2 py-5" aria-label="Your saved size">
                {sizes ? <button type="button" className="opt fopt" aria-pressed={chosen.mine} onClick={() => choose({ ...chosen, mine: !chosen.mine })}>{MINE}</button>
                  : <p>Save your sizes and we can show only the suits cut in them. <Link to="/find-my-sizes" replace className="inl">Find my sizes</Link></p>}
              </section>
            )}
          </div>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-hair bg-chalk px-[max(var(--gutter),env(safe-area-inset-left))] pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3">
          <button type="button" className="link px-1" onClick={() => choose({ ...EMPTY })} disabled={appliedCount(chosen) === 0}>Clear all</button>
          <button type="button" className="btn flex-1" onClick={shut}>{`Show ${k} ${k === 1 ? "piece" : "pieces"}`}</button>
        </div>
      </div>
    </div>
  );
}
