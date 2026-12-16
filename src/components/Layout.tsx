import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { SITE, deliveryLine } from "../data/site";
import { useSizes } from "../lib/sizes";
import { useSheet } from "../lib/sheet";
import { menu } from "../lib/facets";
import type { Who } from "../lib/store";

const BASE = import.meta.env.BASE_URL;
export const NAV = [
  { to: "/shop/men", label: "Men" },
  { to: "/shop/women", label: "Women" },
  { to: "/shop/kids", label: "Kids" },
  { to: "/made-to-measure", label: "Made to measure" },
  { to: "/alterations", label: "Alterations" },
  { to: "/visit", label: "Visit" },
];
const openHours = SITE.hours.replace("Monday to Sunday", "every day");

export function Logo({ white = false, className = "" }: { white?: boolean; className?: string }) {
  return <img src={`${BASE}img/logo/iana-formal-horizontal-${white ? "white" : "ochre"}.svg`} alt="I&A Formal" className={className} width="415" height="64" />;
}

/** Two centred tiers on every width. The lockup stands alone on the first; the departments run between rules on the
    second, which stays at the top of the window. From 1024px Men, Women and Kids each open a panel of the kinds they
    hold (hover, click or keyboard). Below that the row scrolls sideways and a Menu button opens the full menu as a sheet. */
export function Header() {
  const { label } = useSizes();
  const sizes = label ? `My sizes: ${label}` : "Find my sizes";
  const sizesNav = label ? <>My sizes <span className="num pl-1.5">{label}</span></> : "Find my sizes";
  // On a phone the row scrolls sideways: bring the department you are in into view, without moving the page.
  const row = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  const [sheet, setSheet] = useState(false);
  useEffect(() => {
    const box = row.current, on = box?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!box || !on || box.scrollWidth <= box.clientWidth) return;
    const b = box.getBoundingClientRect(), r = on.getBoundingClientRect();
    if (r.left >= b.left + 16 && r.right <= b.right - 16) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.scrollTo({ left: box.scrollLeft + r.left - b.left - (b.width - r.width) / 2, behavior: still ? "auto" : "smooth" });
  }, [pathname, label]);
  return (
    <>
      <header className="on-green bg-green pt-[env(safe-area-inset-top)] text-on-green">
        <div className="wrap grid grid-cols-[1fr_auto_1fr] items-center gap-4 pb-4 pt-5 sm:pb-5 sm:pt-7">
          <p className="t-small hidden text-left lg:block">Walk in, {openHours}</p>
          <Link to="/" className="col-start-2 inline-flex min-h-11 items-center"><Logo white className="h-7 w-auto sm:h-8" /></Link>
          <Link to="/find-my-sizes" className="t-small hidden min-h-11 items-center justify-self-end underline-offset-4 hover:underline lg:inline-flex">{sizes}</Link>
        </div>
      </header>
      <nav aria-label="Main" className="on-green sticky top-0 z-40 bg-green text-chalk">
        <div className="wrap"><span className="rule2" /></div>
        <div className="flex lg:hidden">
          <button type="button" className="navlink navitem menu-btn" aria-expanded={sheet} aria-haspopup="dialog" onClick={() => setSheet(true)}>Menu</button>
          <div className="navrow min-w-0 flex-1" ref={row}>
            <ul className="navlist">
              {NAV.map((n) => <li key={n.to}><NavLink to={n.to} className="navlink navitem">{n.label}</NavLink></li>)}
              <li><NavLink to="/find-my-sizes" className="navlink navitem">{sizesNav}</NavLink></li>
            </ul>
          </div>
        </div>
        <DeskMenu />
        <span className="block h-[2px] bg-brass" aria-hidden="true" />
      </nav>
      {sheet && <MenuSheet close={() => setSheet(false)} />}
    </>
  );
}

/** From 1024px: the departments, Men, Women and Kids each opening a panel of their kinds. A pointer opens a panel after
    a short pause and closes it a moment after leaving (so a diagonal move to the panel does not lose it); a click or
    Enter opens it at once; Escape closes it and returns to its button. */
function DeskMenu() {
  const depts = menu();
  const [open, setOpen] = useState<Who | null>(null);
  const { pathname, key } = useLocation();
  const timer = useRef(0);
  const wrap = useRef<HTMLDivElement>(null);
  const later = (fn: () => void, ms: number) => { window.clearTimeout(timer.current); timer.current = window.setTimeout(fn, ms); };
  useEffect(() => setOpen(null), [key]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(null); wrap.current?.querySelector<HTMLElement>(`[data-dept="${open}"]`)?.focus(); } };
    const onDown = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(null); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", onDown); };
  }, [open]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const d = depts.find((x) => x.who === open);
  return (
    <div ref={wrap} className="hidden lg:block" onPointerLeave={(e) => { if (e.pointerType === "mouse") later(() => setOpen(null), 280); }}
      onPointerEnter={() => window.clearTimeout(timer.current)}>
      <ul className="navlist">
        {depts.map((x) => {
          const here = pathname === x.to;
          return (
            <li key={x.who}>
              <button type="button" data-dept={x.who} className="navlink navitem" aria-expanded={open === x.who} aria-controls="dept-panel"
                data-current={here || undefined}
                onPointerEnter={(e) => { if (e.pointerType === "mouse") later(() => setOpen(x.who), open ? 60 : 180); }}
                onClick={() => { window.clearTimeout(timer.current); setOpen(open === x.who ? null : x.who); }}>{x.label}</button>
            </li>
          );
        })}
        {NAV.slice(3).map((n) => <li key={n.to} onPointerEnter={(e) => { if (e.pointerType === "mouse") later(() => setOpen(null), 180); }}><NavLink to={n.to} className="navlink navitem">{n.label}</NavLink></li>)}
      </ul>
      {d && (
        <div id="dept-panel" className="dept-panel" role="region" aria-label={`${d.label}: kinds of piece`}>
          <div className="wrap flex flex-col items-center gap-4 pb-7 pt-5">
            <ul className="flex flex-wrap justify-center gap-x-7 gap-y-1">
              {d.kinds.map((k) => <li key={k.to}><Link to={k.to} className="panel-link">{k.label}<span className="num pl-1.5 text-rule-green">{k.n}</span></Link></li>)}
            </ul>
            <p className="flex flex-wrap justify-center gap-x-7">
              <Link to={d.to} className="panel-link">Everything for {d.label.toLowerCase()}<span className="num pl-1.5 text-rule-green">{d.n}</span></Link>
              {d.who === "women" && <><Link to="/shop/occasion" className="panel-link">Prom and occasion</Link><Link to="/shop/bridal" className="panel-link">Bridal and wedding</Link></>}
              {d.who === "men" && <Link to="/made-to-measure" className="panel-link">Made to measure</Link>}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

/** Below 1024px: the full menu as a sheet. The departments first, each opening to its kinds; then the other pages;
    then the shop's address. Links inside replace the sheet's own history entry, so Back after them leaves the page. */
function MenuSheet({ close }: { close: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  const { shut, leave } = useSheet(true, close, "menu", box);
  const depts = menu();
  const [open, setOpen] = useState<Who | null>(depts.find((d) => pathname === d.to)?.who ?? null);
  const go = { replace: true, onClick: leave } as const;
  const sub = "inline-flex min-h-11 items-center justify-center underline underline-offset-4 decoration-hair";
  return (
    <div className="sheet-layer lg:hidden" role="presentation">
      <div className="backdrop" onClick={shut} aria-hidden="true" />
      <div ref={box} role="dialog" aria-modal="true" aria-label="Menu" className="sheet sheet-in">
        <div className="on-green flex items-center justify-between gap-4 bg-green pl-[max(var(--gutter),env(safe-area-inset-left))] pr-[max(var(--gutter),env(safe-area-inset-right))] pt-[env(safe-area-inset-top)] text-chalk">
          <Logo white className="h-6 w-auto" />
          <button type="button" className="navlink navitem" onClick={shut} data-autofocus>Close</button>
        </div>
        <span className="block h-[2px] shrink-0 bg-brass" aria-hidden="true" />
        <div className="sheet-scroll flex-1 px-[max(var(--gutter),env(safe-area-inset-left))] pb-[calc(2rem+env(safe-area-inset-bottom))] pt-4">
          <ul className="mx-auto flex max-w-[28rem] flex-col">
            {depts.map((d) => (
              <li key={d.who} className="border-b border-hair">
                <button type="button" className="sheet-dept" aria-expanded={open === d.who} aria-controls={`m-${d.who}`} onClick={() => setOpen(open === d.who ? null : d.who)}>
                  <span className="display t-plate !p-0 ![letter-spacing:var(--track-small)]">{d.label}</span>
                  <span className="sheet-sign" aria-hidden="true">{open === d.who ? "\u2212" : "+"}</span>
                </button>
                <ul id={`m-${d.who}`} hidden={open !== d.who} className="pb-4">
                  {d.kinds.map((k) => <li key={k.to}><Link to={k.to} {...go} className={sub}>{k.label}<span className="num pl-1.5 text-mute">{k.n}</span></Link></li>)}
                  <li><Link to={d.to} {...go} className={sub}>Everything for {d.label.toLowerCase()}<span className="num pl-1.5 text-mute">{d.n}</span></Link></li>
                </ul>
              </li>
            ))}
            {NAV.slice(3).map((n) => <li key={n.to} className="border-b border-hair"><Link to={n.to} {...go} className="sheet-dept justify-center"><span className="display t-plate !p-0">{n.label}</span></Link></li>)}
          </ul>
          <ul className="mx-auto flex max-w-[28rem] flex-col items-center pt-6">
            <li><Link to="/shop/occasion" {...go} className={sub}>Prom and occasion</Link></li>
            <li><Link to="/shop/bridal" {...go} className={sub}>Bridal and wedding</Link></li>
            <li><Link to="/shop/all" {...go} className={sub}>The whole catalogue</Link></li>
            <li><Link to="/find-my-sizes" {...go} className={sub}>Find my sizes</Link></li>
            <li><Link to="/delivery-returns" {...go} className={sub}>Delivery and returns</Link></li>
          </ul>
          <address className="t-small mx-auto max-w-[28rem] pt-6 text-mute">
            {SITE.address.street}, {SITE.address.area}. Open {openHours}.<br />
            <a href={`tel:${SITE.phoneIntl}`} className="num inline-flex min-h-11 items-center text-ink underline underline-offset-4">{SITE.phone}</a>
          </address>
        </div>
      </div>
    </div>
  );
}

export const Crumbs = ({ trail = [], here }: { trail?: [string, string][]; here: string }) => (
  <nav aria-label="Breadcrumb" className="t-small flex flex-wrap items-center justify-center gap-x-2 text-mute">
    <Link to="/" className="inline-flex min-h-11 min-w-11 items-center justify-center underline underline-offset-4">Home</Link>
    {trail.map(([to, t]) => <span key={to} className="contents"><span aria-hidden="true">/</span><Link to={to} className="inline-flex min-h-11 min-w-11 items-center justify-center underline underline-offset-4">{t}</Link></span>)}
    <span aria-hidden="true">/</span><span>{here}</span>
  </nav>
);

/** A page title: centred, between double rules, with one line beneath the name. */
export function Title({ crumbs, title, line, hero = false, children }: { crumbs?: ReactNode; title: ReactNode; line?: ReactNode; hero?: boolean; children?: ReactNode }) {
  return (
    <section className="wrap flex flex-col items-center pb-6 pt-2 sm:pt-4">
      {crumbs ?? <span className="h-6 sm:h-8" aria-hidden="true" />}
      <div className="flex w-full max-w-[46rem] flex-col items-center gap-4 pt-2">
        <span className="rule2" aria-hidden="true" />
        <h1 className={hero ? "t-hero" : ""}>{title}</h1>
        {line && <p className="t-lede max-w-[34rem]">{line}</p>}
        <span className="rule2" aria-hidden="true" />
      </div>
      {children}
    </section>
  );
}

/** A section heading between its own pair of rules, narrower than a page title. */
export const Heading = ({ children, id }: { children: ReactNode; id?: string }) => (
  <div className="mx-auto flex w-full max-w-[28rem] flex-col items-center gap-3">
    <span className="rule2" aria-hidden="true" /><h2 id={id}>{children}</h2><span className="rule2" aria-hidden="true" />
  </div>
);

const fl = "inline-flex min-h-11 items-center px-2 underline underline-offset-4 decoration-rule-green hover:decoration-chalk";

/** Green, centred, three lines: where we are, where to go, the small print. */
export function Footer() {
  const excluded = SITE.returns.excluded.join(", ").replace(/, ([^,]*)$/, " and $1");
  return (
    <footer className="on-green mt-20 bg-green text-on-green">
      <span className="block h-[2px] bg-brass" aria-hidden="true" />
      <div className="wrap flex flex-col items-center gap-6 pb-[calc(3rem+env(safe-area-inset-bottom))] pt-12">
        <Logo white className="h-7 w-auto" />
        <address className="text-chalk">
          {SITE.address.street}, {SITE.address.area}, {SITE.address.city} {SITE.address.postcode}<br />
          Open {SITE.hours}. No appointment is needed.<br />
          <a href={`tel:${SITE.phoneIntl}`} className="num inline-flex min-h-11 items-center text-lg underline underline-offset-4">{SITE.phone}</a>
        </address>
        <div className="w-full max-w-[46rem]"><span className="rule2" aria-hidden="true" /></div>
        <ul className="flex max-w-[46rem] flex-wrap justify-center gap-x-4">
          <li><Link to="/shop/suits" className={fl}>Suits</Link></li>
          <li><Link to="/shop/occasion" className={fl}>Prom and occasion</Link></li>
          <li><Link to="/shop/bridal" className={fl}>Bridal and wedding</Link></li>
          <li><Link to="/shop/all" className={fl}>The whole catalogue</Link></li>
          <li><Link to="/find-my-sizes" className={fl}>Find my sizes</Link></li>
          <li><Link to="/delivery-returns" className={fl}>Delivery and returns</Link></li>
          <li><a href={SITE.social.instagram} className={fl}>Instagram</a></li>
          <li><a href={SITE.social.facebook} className={fl}>Facebook</a></li>
          {SITE.family.map((f) => <li key={f.name}><a href={f.url} className={fl}>{f.name}</a></li>)}
        </ul>
        <p className="t-small max-w-[44rem]">
          {deliveryLine}. Returns within {SITE.returns.days} days, except {excluded}.<br />
          © {SITE.legalName}, trading as {SITE.tradingAs}. Company no. {SITE.companyNumber}, VAT {SITE.vat}.{SITE.preview ? " This is a preview: the pieces shown are samples and ordering opens at launch." : ""}
        </p>
      </div>
    </footer>
  );
}
