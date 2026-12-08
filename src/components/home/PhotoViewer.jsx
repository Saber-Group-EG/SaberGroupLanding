import { createPortal } from 'react-dom';

// Photo viewer shared by the team and clients sections: the ring sits at its final size in the
// centre and starts scaled down onto the tapped photo, then animates to rest while the colour
// photo fades in over the grey one. Only transform and opacity animate, so it stays smooth on phones.
const onto = (rect, box) =>
  `translate(${rect.left - box.left}px, ${rect.top - box.top}px) scale(${rect.width / box.size})`;

export const PhotoViewer = ({ viewer, onClose, closeLabel }) => {
  const { item, box, from, phase } = viewer;
  const open = phase === 'open';
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={item.name}
      onClick={onClose}
      className={`fixed inset-0 z-[100] ${open ? 'cursor-pointer' : 'pointer-events-none'}`}
    >
      <div className={`absolute inset-0 bg-[rgba(5,6,8,.95)] transition-opacity duration-[400ms] ${open ? 'opacity-100' : 'opacity-0'}`} />
      <div
        className="fixed rounded-full overflow-hidden origin-top-left will-change-transform shadow-[0_30px_80px_-20px_rgba(0,0,0,.9)]"
        style={{
          left: box.left,
          top: box.top,
          width: box.size,
          height: box.size,
          transform: open ? 'none' : onto(from, box),
          transition: phase === 'start' ? 'none' : 'transform .5s cubic-bezier(.22,.9,.24,1)',
        }}
      >
        <img src={item.photo} alt="" className="absolute inset-0 w-full h-full object-cover object-[50%_25%] grayscale" />
        <img
          src={item.photo}
          alt={item.name}
          className={`absolute inset-0 w-full h-full object-cover object-[50%_25%] transition-opacity duration-[450ms] ${
            open ? 'opacity-100 delay-150' : 'opacity-0'
          }`}
        />
        <div
          className={`absolute inset-0 rounded-full shadow-[inset_0_0_0_3px_#E5192D] transition-opacity duration-300 ${
            open ? 'opacity-100 delay-300' : 'opacity-0'
          }`}
        />
      </div>
      <div
        className={`fixed inset-x-0 text-center px-4 transition-[opacity,transform] duration-300 ${
          open ? 'opacity-100 translate-y-0 delay-[250ms]' : 'opacity-0 translate-y-2.5'
        }`}
        style={{ top: box.top + box.size + 24 }}
      >
        <div className="text-[22px] font-extrabold text-white capitalize">{item.name}</div>
        {item.subtitle && <div className="mt-1.5 text-[13px] font-semibold text-neutral-400 capitalize">{item.subtitle}</div>}
        {item.extra && <div className="mt-2.5">{item.extra}</div>}
        <span className="sr-only">{closeLabel}</span>
      </div>
    </div>,
    document.body,
  );
};
