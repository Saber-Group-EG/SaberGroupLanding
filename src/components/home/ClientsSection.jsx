import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useHomeCopy } from '../../i18n/hooks/useHomeCopy';
import { useTranslation } from '../../i18n/hooks/useTranslation';
import { useHorizontalScroll } from './useHorizontalScroll';
import { PhotoViewer } from './PhotoViewer';
import { usePhotoViewer } from './usePhotoViewer';

const SKELETON_IDS = ['client-1', 'client-2', 'client-3', 'client-4', 'client-5', 'client-6'];

const ClientWordmark = ({ logo, name, field }) => {
  const [failed, setFailed] = useState(false);
  // 'compact' = emblem / square-ish mark, 'balanced' = normal wordmark,
  // 'wide' = very wide wordmark that would dominate if sized by height alone.
  const [fit, setFit] = useState('balanced');

  if (logo && !failed) {
    const heightCls =
      fit === 'compact' ? 'h-full' : fit === 'balanced' ? 'h-10 sm:h-12' : 'h-9 sm:h-11';
    return (
      <div className="flex h-14 sm:h-[72px] min-w-[76px] sm:min-w-[104px] items-center justify-center">
        <img
          src={logo}
          alt={name}
          onLoad={(e) => {
            const img = e.currentTarget;
            if (!img.naturalWidth || !img.naturalHeight) return;
            const ratio = img.naturalWidth / img.naturalHeight;
            // Emblems keep a tiny footprint when sized like a wordmark, so let
            // them fill the whole slot to preserve their true shape and size.
            if (ratio <= 1.8) setFit('compact');
            else if (ratio <= 3) setFit('balanced');
            else setFit('wide');
          }}
          className={`${heightCls} w-auto max-w-[160px] sm:max-w-[200px] object-contain object-center grayscale opacity-70 contrast-125 transition-all duration-500 ease-out group-hover:grayscale-0 group-hover:opacity-100`}
          loading="lazy"
          onError={() => setFailed(true)}
        />
      </div>
    );
  }

  return (
    <div className="flex h-14 sm:h-[72px] min-w-[76px] sm:min-w-[104px] items-center">
      <div className="flex flex-col items-start">
        <span className="text-lg sm:text-xl font-black uppercase tracking-tight text-neutral-500 whitespace-nowrap max-w-[200px] sm:max-w-[260px] line-clamp-1">
          {name}
        </span>
        {field && (
          <span className="mt-1 text-[10px] uppercase tracking-[0.2em] text-neutral-600 max-w-[200px] sm:max-w-[260px] line-clamp-2">
            {field}
          </span>
        )}
      </div>
    </div>
  );
};

const initials = (name) =>
  name
    .replace(/^(prof\.?|dr\.?|د\.|أ\.د\.)\s*/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

// A person (doctor, presenter...): round photo with name and field beside it, like a wordmark.
// The photo opens full size, the same way as the team section.
const ClientPerson = ({ client, name, field, onOpenPhoto, hidden }) => {
  const [failed, setFailed] = useState(false);
  const showPhoto = client.logo && !failed;
  const circle = 'w-12 h-12 sm:w-14 sm:h-14 shrink-0 rounded-full overflow-hidden border border-neutral-200 bg-neutral-200';
  return (
    <div className="flex h-14 sm:h-[72px] items-center gap-3">
      {showPhoto ? (
        <button
          type="button"
          data-client-av={client.id}
          onClick={(e) => onOpenPhoto(client, name, e.currentTarget)}
          aria-label={name}
          className={`${circle} cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5192D] ${hidden ? 'invisible' : ''}`}
        >
          <img
            src={client.logo}
            alt=""
            loading="lazy"
            onError={() => setFailed(true)}
            className="w-full h-full object-cover object-[50%_25%] grayscale opacity-80 transition-all duration-500 group-hover:grayscale-0 group-hover:opacity-100"
          />
        </button>
      ) : (
        <div className={`${circle} flex items-center justify-center text-sm font-bold text-neutral-500`}>{initials(name)}</div>
      )}
      <div className="flex flex-col items-start text-start">
        <span className="text-sm sm:text-[15px] font-bold text-neutral-700 whitespace-nowrap capitalize">{name}</span>
        {field && <span className="mt-0.5 text-[11px] sm:text-xs text-neutral-500 whitespace-nowrap capitalize">{field}</span>}
      </div>
    </div>
  );
};

export const ClientsSection = ({ clients = [], loading = false }) => {
  const copy = useHomeCopy();
  const { isArabic } = useTranslation();
  // No auto-scroll: visitors swipe or use the arrows themselves.
  const { containerRef, canScrollStart, canScrollEnd, scrollByStep } =
    useHorizontalScroll({
      itemCount: clients.length,
      gap: 40,
    });

  const showSkeletons = loading && clients.length === 0;
  const { viewer, openPhoto: openViewer, closePhoto, viewedKey } = usePhotoViewer('data-client-av');
  const fieldOf = (client) => (isArabic ? client.fieldAr || client.field : client.field || client.fieldAr);
  const openPhoto = (client, name, el) =>
    openViewer({ key: client.id, photo: client.logo, name, subtitle: fieldOf(client) }, el);

  if (!showSkeletons && clients.length === 0) return null;

  const showArrows = clients.length > 1;
  const focusRing =
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5192D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#fafafa]';

  return (
    <section className="py-20 bg-[#fafafa] border-b border-neutral-200/80 select-none">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12">

        {/* Kicker Header */}
        <div className="text-start mb-8">
          <span className="text-neutral-600 font-bold text-xs tracking-[0.25em] uppercase">
            {copy.clients.label}
          </span>
        </div>

        {/* Logos Carousel with Navigation Arrows */}
        <div className="relative flex items-center">

          {/* Start Arrow Button */}
          {showArrows && (
            <button
              type="button"
              onClick={() => scrollByStep('start')}
              disabled={!canScrollStart}
              aria-label={copy.clients.prevAria}
              className={`w-10 h-10 rounded-full border flex items-center justify-center transition-all flex-shrink-0 shadow-xs z-10 me-4 ${focusRing} ${
                canScrollStart
                  ? 'border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-600 hover:text-black cursor-pointer'
                  : 'border-neutral-200 bg-neutral-100 text-neutral-400 opacity-60 cursor-not-allowed'
              }`}
            >
              <ChevronLeft className="w-4 h-4 rtl:rotate-180" />
            </button>
          )}

          {/* Scrollable Track */}
          <div
            ref={containerRef}
            tabIndex={0}
            role="region"
            aria-roledescription="carousel"
            aria-label={copy.clients.label}
            aria-busy={loading}
            className="flex items-center gap-5 sm:gap-8 lg:gap-10 overflow-x-auto no-scrollbar scroll-smooth w-full py-4 px-2"
          >
            {showSkeletons ? (
              <div role="status" className="flex items-center gap-5 sm:gap-8 lg:gap-10 shrink-0">
                {SKELETON_IDS.map((id) => (
                  <div
                    key={id}
                    aria-hidden="true"
                    className="h-14 sm:h-[72px] min-w-[76px] sm:min-w-[104px] rounded bg-neutral-200 animate-pulse flex-shrink-0"
                  />
                ))}
              </div>
            ) : (
              clients.map((client) => {
                const name = isArabic
                  ? client.nameAr || client.nameEn
                  : client.nameEn || client.nameAr;
                return (
                  <div
                    key={client.id}
                    title={name}
                    className="group flex-shrink-0"
                  >
                    {client.kind === 'person' ? (
                      <ClientPerson
                        client={client}
                        name={name}
                        field={fieldOf(client)}
                        onOpenPhoto={openPhoto}
                        hidden={viewedKey === client.id}
                      />
                    ) : (
                      <ClientWordmark logo={client.logo} name={name} field={fieldOf(client)} />
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* End Arrow Button */}
          {showArrows && (
            <button
              type="button"
              onClick={() => scrollByStep('end')}
              disabled={!canScrollEnd}
              aria-label={copy.clients.nextAria}
              className={`w-10 h-10 rounded-full border flex items-center justify-center transition-all flex-shrink-0 shadow-xs z-10 ms-4 ${focusRing} ${
                canScrollEnd
                  ? 'border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-600 hover:text-black cursor-pointer'
                  : 'border-neutral-200 bg-neutral-100 text-neutral-400 opacity-60 cursor-not-allowed'
              }`}
            >
              <ChevronRight className="w-4 h-4 rtl:rotate-180" />
            </button>
          )}

        </div>

      </div>

      {viewer && <PhotoViewer viewer={viewer} onClose={closePhoto} closeLabel={copy.team.closePhoto} />}
    </section>
  );
};
