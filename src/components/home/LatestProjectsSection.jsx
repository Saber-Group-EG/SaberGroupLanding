import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Play, Pause, ArrowRight, Clock, MapPin, X } from 'lucide-react';
import { useHomeCopy } from '../../i18n/hooks/useHomeCopy';
import { useTranslation } from '../../i18n/hooks/useTranslation';
import { selectPublishedProjects } from '../../store/slices/projectsSlice';


// One project per tab. The selected tab's project fills the big card; the other three sit below.
// The hotel film isn't a dashboard project, so its text is written here as the user gave it.
const HOTEL = {
  id: 'featured-swiss-inn-dahab',
  tab: 'hotels',
  title: 'SWISS-INN DAHAB x CUBIC',
  year: 'September 2026',
  videoDuration: '02:56',
  video: 'https://upload.ats.sabergroup-eg.com/Markting/landing/video/resized.mp4',
  coverImage: '/hero/2.jpg',
  copy: {
    industry: ['Hotels', 'فنادق'],
    location: ['Dahab', 'دهب'],
    description:
      "5 days of media production to create a high-end video for the hotel's new rooms, presenting the experience and the vibe, not just the view or the furniture.",
    role: 'From preparing the shot list and casting to post-production coloring, editing and delivery.',
    metrics: [
      { value: '3 Min', label: 'Video' },
      { value: '+99', label: 'Photo' },
      { value: 'CREATED BY', label: 'SABERGROUPSTUDIOS' },
    ],
  },
};

const FEATURED = [
  { tab: 'medical', slug: 'unposed-dermatologist-photoshoot' },
  { tab: 'jewelry', slug: 'iconic-jewelry-photography' },
  { tab: 'food', slug: 'signature-pastry-dessert-collection-photoshoot' },
];

const TABS = [
  { id: 'hotels', label: ['Hotels', 'فنادق'] },
  { id: 'medical', label: ['Medical', 'طبي'] },
  { id: 'jewelry', label: ['Jewelry', 'مجوهرات'] },
  { id: 'food', label: ['Food', 'طعام'] },
];

const INSIGHT_LABELS = {
  accountsReached: ['Accounts Reached', 'الوصول'],
  engagementRate: ['Engagement Rate', 'معدل التفاعل'],
  ordersAndMessages: ['Orders & Messages', 'الطلبات والرسائل'],
  impressions: ['Impressions', 'مرات الظهور'],
};

// Shape a store project like the hand-written entries, so cards and the spotlight render it the same way.
const toCard = (p, isArabic) => {
  const t = (en, ar) => (isArabic ? ar || en : en || ar);
  const services = (isArabic ? p.servicesAr : p.services) || [];
  const year = p.createdAt ? String(new Date(p.createdAt).getFullYear()) : '';
  const insights = Object.entries(INSIGHT_LABELS)
    .filter(([key]) => p.insights?.[key])
    .map(([key, [en, ar]]) => ({ value: p.insights[key], label: t(en, ar) }));
  return {
    id: p.id,
    slug: p.slug,
    title: t(p.titleEn, p.titleAr),
    industryKey: `cat-${p.categoryId || p.categoryNameEn}`,
    industryLabel: t(p.categoryNameEn, p.categoryNameAr),
    year,
    coverImage: p.coverImage,
    copy: {
      industry: t(p.categoryNameEn, p.categoryNameAr),
      client: p.hideClientName ? '' : t(p.clientName, p.clientNameAr),
      location: t(p.locationEn, p.locationAr),
      description: t(p.descriptionEn, p.descriptionAr),
      role: services.join(', '),
      metrics: insights.length
        ? insights.slice(0, 3)
        : [
            { value: p.photosCount, label: t('Photos', 'صورة') },
            { value: services.length, label: t('Services', 'خدمة') },
            { value: year, label: t('Year', 'السنة') },
          ],
    },
  };
};

// Thumbnail-first: the <video> element is only mounted after the visitor
// presses play, so nothing of the (huge) video file loads before that.
// The parent keys this by project id, so spotlight state resets on change.
const SpotlightMedia = ({ heroProject, heroCopy, copy }) => {
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const videoRef = useRef(null);
  const inlineMediaRef = useRef(null);
  const modalMediaRef = useRef(null);
  const lastTapRef = useRef(0);

  useEffect(() => {
    if (!started) return;
    const video = videoRef.current;
    if (!video) return;
    video
      .play()
      .then(() => setPlaying(true))
      .catch(() => setPlaying(false));
  }, [started]);

  useEffect(() => {
    if (!expanded) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setExpanded(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [expanded]);

  useLayoutEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;
    const inline = inlineMediaRef.current;
    const target = expanded ? modalMediaRef.current : inline;
    if (target && video.parentNode !== target) target.appendChild(video);
    if (expanded) video.play().catch(() => {});
    return () => {
      const slot = inlineMediaRef.current;
      const current = videoRef.current;
      if (current && slot && current.parentNode !== slot) slot.appendChild(current);
    };
  }, [expanded]);

  const toggle = (e) => {
    e.stopPropagation();
    if (!heroProject.video) return;
    if (!started) {
      setStarted(true);
      return;
    }
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video
        .play()
        .then(() => setPlaying(true))
        .catch(() => setPlaying(false));
    } else {
      video.pause();
      setPlaying(false);
    }
  };

  const openExpand = () => {
    if (expanded || !heroProject.video || !started) return;
    setExpanded(true);
  };

  const closeExpand = (e) => {
    if (e) e.stopPropagation();
    setExpanded(false);
  };

  // Double-click on desktop, double-tap on touch → expand like the showreel
  const handleMediaTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 350) {
      lastTapRef.current = 0;
      openExpand();
    } else {
      lastTapRef.current = now;
    }
  };

  return (
    <div
      className="lg:col-span-7 relative overflow-hidden aspect-video lg:aspect-auto lg:min-h-[480px] bg-neutral-950"
      onDoubleClick={openExpand}
      onTouchEnd={handleMediaTap}
    >
      {/* Thumbnail always visible first — video mounts only on play */}
      <img
        src={heroProject.coverImage}
        alt={heroProject.title}
        loading="lazy"
        decoding="async"
        onLoad={(e) => {
          // Portrait covers crop from near the top so faces stay in the wide frame.
          const img = e.currentTarget;
          if (img.naturalHeight > img.naturalWidth * 1.1) img.style.objectPosition = '50% 20%';
        }}
        className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-700 filter brightness-90 group-hover:brightness-100"
      />
      {heroProject.video && (
        <div ref={inlineMediaRef} className="absolute inset-0">
          {started && (
            <video
              ref={videoRef}
              src={heroProject.video}
              playsInline
              controls={expanded}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onEnded={() => setPlaying(false)}
              className={
                expanded
                  ? 'w-full h-full object-contain bg-black'
                  : 'w-full h-full object-cover object-center'
              }
            />
          )}
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent lg:ltr:bg-gradient-to-r lg:rtl:bg-gradient-to-l lg:from-transparent lg:to-neutral-900" />

      {/* Badges */}
      <div className="absolute top-5 start-5 flex items-center gap-2">
        {heroCopy.featuredBadge && (
          <span className="px-3.5 py-1 rounded-full bg-[#E5192D] text-white text-[10px] font-extrabold uppercase tracking-widest shadow-lg">
            {heroCopy.featuredBadge}
          </span>
        )}
        {heroProject.videoDuration && (
          <span className="px-3 py-1 rounded-full bg-black/60 backdrop-blur-md text-neutral-300 text-[10px] font-bold uppercase tracking-wider border border-white/10 flex items-center gap-1">
            <Clock className="w-3 h-3 text-[#E5192D]" />
            <span>{heroProject.videoDuration}</span>
          </span>
        )}
      </div>

      {/* Big Play Reel Button */}
      {heroProject.video && (
        <div className="absolute inset-0 flex items-center justify-center">
          <button
            type="button"
            onClick={toggle}
            aria-label={
              playing
                ? copy.latestProjects.pauseVideo || 'Pause video'
                : copy.latestProjects.playVideo || 'Play video'
            }
            className={`w-16 h-16 rounded-full bg-[#E5192D]/90 text-white flex items-center justify-center shadow-2xl group-hover:scale-110 group-hover:bg-[#E5192D] transition-all ${
              playing ? 'opacity-0 hover:opacity-100' : 'opacity-100'
            }`}
          >
            {playing ? (
              <Pause className="w-6 h-6 fill-current" />
            ) : (
              <Play className="w-6 h-6 fill-current ltr:ml-0.5 rtl:mr-0.5" />
            )}
          </button>
        </div>
      )}

      {/* Expanded player — double-click / double-tap the video, same look as the hero showreel.
          Portaled to document.body: the section's inner container has `relative z-10`,
          which caps any z-index inside it below the fixed navbar (z-50). */}
      {expanded &&
        createPortal(
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-8 bg-black/90 backdrop-blur-xl"
            onClick={closeExpand}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="relative w-full max-w-5xl bg-neutral-950 rounded-2xl overflow-hidden shadow-2xl border border-neutral-800 flex flex-col"
              onClick={(e) => e.stopPropagation()}
              onDoubleClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-6 py-4 bg-neutral-900/90 border-b border-neutral-800 z-10">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#E5192D] animate-ping shrink-0" />
                  <span className="text-white font-bold text-xs sm:text-sm tracking-widest uppercase truncate">
                    {heroProject.title}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={closeExpand}
                  aria-label={copy.latestProjects.closeVideo || 'Close video'}
                  className="w-8 h-8 shrink-0 rounded-full bg-neutral-800 hover:bg-neutral-700 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div ref={modalMediaRef} className="w-full aspect-video bg-black" />
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export const LatestProjectsSection = () => {
  const copy = useHomeCopy();
  const { isArabic } = useTranslation();
  const navigate = useNavigate();
  const published = useSelector(selectPublishedProjects);
  const [activeTab, setActiveTab] = useState('hotels');

  const works = useMemo(() => {
    const featured = FEATURED
      .map(({ tab, slug }) => {
        const p = published.find((item) => item.slug === slug);
        return p && { ...toCard(p, isArabic), tab };
      })
      .filter(Boolean);
    const pick = ([en, ar]) => (isArabic ? ar : en);
    const hotel = { ...HOTEL, copy: { ...HOTEL.copy, industry: pick(HOTEL.copy.industry), location: pick(HOTEL.copy.location) } };
    return [hotel, ...featured];
  }, [published, isArabic]);

  const tabs = TABS.filter((tab) => works.some((w) => w.tab === tab.id));

  // Cards with a project page open it; the hotel film has none, so its card brings it up top.
  const open = (proj) => (proj.slug ? navigate(`/portfolio/${proj.slug}`) : setActiveTab(proj.tab));

  const heroProject = works.find((w) => w.tab === activeTab) || works[0];
  const gridProjects = works.filter((w) => w !== heroProject);
  const heroCopy = heroProject.copy || copy.shared.projects[heroProject.id];

  return (
    <section
      id="our-latest-project"
      className="py-24 bg-[#0a0c0f] text-white border-b border-neutral-800/80 relative overflow-hidden scroll-mt-16"
    >
      {/* Background ambient spotlight */}
      <div className="absolute top-0 end-1/4 w-[600px] h-[350px] bg-[#E5192D]/10 rounded-full blur-[140px] pointer-events-none" />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 relative z-10">
        {/* Section Header */}
        {/* One-line heading, centred on the tabs; the red bar hangs below without shifting that. */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8 mb-12">
          <div className="relative">
            <h2 className="text-white font-black text-3xl sm:text-5xl lg:text-6xl tracking-tight uppercase leading-[1.05]">
              {copy.latestProjects.heading.join(' ')}
            </h2>
            <div className="absolute top-full start-0 w-8 h-1 bg-[#E5192D] mt-3 rounded-full" />
          </div>

          {/* Filter Pills */}
          <div className="flex flex-nowrap items-center gap-2 max-w-full overflow-x-auto no-scrollbar bg-neutral-900/80 p-1.5 rounded-2xl border border-neutral-800 self-start lg:self-auto">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 whitespace-nowrap px-3 sm:px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[#E5192D] text-white shadow-md shadow-red-600/30'
                    : 'text-neutral-400 hover:text-white hover:bg-neutral-800'
                }`}
              >
                {isArabic ? tab.label[1] : tab.label[0]}
              </button>
            ))}
          </div>
        </div>

        {/* Spotlight Showcase (Hero Card) */}
        {heroProject && (
          <div
            onClick={() => {
              // Projects with their own film play it in place — no modal.
              if (!heroProject.video) open(heroProject);
            }}
            className={`group relative rounded-3xl overflow-hidden border border-neutral-800 hover:border-neutral-700 bg-neutral-900 mb-10 transition-all duration-300 shadow-2xl ${
              heroProject.video ? 'cursor-default' : 'cursor-pointer'
            }`}
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 lg:min-h-[480px]">
              {/* Media Visual Column */}
              <SpotlightMedia
                key={heroProject.id}
                heroProject={heroProject}
                heroCopy={heroCopy}
                copy={copy}
              />

              {/* Information Column */}
              <div className="lg:col-span-5 p-8 sm:p-10 lg:p-7 xl:p-10 flex flex-col justify-between bg-neutral-900">
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold text-neutral-400 uppercase tracking-widest mb-3 lg:mb-2 xl:mb-3">
                    <span>{heroCopy.industry}</span>
                    <span>•</span>
                    <span className="text-[#E5192D] flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      {heroCopy.location}
                    </span>
                  </div>

                  <h3 dir="auto" className="rtl:text-right text-2xl sm:text-3xl xl:text-4xl font-black text-white tracking-tight leading-tight group-hover:text-[#E5192D] transition-colors mb-3">
                    {heroProject.title}
                  </h3>

                  <p dir="auto" className="rtl:text-right text-neutral-400 text-xs sm:text-sm lg:text-xs xl:text-sm leading-relaxed mb-6 lg:mb-4 xl:mb-6">
                    {heroCopy.description}
                  </p>

                  {/* Highlights Grid */}
                  <div className="grid grid-cols-3 gap-3 lg:gap-2 xl:gap-3 p-4 lg:p-3 xl:p-4 rounded-2xl bg-black/40 border border-neutral-800 mb-6 lg:mb-4 xl:mb-6">
                    {heroCopy.metrics.map((m, i) => (
                      <div key={i} className="text-center">
                        <div dir="auto" className="text-base sm:text-lg lg:text-base xl:text-lg font-black text-white tracking-tight">
                          {m.value}
                        </div>
                        <div dir="auto" className="text-[10px] uppercase font-bold text-neutral-400 tracking-wider mt-0.5">
                          {m.label}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="text-xs font-semibold text-neutral-400">
                    <span className="text-neutral-500 uppercase tracking-wider text-[10px] block mb-1">
                      {copy.latestProjects.productionScope}
                    </span>
                    <span dir="auto" className="block rtl:text-right">{heroCopy.role}</span>
                  </div>
                </div>

                <div className="pt-6 lg:pt-4 xl:pt-6 border-t border-neutral-800/80 flex items-center justify-between">
                  {/* Only projects with a page get the link; the hotel film plays in place. */}
                  {heroProject.slug ? (
                    <span className="text-xs font-bold uppercase tracking-widest text-[#E5192D] group-hover:underline flex items-center gap-1.5">
                      <span>{copy.latestProjects.viewCaseStudy}</span>
                      <ArrowRight className="w-4 h-4 ltr:group-hover:translate-x-1 rtl:group-hover:-translate-x-1 transition-transform" />
                    </span>
                  ) : (
                    <span />
                  )}

                  <span dir="auto" className="text-xs font-bold text-neutral-500">
                    {heroProject.year}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Secondary Latest Projects Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {gridProjects.map((proj) => {
            const projCopy = proj.copy || copy.shared.projects[proj.id];
            return (
              <div
                key={proj.id}
                onClick={() => open(proj)}
                className="group bg-neutral-900/90 rounded-2xl overflow-hidden border border-neutral-800 hover:border-neutral-600 transition-all duration-300 flex flex-col justify-between shadow-xl cursor-pointer hover:-translate-y-1"
              >
                <div className="relative aspect-[5/4] w-full overflow-hidden bg-neutral-950">
                  {/* Portrait covers (faces, jewelry) crop from near the top; square or wide ones stay centred. */}
                  <img
                    src={proj.coverImage}
                    alt={proj.title}
                    loading="lazy"
                    decoding="async"
                    onLoad={(e) => {
                      const img = e.currentTarget;
                      if (img.naturalHeight > img.naturalWidth * 1.1) img.style.objectPosition = '50% 20%';
                    }}
                    className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500 filter brightness-90 group-hover:brightness-100"
                  />
                  {/* Overhangs by 1px so the scaled light image never peeks out at a sub-pixel edge. */}
                  <div className="absolute -inset-px bg-gradient-to-t from-black/80 via-transparent to-transparent" />

                  <div className="absolute top-3 start-3">
                    <span className="px-2.5 py-0.5 rounded-full bg-black/70 backdrop-blur-md text-white text-[9px] font-extrabold uppercase tracking-wider border border-white/10">
                      {projCopy.featuredBadge || projCopy.industry}
                    </span>
                  </div>

                  {!proj.slug && (
                    <div className="absolute bottom-3 end-3 w-8 h-8 rounded-full bg-[#E5192D] text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                      <Play className="w-3.5 h-3.5 fill-current ltr:ml-0.5 rtl:mr-0.5" />
                    </div>
                  )}
                </div>

                {/* Opaque and pulled 2px over the image: the scaled photo's edge can round a pixel past
                    its box on some GPUs and show as a flickering light line; this covers it. */}
                <div className="relative z-[1] -mt-0.5 bg-neutral-900 p-5 flex flex-col flex-1 justify-between">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-widest text-neutral-400 mb-1">
                      {projCopy.client || projCopy.industry} • {proj.year}
                    </div>
                    <h4 dir="auto" className="rtl:text-right text-lg font-bold text-white tracking-tight group-hover:text-[#E5192D] transition-colors line-clamp-1">
                      {proj.title}
                    </h4>
                    <p dir="auto" className="rtl:text-right text-neutral-400 text-xs mt-2 line-clamp-2 leading-relaxed">
                      {projCopy.description}
                    </p>
                  </div>

                  <div className="mt-5 pt-3 border-t border-neutral-800/80 flex items-center justify-between text-xs font-bold text-[#E5192D]">
                    <span>{copy.latestProjects.exploreMedia}</span>
                    <ArrowRight className="w-3.5 h-3.5 ltr:group-hover:translate-x-1 rtl:group-hover:-translate-x-1 transition-transform" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
