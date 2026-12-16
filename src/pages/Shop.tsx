import { useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Seo, breadcrumbs, fit as fitDesc } from "../components/Seo";
import { Plate } from "../components/Plate";
import { Crumbs, Title } from "../components/Layout";
import { NotFound } from "./NotFound";
import { store, type Collection } from "../lib/store";
import { EMPTY, appliedCount, apply, filtersFor, readChosen, sizeAware, writeChosen, type Chosen } from "../lib/facets";
import { Applied, FilterBar, FilterSheet } from "../components/Filters";
import { useSizes } from "../lib/sizes";
import { JACKET_CHESTS, SITE, TROUSER_WAISTS, type Sizes } from "../data/site";

const ALL = { handle: "all", title: "The whole catalogue", blurb: "Every suit, dress, shirt and accessory for men, women and kids." };
const LEN = { S: "short", R: "regular", L: "long" } as const;
const a = SITE.address;
const tel = <a href={`tel:${SITE.phoneIntl}`} className="inl num whitespace-nowrap">{SITE.phone}</a>;

/** Men: the shopper's own size comes first. Narrowing by it, and by fit, is in the filters below. */
function MenHead({ sizes }: { sizes: Sizes | null }) {
  return (
    <div className="col gap-2 pt-6">
      {sizes ? (
        <>
          <p>Your saved size is a <span className="num font-semibold">{sizes.chest}{sizes.length}</span> jacket and <span className="num font-semibold">{sizes.waist}/{sizes.leg}</span> trousers. It is marked on every suit.</p>
          <Link to="/find-my-sizes" className="link">Change my sizes</Link>
        </>
      ) : (
        <>
          <p>Jackets run from a <span className="num">{JACKET_CHESTS[0]}</span> to a <span className="num">{JACKET_CHESTS[JACKET_CHESTS.length - 1]}</span> inch chest in short, regular and long. Trousers run from a <span className="num">{TROUSER_WAISTS[0]}</span> to a <span className="num">{TROUSER_WAISTS[TROUSER_WAISTS.length - 1]}</span> inch waist. Tell us your height, chest and waist and we will mark your size on every suit.</p>
          <Link to="/find-my-sizes" className="link">Find my sizes</Link>
        </>
      )}
    </div>
  );
}

/** Prom and bridal are chosen in the shop: the visit leads. */
function ComeIn({ what, excluded }: { what: string; excluded: string }) {
  return (
    <div className="col gap-3 pt-8">
      <h2 className="t-plate">Come in and try {what} on</h2>
      <p>You do not need an appointment. We are at {a.street}, {a.area}, {a.city} {a.postcode}, open {SITE.hours}. Telephone {tel} if you would like to ask about a dress first.</p>
      <p>{excluded} cannot be returned, so please try yours on in the shop before you buy.</p>
    </div>
  );
}

export function Shop() {
  const { handle = "all" } = useParams();
  const c: Collection | undefined = handle === "all" ? ALL : store.collection(handle);
  const { sizes } = useSizes();
  const [q] = useSearchParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [sheet, setSheet] = useState(false);
  const [draft, setDraft] = useState<Chosen>(EMPTY);
  if (!c) return <NotFound />;

  const base = store.products({ collection: handle });
  const men = handle === "men";
  const filters = filtersFor(base);
  const fromUrl = readChosen(q, filters);
  const chosen = sheet ? draft : fromUrl;
  const aware = sizeAware(base);
  const commit = (x: Chosen) => navigate(`${pathname}${writeChosen(x)}`, { replace: true, preventScrollReset: true });
  const choose = (x: Chosen) => (sheet ? setDraft(x) : commit(x));
  const list = apply(base, chosen, sizes);
  const onlyMine = chosen.mine && sizes !== null;
  const n = (k: number) => `${k} ${k === 1 ? "piece" : "pieces"}`;
  const ctl = { base, filters, chosen, choose, sizes, aware };

  return (
    <>
      <Seo title={handle === "all" ? "Everything" : c.title} path={`/shop/${handle}`} description={fitDesc(c.blurb, `From I&A Formal at ${SITE.address.street}, Tooting, since ${SITE.since}.`, `Free delivery on orders of ${SITE.delivery.freeOver} and over.`, "Walk in, no appointment needed.")}
        jsonLd={[breadcrumbs([{ name: "Home", path: "/" }, { name: c.title, path: `/shop/${handle}` }]), { "@context": "https://schema.org", "@type": "CollectionPage", name: c.title, description: c.blurb }]} />

      <Title crumbs={<Crumbs here={c.title} />} title={c.title.replace("&", "and")} line={men ? `${c.blurb.split(". ")[0]}.` : c.blurb}>
        {men && <MenHead sizes={sizes} />}
        {handle === "women" && (
          <div className="col gap-2 pt-8">
            <p>Prom and bridal dresses are best chosen in the shop, where we can hem and fit them for you. Come in and try them on; you do not need an appointment.</p>
            <p className="flex flex-wrap justify-center gap-x-8"><Link to="/shop/occasion" className="link">Prom and occasion</Link><Link to="/shop/bridal" className="link">Bridal and wedding</Link></p>
          </div>
        )}
        {handle === "occasion" && <ComeIn what="a prom dress" excluded="Prom dresses and suits" />}
        {handle === "bridal" && <ComeIn what="the gown" excluded="Bridal dresses and suits" />}
        {handle === "suits" && sizes === null && <p className="col pt-8"><span>Men's suits are sold as a jacket and trousers, each in its own size. <Link to="/find-my-sizes" className="inl">Find my sizes</Link> from your height, chest and waist.</span></p>}
        {SITE.preview && <p className="t-small pt-4 text-mute">The pieces shown are samples; prices and ordering follow at launch.</p>}
      </Title>

      <section className="wrap" aria-label="Filters">
        <div className="mx-auto max-w-[60rem]">
          <div className="ftools">
            <p className="t-small text-mute" aria-live="polite">{list.length === base.length ? n(base.length).replace(/^./, (x) => x.toUpperCase()) : `Showing ${list.length} of ${n(base.length)}`}</p>
            {(filters.length > 0 || aware) && (
              <button type="button" className="fbtn md:!hidden" aria-haspopup="dialog" aria-expanded={sheet} onClick={() => { setDraft(fromUrl); setSheet(true); }}>
                Filter{appliedCount(fromUrl) > 0 && <span className="num pl-1.5">({appliedCount(fromUrl)})</span>}
              </button>
            )}
          </div>
          <FilterBar {...ctl} />
          <Applied {...ctl} />
        </div>
      </section>

      <section className="wrap">
        <div className="mx-auto max-w-[60rem]">
          {list.length ? (
            <ul>
              {list.map((p, i) => <li key={p.handle} className={i ? "border-t border-hair" : ""}><Plate p={p} flip={i % 2 === 1} first={i === 0} /></li>)}
            </ul>
          ) : (
            <div className="col gap-4 border-y border-hair py-12">
              <h2 className="t-plate">Nothing in {c.title.replace("&", "and")} matches that choice</h2>
              <p>{onlyMine && sizes ? <>No piece here is cut in a {LEN[sizes.length]} jacket with a {sizes.leg} inch leg with those filters. Made to measure starts at <span className="num">{SITE.madeToMeasure.from}</span>.</> : "Take a filter off, or clear them all to see every piece again."}</p>
              <button type="button" onClick={() => choose(EMPTY)} className="btn">Clear all filters</button>
            </div>
          )}
        </div>
      </section>

      {sheet && <FilterSheet {...ctl} close={() => { setSheet(false); commit(draft); }} />}
    </>
  );
}
