import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles, UserPlus } from 'lucide-react';
import { useHomeCopy } from '../../i18n/hooks/useHomeCopy';

const SKELETON_IDS = ['member-1', 'member-2', 'member-3', 'member-4', 'member-5', 'member-6', 'member-7', 'member-8'];

// Rows shown before "Show all": a tidy block on desktop, a short list on phones.
const useVisibleCount = () => {
  const query = '(max-width: 640px)';
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setNarrow(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return narrow ? 6 : 16;
};

// Crew and talent in one list, three crew to one talent (talent with photos first), so both
// badges show before "Show all" and the few photos break up the initials.
const mixTeam = (members) => {
  const crew = members.filter((m) => m.kind === 'crew');
  const talent = members
    .filter((m) => m.kind === 'talent')
    .sort((a, b) => Boolean(b.avatar) - Boolean(a.avatar));
  const list = [];
  while (crew.length || talent.length) {
    list.push(...crew.splice(0, 3));
    if (talent.length) list.push(talent.shift());
  }
  return list;
};

const getMemberInitials = (name) =>
  String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();

const SocialLinks = ({ member, name }) => {
  const copy = useHomeCopy();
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

const MemberRow = ({ member, animate }) => {
  const copy = useHomeCopy();
  const [failed, setFailed] = useState(false);
  const name = typeof member.name === 'string' ? member.name : '';
  const showPhoto = !failed && typeof member.avatar === 'string' && member.avatar.trim() !== '';
  const talent = member.kind === 'talent';

  return (
    <div
      className={`group flex items-center gap-3 p-2.5 rounded-xl border border-transparent hover:bg-neutral-900 hover:border-neutral-800 transition-colors min-w-0 ${
        animate ? 'animate-[team-in_.35s_ease_both]' : ''
      }`}
    >
      <div className="w-11 h-11 shrink-0 rounded-full overflow-hidden border border-neutral-800 bg-gradient-to-br from-neutral-800 to-neutral-950 flex items-center justify-center">
        {showPhoto ? (
          <img
            src={member.avatar}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setFailed(true)}
            className="w-full h-full object-cover object-[50%_25%] grayscale group-hover:grayscale-0 transition-[filter] duration-300"
          />
        ) : (
          <span className="text-[13px] font-extrabold text-neutral-400">{getMemberInitials(name)}</span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 min-w-0">
          <h3 className="text-sm font-bold text-white truncate capitalize">{name}</h3>
          <span
            className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] font-extrabold uppercase leading-none tracking-[0.12em] ${
              talent
                ? 'text-[#ff8a95] bg-[#E5192D]/10 border-[#E5192D]/35'
                : 'text-neutral-300 bg-neutral-800/80 border-neutral-700'
            }`}
          >
            {talent ? copy.team.badgeTalent : copy.team.badgeCrew}
          </span>
        </div>
        <p className="text-[11px] font-semibold text-neutral-400 mt-0.5 truncate capitalize">{member.mainRole || member.role}</p>
      </div>
      <SocialLinks member={member} name={name} />
    </div>
  );
};

export const TeamSection = ({ onJoinTeam, members = [], loading = false }) => {
  const copy = useHomeCopy();
  // Each person's "On website" choice in the dashboard: crew and talent are listed, former
  // members are named as alumni, hidden people are left out.
  const people = useMemo(() => mixTeam(members), [members]);
  const alumni = useMemo(() => members.filter((m) => m.kind === 'former'), [members]);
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
            <div role="status" aria-label={copy.team.eyebrow} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-2">
              {SKELETON_IDS.map((id) => (
                <div key={id} className="flex items-center gap-3 p-2.5">
                  <div aria-hidden="true" className="w-11 h-11 rounded-full bg-neutral-800 animate-pulse" />
                  <div className="flex-1 space-y-2">
                    <div aria-hidden="true" className="h-3.5 w-2/3 rounded bg-neutral-800 animate-pulse" />
                    <div aria-hidden="true" className="h-2.5 w-1/2 rounded bg-neutral-800 animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div
              ref={listRef}
              onScroll={updateFade}
              aria-label={copy.team.heading.join(' ')}
              className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-2 ${
                expanded ? 'max-h-[520px] sm:max-h-[440px] overflow-y-auto pe-2 team-scroll' : ''
              }`}
            >
              {shown.map((member, i) => (
                <MemberRow key={member.id || member.name} member={member} animate={expanded && i >= visibleCount} />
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

        {!showSkeletons && alumni.length > 0 && (
          <p className="mt-8 text-center text-xs text-neutral-500 leading-relaxed">
            <span className="font-bold uppercase tracking-[0.2em] text-neutral-400 me-2">{copy.team.alumni}</span>
            {alumni.map((m) => m.name).join(' · ')}
          </p>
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
    </section>
  );
};
