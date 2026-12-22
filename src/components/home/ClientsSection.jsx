import { useState } from 'react';
import { useHomeCopy } from '../../i18n/hooks/useHomeCopy';
import { useTranslation } from '../../i18n/hooks/useTranslation';
import { PhotoViewer } from './PhotoViewer';
import { usePhotoViewer } from './usePhotoViewer';

const SKELETON_IDS = ['client-1', 'client-2', 'client-3', 'client-4', 'client-5', 'client-6'];

const initials = (name) =>
  name
    .replace(/^(prof\.?|dr\.?|د\.|أ\.د\.)\s*/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

// Repeat a short list until one copy is wide enough to fill the screen, so the
// endless loop (two copies, shifted by half) never shows a gap.
const fill = (list, min) => {
  if (list.length === 0) return list;
  const times = Math.max(1, Math.ceil(min / list.length));
  return Array.from({ length: times }, () => list).flat();
};

// One endless row. Pauses on hover; with reduced motion it becomes a plain swipeable row.
const Lane = ({ items, seconds, reverse = false, label, render }) => (
  <div
    role="region"
    aria-label={label}
    className="clients-lane overflow-x-auto no-scrollbar [mask-image:linear-gradient(90deg,transparent,#000_6%,#000_94%,transparent)]"
  >
    <div
      className={`clients-track flex w-max gap-4 sm:gap-6 py-2 ${reverse ? 'clients-track-reverse' : ''}`}
      style={{ animationDuration: `${seconds}s` }}
    >
      {items.map((item, i) => render(item, i, i >= items.length / 2))}
    </div>
  </div>
);

const BrandTile = ({ client, name, field, copyHidden }) => {
  const [failed, setFailed] = useState(false);
  return (
    <div className="group flex-shrink-0 w-[190px] sm:w-[250px]" aria-hidden={copyHidden || undefined} title={name}>
      <div className="h-[112px] sm:h-[150px] rounded-2xl bg-white border border-neutral-200 flex items-center justify-center p-5 sm:p-7 transition-all duration-300 group-hover:border-neutral-300 group-hover:shadow-[0_10px_30px_rgba(0,0,0,0.06)]">
        {client.logo && !failed ? (
          <img
            src={client.logo}
            alt={copyHidden ? '' : name}
            loading="lazy"
            onError={() => setFailed(true)}
            className="max-w-full max-h-full object-contain grayscale opacity-70 contrast-125 transition-all duration-500 group-hover:grayscale-0 group-hover:opacity-100"
          />
        ) : (
          <span className="text-lg sm:text-xl font-black uppercase tracking-tight text-neutral-500 text-center line-clamp-2">
            {name}
          </span>
        )}
      </div>
      <div className="mt-3 text-center px-2">
        <div className="text-[13px] font-bold text-neutral-700 truncate capitalize">{name}</div>
        {field && <div className="text-[11px] text-neutral-500 truncate capitalize">{field}</div>}
      </div>
    </div>
  );
};

// A person (doctor, presenter...): big round photo, name and field under it.
// The photo opens full size, the same way as the team section.
const PersonCard = ({ client, name, field, onOpenPhoto, hidden, copyHidden }) => {
  const [failed, setFailed] = useState(false);
  const circle =
    'w-[120px] h-[120px] sm:w-[150px] sm:h-[150px] mx-auto rounded-full overflow-hidden border-4 border-white bg-neutral-200 shadow-[0_8px_24px_rgba(0,0,0,0.08)]';
  return (
    <div className="group flex-shrink-0 w-[170px] sm:w-[210px] text-center" aria-hidden={copyHidden || undefined}>
      {client.logo && !failed ? (
        <button
          type="button"
          data-client-av={client.id}
          tabIndex={copyHidden ? -1 : 0}
          onClick={(e) => onOpenPhoto(client, name, e.currentTarget)}
          aria-label={name}
          className={`${circle} block cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5192D] ${hidden ? 'invisible' : ''}`}
        >
          <img
            src={client.logo}
            alt=""
            loading="lazy"
            onError={() => setFailed(true)}
            className="w-full h-full object-cover object-[50%_25%] grayscale transition-all duration-500 group-hover:grayscale-0 group-hover:scale-105"
          />
        </button>
      ) : (
        <div className={`${circle} flex items-center justify-center text-2xl font-black text-neutral-500`}>{initials(name)}</div>
      )}
      <div className="mt-4 px-2">
        <div className="text-sm sm:text-[15px] font-bold text-neutral-800 truncate capitalize">{name}</div>
        {field && <div className="mt-0.5 text-xs text-neutral-500 truncate capitalize">{field}</div>}
      </div>
    </div>
  );
};

export const ClientsSection = ({ clients = [], loading = false }) => {
  const copy = useHomeCopy();
  const { isArabic } = useTranslation();
  const { viewer, openPhoto: openViewer, closePhoto, viewedKey } = usePhotoViewer('data-client-av');

  const showSkeletons = loading && clients.length === 0;
  if (!showSkeletons && clients.length === 0) return null;

  const nameOf = (client) => (isArabic ? client.nameAr || client.nameEn : client.nameEn || client.nameAr);
  const fieldOf = (client) => (isArabic ? client.fieldAr || client.field : client.field || client.fieldAr);
  const openPhoto = (client, name, el) =>
    openViewer({ key: client.id, photo: client.logo, name, subtitle: fieldOf(client) }, el);

  const brands = fill(clients.filter((c) => c.kind !== 'person'), 10);
  const people = fill(clients.filter((c) => c.kind === 'person'), 10);
  const loop = (list) => [...list, ...list];

  return (
    <section className="py-24 bg-[#f8f9fa] border-b border-neutral-200/80 overflow-hidden">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 mb-12">
        <h2 className="text-[#111315] font-black text-4xl sm:text-5xl tracking-tight uppercase leading-[1.05]">
          {copy.clients.label}
        </h2>
        <div className="w-8 h-1 bg-[#E5192D] mt-4 rounded-full" />
      </div>

      {showSkeletons ? (
        <div role="status" aria-busy="true" className="flex gap-6 px-4 sm:px-8 lg:px-12 overflow-hidden">
          {SKELETON_IDS.map((id) => (
            <div key={id} aria-hidden="true" className="h-[112px] sm:h-[150px] w-[190px] sm:w-[250px] rounded-2xl bg-neutral-200 animate-pulse flex-shrink-0" />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-10 sm:gap-14">
          {brands.length > 0 && (
            <Lane
              label={copy.clients.label}
              items={loop(brands)}
              seconds={brands.length * 3.5}
              render={(client, i, copyHidden) => (
                <BrandTile
                  key={`${client.id}-${i}`}
                  client={client}
                  name={nameOf(client)}
                  field={fieldOf(client)}
                  copyHidden={copyHidden}
                />
              )}
            />
          )}
          {people.length > 0 && (
            <Lane
              label={copy.clients.label}
              items={loop(people)}
              seconds={people.length * 4.5}
              reverse
              render={(client, i, copyHidden) => (
                <PersonCard
                  key={`${client.id}-${i}`}
                  client={client}
                  name={nameOf(client)}
                  field={fieldOf(client)}
                  onOpenPhoto={openPhoto}
                  hidden={viewedKey === client.id}
                  copyHidden={copyHidden}
                />
              )}
            />
          )}
        </div>
      )}

      {viewer && <PhotoViewer viewer={viewer} onClose={closePhoto} closeLabel={copy.team.closePhoto} />}
    </section>
  );
};
