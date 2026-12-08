import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles, UserPlus } from 'lucide-react';
import { useHomeCopy } from '../../i18n/hooks/useHomeCopy';
import { PhotoViewer } from './PhotoViewer';
import { usePhotoViewer } from './usePhotoViewer';

const SKELETON_IDS = ['member-1', 'member-2', 'member-3', 'member-4', 'member-5', 'member-6'];

// Full rows before "Show all": 3 per row on desktop (5 rows), 2 per row below 900px, 3 rows on phones.
const visibleCountFor = (width) => (width <= 640 ? 6 : width <= 900 ? 12 : 15);
const useVisibleCount = () => {
  const [count, setCount] = useState(() => (typeof window === 'undefined' ? 15 : visibleCountFor(window.innerWidth)));
  useEffect(() => {
    const on = () => setCount(visibleCountFor(window.innerWidth));
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return count;
};

// Crew and talent in the order set by hand in the dashboard (the store already sorts by it);
// people who worked with us before close the list, faded, in the same order.
const orderTeam = (members) => [
  ...members.filter((m) => m.kind === 'crew' || m.kind === 'talent'),
  ...members.filter((m) => m.kind === 'former'),
];

const getMemberInitials = (name) =>
  String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();

const hasPhoto = (member) => typeof member.avatar === 'string' && member.avatar.trim() !== '';
const memberKey = (member) => String(member.id || member.name);

const BADGE_STYLE = {
  crew: 'text-[#ff8a95] bg-[#E5192D]/10 border-[#E5192D]/35',
  talent: 'text-neutral-300 bg-neutral-800/80 border-neutral-700',
  former: 'text-neutral-500 bg-transparent border-dashed border-neutral-700',
};

const KindBadge = ({ kind }) => {
  const copy = useHomeCopy();
  const label = kind === 'talent' ? copy.team.badgeTalent : kind === 'former' ? copy.team.badgeFormer : copy.team.badgeCrew;
  return (
    <span
      className={`inline-block shrink-0 rounded-full border px-[7px] py-[3px] text-[9px] font-extrabold uppercase leading-none tracking-[0.12em] ${
        BADGE_STYLE[kind] || BADGE_STYLE.crew
      }`}
    >
      {label}
    </span>
  );
};

const SocialLinks = ({ member, name }) => {
  const copy = useHomeCopy();
  if (!member.socials?.linkedin && !member.socials?.instagram) return null;
  const link =
    'w-7 h-7 rounded-full text-neutral-500 hover:text-white hover:bg-[#E5192D] flex items-center justify-center transition-colors';
  return (
    <div className="flex items-center gap-1 shrink-0">
      {member.socials?.linkedin && (
        <a href={member.socials.linkedin} target="_blank" rel="noreferrer" aria-label={`${copy.team.linkedinAria} — ${name}`} className={link}>
          {/* Brand icons inlined because lucide-react v1 no longer exports Linkedin/Instagram */}
          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
            <rect width="4" height="12" x="2" y="9" />
            <circle cx="4" cy="4" r="2" />
          </svg>
        </a>
      )}
      {member.socials?.instagram && (
        <a href={member.socials.instagram} target="_blank" rel="noreferrer" aria-label={`${copy.team.instagramAria} — ${name}`} className={link}>
          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
            <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
            <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
          </svg>
        </a>
      )}
    </div>
  );
};

const MemberRow = ({ member, animate, hidden, onOpenPhoto }) => {
  const [failed, setFailed] = useState(false);
  const name = typeof member.name === 'string' ? member.name : '';
  const showPhoto = !failed && hasPhoto(member);
  const former = member.kind === 'former';
  const avatarClass =
    'w-24 h-24 max-sm:w-24 max-sm:h-24 shrink-0 rounded-full overflow-hidden border border-neutral-800 bg-gradient-to-br from-neutral-800 to-neutral-950 flex items-center justify-center';

  return (
    <div
      className={`group flex items-center gap-4 px-4 py-3.5 rounded-2xl border border-transparent hover:bg-neutral-900 hover:border-neutral-800 transition-[background-color,border-color] min-w-0
        max-sm:flex-col max-sm:text-center max-sm:gap-2.5 max-sm:px-2 max-sm:py-4 max-sm:rounded-2xl max-sm:bg-neutral-900 max-sm:border-neutral-800 ${
          former ? 'team-former' : ''
        } ${animate ? 'animate-[team-in_.35s_ease_both]' : ''}`}
    >
      {showPhoto ? (
        <button
          type="button"
          data-team-av={memberKey(member)}
          onClick={(e) => onOpenPhoto(member, e.currentTarget)}
          aria-label={name}
          className={`${avatarClass} cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5192D] ${hidden ? 'invisible' : ''}`}
        >
          <img
            src={member.avatar}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setFailed(true)}
            className="w-full h-full object-cover object-[50%_25%] grayscale group-hover:grayscale-0 transition-[filter] duration-300"
          />
        </button>
      ) : (
        <div className={avatarClass}>
          <span className="text-2xl font-extrabold text-neutral-400">{getMemberInitials(name)}</span>
        </div>
      )}
      <div className="min-w-0 flex-1 max-sm:w-full">
        <div className="flex items-center flex-wrap gap-x-2 gap-y-1 min-w-0 max-sm:flex-col max-sm:gap-1.5">
          <h3 className="text-[17px] max-sm:text-[15px] font-bold text-white capitalize [overflow-wrap:anywhere] max-w-full">{name}</h3>
          <KindBadge kind={member.kind} />
        </div>
        <p className="text-[13px] font-semibold text-neutral-400 mt-1 capitalize">{member.mainRole || member.role}</p>
      </div>
      <SocialLinks member={member} name={name} />
    </div>
  );
};

export const TeamSection = ({ onJoinTeam, members = [], loading = false }) => {
  const copy = useHomeCopy();
  // Each person's "On website" choice in the dashboard: crew and talent are listed, former
  // members close the list faded, hidden people are left out.
  const people = useMemo(() => orderTeam(members), [members]);
  const showSkeletons = loading && people.length === 0;
  const visibleCount = useVisibleCount();
  const [expanded, setExpanded] = useState(false);
  const [canScrollMore, setCanScrollMore] = useState(false);
  const listRef = useRef(null);
  const boxRef = useRef(null);
  const hasMore = people.length > visibleCount;
  const shown = expanded ? people : people.slice(0, visibleCount);

  // Expanded, the list keeps a fixed height and scrolls inside; a fade hints at more below.
  const updateFade = useCallback(() => {
    const el = listRef.current;
    setCanScrollMore(Boolean(el && expanded && el.scrollHeight - el.scrollTop - el.clientHeight > 4));
  }, [expanded]);
  // Measure after the list has laid out at its new height.
  useEffect(() => {
    const frame = requestAnimationFrame(updateFade);
    return () => cancelAnimationFrame(frame);
  }, [updateFade, people.length]);

  const { viewer, openPhoto: openViewer, closePhoto, viewedKey } = usePhotoViewer('data-team-av');
  const openPhoto = useCallback(
    (member, el) =>
      openViewer(
        {
          key: memberKey(member),
          photo: member.avatar,
          name: member.name,
          subtitle: member.mainRole || member.role,
          extra: <KindBadge kind={member.kind} />,
        },
        el,
      ),
    [openViewer],
  );

  const toggleExpanded = () => {
    if (expanded) {
      setExpanded(false);
      if (listRef.current) listRef.current.scrollTop = 0;
      boxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } else {
      setExpanded(true);
    }
  };

  const focusRing =
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5192D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0e1115]';
  const gridClass = 'grid grid-cols-2 min-[901px]:grid-cols-3 gap-x-6 gap-y-2.5 max-sm:gap-3';

  return (
    <section id="our-team" className="py-24 bg-[#0e1115] text-white border-b border-neutral-900 scroll-mt-16 relative overflow-hidden">
      {/* Background ambient glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[700px] h-[350px] bg-[#E5192D]/10 rounded-full blur-[140px] pointer-events-none" />

      <div className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12">
        {/* Header: eyebrow, then a one-line heading with the controls centred on it, then the intro */}
        <div className="mb-12">
          <div className="flex items-center gap-2 text-neutral-400 font-bold text-xs tracking-[0.25em] uppercase mb-2">
            <Sparkles className="w-3.5 h-3.5 text-[#E5192D]" />
            <span>{copy.team.eyebrow}</span>
          </div>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 md:gap-8">
            <h2 className="text-white font-black text-3xl sm:text-5xl lg:text-6xl tracking-tight uppercase leading-[1.05]">
              {copy.team.heading.join(' ')}
            </h2>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onJoinTeam}
              className={`group inline-flex items-center gap-2.5 px-6 py-3 rounded-full bg-[#E5192D] hover:bg-[#c81424] text-white font-bold text-xs tracking-wider uppercase transition-all duration-200 shadow-xl shadow-red-600/25 active:scale-95 cursor-pointer whitespace-nowrap ${focusRing}`}
            >
              <UserPlus className="w-4 h-4" />
              <span>{copy.team.joinCta}</span>
            </button>
          </div>
          </div>
          <div className="w-8 h-1 bg-[#E5192D] my-4 rounded-full" />
          <p className="text-neutral-400 text-sm max-w-lg leading-relaxed">
            {copy.team.intro}
          </p>
        </div>

        <div ref={boxRef} className="relative">
          {showSkeletons ? (
            <div role="status" aria-label={copy.team.eyebrow} className={gridClass}>
              {SKELETON_IDS.map((id) => (
                <div key={id} className="flex items-center gap-4 px-4 py-3.5 max-sm:flex-col">
                  <div aria-hidden="true" className="w-24 h-24 rounded-full bg-neutral-800 animate-pulse" />
                  <div className="flex-1 w-full space-y-2">
                    <div aria-hidden="true" className="h-3.5 w-2/3 rounded bg-neutral-800 animate-pulse max-sm:mx-auto" />
                    <div aria-hidden="true" className="h-2.5 w-1/2 rounded bg-neutral-800 animate-pulse max-sm:mx-auto" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div
              ref={listRef}
              onScroll={updateFade}
              aria-label={copy.team.heading.join(' ')}
              className={`${gridClass} ${expanded ? 'max-h-[600px] sm:max-h-[520px] overflow-y-auto pe-2 team-scroll' : ''}`}
            >
              {shown.map((member, i) => (
                <MemberRow
                  key={memberKey(member)}
                  member={member}
                  animate={expanded && i >= visibleCount}
                  hidden={viewedKey === memberKey(member)}
                  onOpenPhoto={openPhoto}
                />
              ))}
            </div>
          )}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-b from-transparent to-[#0e1115] transition-opacity ${
              canScrollMore ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </div>

        {!showSkeletons && hasMore && (
          <div className="mt-7 flex justify-center">
            <button
              type="button"
              onClick={toggleExpanded}
              aria-expanded={expanded}
              className={`px-6 py-2.5 rounded-full border border-neutral-700 hover:border-[#E5192D] text-neutral-200 hover:text-white font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer ${focusRing}`}
            >
              {expanded ? copy.team.showLess : copy.team.showAll.replace('{n}', people.length)}
            </button>
          </div>
        )}

        {/* Bottom Banner inside Team Section */}
        <div className="mt-14 p-8 rounded-3xl ltr:bg-gradient-to-r rtl:bg-gradient-to-l from-neutral-900 to-neutral-950 border border-neutral-800 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#E5192D]/15 text-[#E5192D] flex items-center justify-center flex-shrink-0">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-lg font-bold text-white">{copy.team.bannerTitle}</h4>
              <p className="text-xs text-neutral-400 mt-0.5">{copy.team.bannerText}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onJoinTeam}
            className={`px-6 py-2.5 rounded-full border border-neutral-700 hover:border-white text-white hover:bg-white hover:text-black font-bold text-xs uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap ${focusRing}`}
          >
            {copy.team.bannerCta}
          </button>
        </div>
      </div>

      {viewer && <PhotoViewer viewer={viewer} onClose={closePhoto} closeLabel={copy.team.closePhoto} />}
    </section>
  );
};
