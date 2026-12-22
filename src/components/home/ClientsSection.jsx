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

// One endless row inside the page's content width. The list is drawn twice and
// shifted by half, so it starts at the first client and loops without a gap.
// Pauses on hover; with reduced motion it becomes a plain swipeable row.
const Lane = ({ items, label, render }) => (
  <div
    role="region"
    aria-label={label}
    className="clients-lane overflow-x-auto no-scrollbar [mask-image:linear-gradient(90deg,transparent,#000_3%,#000_97%,transparent)]"
  >
    <div className="clients-track flex w-max py-2" style={{ animationDuration: `${items.length * 4}s` }}>
      {[...items, ...items].map((item, i) => render(item, i, i >= items.length))}
    </div>
  </div>
);

// Every client gets the same white card, so brands and people sit side by side in
// the dashboard order: a brand shows its logo, a person a round photo that opens
// full size like the team section.
const ClientCard = ({ client, name, field, onOpenPhoto, hidden, copyHidden }) => {
  const [failed, setFailed] = useState(false);
  const person = client.kind === 'person';
  const hasPic = client.logo && !failed;
  return (
    <div className="group flex-shrink-0 w-[180px] sm:w-[220px] pe-4 sm:pe-6" aria-hidden={copyHidden || undefined} title={name}>
      <div className="h-[120px] sm:h-[150px] rounded-2xl bg-white border border-neutral-200 flex items-center justify-center p-5 sm:p-6 transition-all duration-300 group-hover:border-neutral-300 group-hover:shadow-[0_10px_30px_rgba(0,0,0,0.06)]">
        {person && hasPic ? (
          <button
            type="button"
            data-client-av={client.id}
            tabIndex={copyHidden ? -1 : 0}
            onClick={(e) => onOpenPhoto(client, name, e.currentTarget)}
            aria-label={name}
            className={`h-full aspect-square rounded-full overflow-hidden bg-neutral-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5192D] ${hidden ? 'invisible' : ''}`}
          >
            <img
              src={client.logo}
              alt=""
              loading="lazy"
              onError={() => setFailed(true)}
              className="w-full h-full object-cover object-[50%_25%] grayscale transition-all duration-500 group-hover:grayscale-0"
            />
          </button>
        ) : hasPic ? (
          <img
            src={client.logo}
            alt={copyHidden ? '' : name}
            loading="lazy"
            onError={() => setFailed(true)}
            className="max-w-full max-h-full object-contain grayscale opacity-70 contrast-125 transition-all duration-500 group-hover:grayscale-0 group-hover:opacity-100"
          />
        ) : person ? (
          <div className="h-full aspect-square rounded-full bg-neutral-100 flex items-center justify-center text-2xl font-black text-neutral-400">
            {initials(name)}
          </div>
        ) : (
          <span className="text-lg sm:text-xl font-black uppercase tracking-tight text-neutral-500 text-center line-clamp-2">
            {name}
          </span>
        )}
      </div>
      <div className="mt-3 text-center px-1">
        <div className="text-[13px] font-bold text-neutral-700 truncate capitalize">{name}</div>
        {field && <div className="text-[11px] text-neutral-500 truncate capitalize">{field}</div>}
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

  // Dashboard order kept: first half on the top row, the rest below.
  const half = Math.ceil(clients.length / 2);
  const rows = clients.length > 12 ? [clients.slice(0, half), clients.slice(half)] : [clients];
  const renderCard = (client, i, copyHidden) => (
    <ClientCard
      key={`${client.id}-${i}`}
      client={client}
      name={nameOf(client)}
      field={fieldOf(client)}
      onOpenPhoto={openPhoto}
      hidden={viewedKey === client.id}
      copyHidden={copyHidden}
    />
  );

  return (
    <section className="py-24 bg-[#f8f9fa] border-b border-neutral-200/80 overflow-hidden">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 mb-12">
        <h2 className="text-[#111315] font-black text-4xl sm:text-5xl tracking-tight uppercase leading-[1.05]">
          {copy.clients.label}
        </h2>
        <div className="w-8 h-1 bg-[#E5192D] mt-4 rounded-full" />
      </div>

      {showSkeletons ? (
        <div role="status" aria-busy="true" className="max-w-[1440px] mx-auto flex gap-6 px-4 sm:px-8 lg:px-12 overflow-hidden">
          {SKELETON_IDS.map((id) => (
            <div key={id} aria-hidden="true" className="h-[112px] sm:h-[150px] w-[160px] sm:w-[196px] rounded-2xl bg-neutral-200 animate-pulse flex-shrink-0" />
          ))}
        </div>
      ) : (
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 flex flex-col gap-8 sm:gap-10">
          {rows.map((row, r) => (
            <Lane key={r} label={copy.clients.label} items={row} render={renderCard} />
          ))}
        </div>
      )}

      {viewer && <PhotoViewer viewer={viewer} onClose={closePhoto} closeLabel={copy.team.closePhoto} />}
    </section>
  );
};
