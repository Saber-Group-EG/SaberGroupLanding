import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Helmet } from 'react-helmet-async';
import { useTranslation } from '../i18n/hooks/useTranslation';
import {
  getProjects,
  selectAllProjects,
  selectProjectsLoading,
  selectProjectBySlug,
  selectRelatedProjects,
} from '../store/slices/projectsSlice';
import { getAbsoluteImageUrl, SITE_URL } from '../utils/ogMeta';
import { getProxiedCoverUrl } from '../utils/imageProxy';
import { getProjectLayout } from '../components/projectLayouts';
import {
  Camera,
  LoaderCircle,
  ArrowRight,
  ArrowLeft,
  ChevronDown,
  X,
  Play,
  Building2,
  Maximize2,
  Users,
  Send,
  MessageSquare,
  Check,
  MapPin,
  Plus,
  Minus,
} from 'lucide-react';

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.5;
const TAP_ZOOM = 2.5;

/* Pan is a translate percentage inside the scaled box, so (level - 1) / 2 of
   the width per axis is exactly the range needed to reach every edge. */
const panLimitFor = (level) => ((level - MIN_ZOOM) * 100) / 2;

const touchDistance = (touches) =>
  Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);

/* Largest box that keeps the whole photo inside the viewport. */
const fitBoxToViewport = (natural, viewport) => {
  if (!viewport.width || !viewport.height) return { width: 240, height: 300 };
  const maxWidth = Math.max(120, viewport.width - (viewport.width >= 640 ? 32 : 8));
  const maxHeight = Math.max(160, viewport.height - (viewport.height >= 640 ? 144 : 128));
  if (!natural || !natural.width || !natural.height) {
    return { width: Math.min(240, maxWidth), height: Math.min(300, maxHeight) };
  }
  const scale = Math.min(maxWidth / natural.width, maxHeight / natural.height, 1);
  return { width: Math.round(natural.width * scale), height: Math.round(natural.height * scale) };
};

/* Project tags, rendered once per breakpoint: under the media sections on
   desktop, last on the page on mobile. */
const MetaTags = ({ tags, slug }) => (
  <div className="bg-white rounded-[3px] border border-neutral-50 p-0.5 sm:p-1 shadow-2xs">
    <h3 className="text-[4px] sm:text-[4.5px] font-extrabold uppercase tracking-widest text-neutral-200 font-sans-en mb-0.5">Meta tags</h3>
    <div className="flex flex-wrap gap-[1px]">
      {tags.map((tag, i) => (
        <a
          key={i}
          href={`/portfolio/${slug}`}
          className="inline-flex items-center px-[3px] py-px bg-neutral-50 hover:bg-red-50 hover:border-red-300 border border-neutral-50 rounded-full text-[4.5px] sm:text-[5px] font-bold text-neutral-300 hover:text-red-600 transition-all leading-[1.4]"
        >
          {tag}
        </a>
      ))}
    </div>
  </div>
);

const ProjectDetail = () => {
  const { slug, photoIndex, videoIndex, cover } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { t: tFn, isArabic } = useTranslation();
  const dir = isArabic ? 'rtl' : 'ltr';
  const isRtl = dir === 'rtl';

  const t = (key, fallback) => {
    const translated = tFn(`portfolio:${key}`);
    return translated !== `portfolio:${key}` ? translated : fallback;
  };

  const loading = useSelector(selectProjectsLoading);
  const project = useSelector((state) => selectProjectBySlug(state, slug));
  const relatedProjects = useSelector((state) => selectRelatedProjects(state, slug));
  const allProjects = useSelector(selectAllProjects);

  const categoryName = isArabic ? (project?.categoryNameAr || project?.sectorId || '') : (project?.sectorId || '');

  const mediaGroups = project?.mediaGroups || [];
  const renderableGroups = mediaGroups.filter((g) => g.type === 'bulk' || g.type === 'photo' || g.type === 'before_after');
  const videoGroups = mediaGroups.filter((g) => g.type === 'video');

  useEffect(() => {
    dispatch(getProjects());
  }, [dispatch]);

  const [openSectors, setOpenSectors] = useState({});
  const [lightboxPhoto, setLightboxPhoto] = useState(null);
  const [lightboxSectionItems, setLightboxSectionItems] = useState([]);
  const [lightboxGroupIndex, setLightboxGroupIndex] = useState(0);
  const [activeVideoUrl, setActiveVideoUrl] = useState(null);
  const [formSubmitted, setFormSubmitted] = useState(false);
  const [formData, setFormData] = useState({ name: '', phone: '', brand: '', notes: '' });
  const [zoomLevel, setZoomLevel] = useState(MIN_ZOOM);
  const [zoomPosition, setZoomPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const zoomLevelRef = useRef(MIN_ZOOM);
  const zoomPositionRef = useRef({ x: 0, y: 0 });
  const commitZoomRef = useRef(() => {});
  const lightboxStageRef = useRef(null);
  const pinchStartRef = useRef(null);
  const suppressImageClickRef = useRef(false);
  const swipeStartRef = useRef({ x: 0, y: 0, time: 0 });
  const lastZoomTimeRef = useRef(0);
  const [aspectRatios, setAspectRatios] = useState({});

  const getAspectClass = (url) => {
    const ratio = aspectRatios[url];
    if (!ratio) return 'aspect-[4/5]';
    const { width, height } = ratio;
    if (width === 0 || height === 0) return 'aspect-[4/5]';
    const r = width / height;
    return r < 0.65 ? 'aspect-[9/16]' : 'aspect-[4/5]';
  };

  const handleMediaLoad = (url, e) => {
    const target = e.target;
    let w = 0;
    let h = 0;
    if (target.tagName === 'IMG') {
      w = target.naturalWidth;
      h = target.naturalHeight;
    } else if (target.tagName === 'VIDEO') {
      w = target.videoWidth;
      h = target.videoHeight;
    }
    if (w > 0 && h > 0) {
      setAspectRatios((prev) => {
        if (prev[url]) return prev;
        return { ...prev, [url]: { width: w, height: h } };
      });
    }
  };

  const toggleSector = (key) => setOpenSectors((prev) => ({ ...prev, [key]: !prev[key] }));

  const sectionRefs = useRef([]);

  const getAllPhotos = () => {
    return renderableGroups
      .filter((group) => group.type !== 'before_after')
      .map((group) => {
        return (group.items || []).filter((item) => !(item.type === 'video' || item.url?.match(/\.(mp4|webm|ogg)$/i)));
      });
  };

  const getAllVideos = () => {
    return renderableGroups
      .filter((group) => group.type !== 'before_after')
      .map((group) => {
        return (group.items || []).filter((item) => item.type === 'video' || item.url?.match(/\.(mp4|webm|ogg)$/i));
      });
  };

  const getFlatPhotoIndex = (groupIdx, itemIdx) => {
    const allGroups = getAllPhotos();
    let flatIndex = 0;
    for (let i = 0; i < groupIdx; i++) flatIndex += allGroups[i].length;
    flatIndex += itemIdx;
    return flatIndex;
  };

  const getPhotoByFlatIndex = (flatIdx) => {
    const allGroups = getAllPhotos();
    let counter = 0;
    for (let g = 0; g < allGroups.length; g++) {
      for (let i = 0; i < allGroups[g].length; i++) {
        if (counter === flatIdx) {
          return { groupIdx: g, itemIdx: i, item: allGroups[g][i], sectionItems: allGroups[g] };
        }
        counter++;
      }
    }
    return null;
  };

  const getVideoByFlatIndex = (flatIdx) => {
    const allGroups = getAllVideos();
    let counter = 0;
    for (let g = 0; g < allGroups.length; g++) {
      for (let i = 0; i < allGroups[g].length; i++) {
        if (counter === flatIdx) {
          return { groupIdx: g, itemIdx: i, item: allGroups[g][i] };
        }
        counter++;
      }
    }
    return null;
  };

  const getCaption = (item, fallback) => {
    const caption = isArabic ? (item.captionAr || item.caption) : item.caption;
    return caption || fallback;
  };

  const commitZoom = (level, origin) => {
    const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(level * 100) / 100));
    zoomLevelRef.current = next;
    setZoomLevel(next);
    if (next <= MIN_ZOOM) {
      zoomPositionRef.current = { x: 0, y: 0 };
      setZoomPosition({ x: 0, y: 0 });
      return;
    }
    const limit = panLimitFor(next);
    const clampAxis = (value) => Math.max(-limit, Math.min(limit, value));
    const base = origin
      ? { x: -origin.x * (next - MIN_ZOOM) * 100, y: -origin.y * (next - MIN_ZOOM) * 100 }
      : zoomPositionRef.current;
    const position = { x: clampAxis(base.x), y: clampAxis(base.y) };
    zoomPositionRef.current = position;
    setZoomPosition(position);
  };

  commitZoomRef.current = commitZoom;

  const resetZoom = () => commitZoom(MIN_ZOOM);
  const zoomIn = () => commitZoom(zoomLevelRef.current + ZOOM_STEP);
  const zoomOut = () => commitZoom(zoomLevelRef.current - ZOOM_STEP);

  /* Tap / click the photo: zoom in on that point, or zoom back out. */
  const handleImageClick = (e) => {
    e.stopPropagation();
    if (suppressImageClickRef.current) {
      suppressImageClickRef.current = false;
      return;
    }
    if (zoomLevelRef.current > MIN_ZOOM) {
      resetZoom();
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    commitZoom(TAP_ZOOM, {
      x: (e.clientX - rect.left) / rect.width - 0.5,
      y: (e.clientY - rect.top) / rect.height - 0.5,
    });
  };

  /* Drag to pan while zoomed. */
  const handlePanStart = (e) => {
    suppressImageClickRef.current = false;
    if (zoomLevelRef.current <= MIN_ZOOM) return;
    if (e.pointerType === 'touch' && pinchStartRef.current) return;
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const start = {
      clientX: e.clientX,
      clientY: e.clientY,
      position: { ...zoomPositionRef.current },
      width: rect.width / zoomLevelRef.current,
      height: rect.height / zoomLevelRef.current,
      moved: false,
    };
    setIsDragging(true);

    const onMove = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      const dx = ev.clientX - start.clientX;
      const dy = ev.clientY - start.clientY;
      if (!start.moved && Math.abs(dx) + Math.abs(dy) > 4) {
        start.moved = true;
        suppressImageClickRef.current = true;
      }
      if (!start.moved) return;
      const limit = panLimitFor(zoomLevelRef.current);
      const position = {
        x: Math.max(-limit, Math.min(limit, start.position.x + (dx / start.width) * 100)),
        y: Math.max(-limit, Math.min(limit, start.position.y + (dy / start.height) * 100)),
      };
      zoomPositionRef.current = position;
      setZoomPosition(position);
    };

    const onUp = () => {
      setIsDragging(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handleLightboxSwipeStart = (e) => {
    if (zoomLevelRef.current > MIN_ZOOM || e.touches.length !== 1) {
      swipeStartRef.current = { x: 0, y: 0, time: 0 };
      suppressImageClickRef.current = e.touches.length > 1;
      return;
    }
    suppressImageClickRef.current = false;
    swipeStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, time: Date.now() };
  };

  const handleLightboxSwipeEnd = (e) => {
    const swipe = swipeStartRef.current;
    swipeStartRef.current = { x: 0, y: 0, time: 0 };
    if (zoomLevelRef.current > MIN_ZOOM || swipe.time === 0 || e.changedTouches.length !== 1) return;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - swipe.x;
    const dy = touch.clientY - swipe.y;
    const dt = Date.now() - swipe.time;
    /* A finger that travelled is a drag, not a tap, even if it did not navigate. */
    if (Math.abs(dx) + Math.abs(dy) > 12) suppressImageClickRef.current = true;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5 && dt < 400) {
      if (dx > 0) {
        isRtl ? handleNextLightbox() : handlePrevLightbox();
      } else {
        isRtl ? handlePrevLightbox() : handleNextLightbox();
      }
    }
  };

  const totalLightboxPhotos = lightboxPhoto?.totalPhotos || lightboxSectionItems.length;
  const currentFlatIndex = (lightboxPhoto?.flatIndex ?? lightboxPhoto?.index ?? 0) + 1;

  useEffect(() => {
    sectionRefs.current = sectionRefs.current.slice(0, renderableGroups.length);
  }, [renderableGroups.length]);

  useEffect(() => {
    if (renderableGroups.length === 0) return;
    setOpenSectors((prev) => {
      const next = { ...prev };
      renderableGroups.forEach((_, i) => {
        const key = `group_${i}`;
        if (!(key in next)) next[key] = true;
      });
      return next;
    });
    setLightboxPhoto(null);
    setActiveVideoUrl(null);
    setFormSubmitted(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [slug, renderableGroups.length]);

  useEffect(() => {
    if (!lightboxPhoto) return;
    const handleKeyDown = (e) => {
      if (e.key === 'ArrowRight') { isRtl ? handlePrevLightbox() : handleNextLightbox(); }
      else if (e.key === 'ArrowLeft') { isRtl ? handleNextLightbox() : handlePrevLightbox(); }
      else if (e.key === 'Escape') { setLightboxPhoto(null); commitZoomRef.current(MIN_ZOOM); navigate(`/portfolio/${slug}`, { replace: true }); }
      else if (e.key === '+' || e.key === '=') { e.preventDefault(); commitZoomRef.current(zoomLevelRef.current + ZOOM_STEP); }
      else if (e.key === '-') { e.preventDefault(); commitZoomRef.current(zoomLevelRef.current - ZOOM_STEP); }
      else if (e.key === '0') { commitZoomRef.current(MIN_ZOOM); }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxPhoto, isRtl]);

  useEffect(() => {
    if (!project) return;
    if (cover !== undefined && cover !== null) {
      setLightboxSectionItems([{ url: project.mainCover, caption: isArabic ? project.titleAr : project.titleEn }]);
      setLightboxPhoto({ url: project.mainCover, title: isArabic ? project.titleAr : project.titleEn, index: 0, flatIndex: 0, totalPhotos: 1 });
    } else if (photoIndex !== undefined && photoIndex !== null) {
      const idx = parseInt(photoIndex, 10);
      if (!isNaN(idx)) {
        const found = getPhotoByFlatIndex(idx);
        if (found) {
          const totalPhotos = getAllPhotos().reduce((sum, g) => sum + g.length, 0);
          setLightboxGroupIndex(found.groupIdx);
          setLightboxSectionItems(found.sectionItems);
          setLightboxPhoto({
            url: found.item.url,
            title: getCaption(found.item, isArabic ? `لقطة #${idx + 1}` : `Photo #${idx + 1}`),
            index: found.itemIdx,
            flatIndex: idx,
            totalPhotos,
          });
        }
      }
    } else if (videoIndex !== undefined && videoIndex !== null) {
      const idx = parseInt(videoIndex, 10);
      if (!isNaN(idx)) {
        const found = getVideoByFlatIndex(idx);
        if (found) {
          setActiveVideoUrl(found.item.url);
        }
      }
    }
  }, [project, photoIndex, videoIndex]);

  /* Gestures that browsers only honour on non-passive listeners: wheel zoom and
     two-finger pinch. Both are bound to the lightbox root so they also work
     when the pointer is on the backdrop. */
  useEffect(() => {
    const stage = lightboxStageRef.current;
    if (!stage || !lightboxPhoto) return;

    const onWheel = (e) => {
      e.preventDefault();
      const now = Date.now();
      if (now - lastZoomTimeRef.current < 110) return;
      lastZoomTimeRef.current = now;
      commitZoomRef.current(zoomLevelRef.current + (e.deltaY > 0 ? -ZOOM_STEP : ZOOM_STEP));
    };

    const onTouchStart = (e) => {
      if (e.touches.length !== 2) return;
      e.preventDefault();
      suppressImageClickRef.current = true;
      pinchStartRef.current = { distance: touchDistance(e.touches), level: zoomLevelRef.current };
    };

    const onTouchMove = (e) => {
      const pinch = pinchStartRef.current;
      if (e.touches.length !== 2 || !pinch || pinch.distance <= 0) return;
      e.preventDefault();
      commitZoomRef.current(pinch.level * (touchDistance(e.touches) / pinch.distance));
    };

    const onTouchEnd = (e) => {
      if (e.touches.length < 2) pinchStartRef.current = null;
    };

    stage.addEventListener('wheel', onWheel, { passive: false });
    stage.addEventListener('touchstart', onTouchStart, { passive: false });
    stage.addEventListener('touchmove', onTouchMove, { passive: false });
    stage.addEventListener('touchend', onTouchEnd);
    stage.addEventListener('touchcancel', onTouchEnd);
    return () => {
      stage.removeEventListener('wheel', onWheel);
      stage.removeEventListener('touchstart', onTouchStart);
      stage.removeEventListener('touchmove', onTouchMove);
      stage.removeEventListener('touchend', onTouchEnd);
      stage.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [lightboxPhoto]);

  /* Keep the page behind the lightbox from scrolling while it is open. */
  useEffect(() => {
    if (!lightboxPhoto) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [lightboxPhoto]);

  if (loading && !project) {
    return (
      <div className="bg-white min-h-screen flex items-center justify-center font-sans pt-24">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 border-4 border-neutral-200 border-t-red-600 rounded-full animate-spin mx-auto" />
          <h2 className="text-lg font-bold text-neutral-800">{t('loadingProject', 'Loading project...')}</h2>
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="bg-white min-h-screen flex items-center justify-center font-sans pt-24">
        <div className="text-center space-y-4">
          <Camera className="w-12 h-12 text-neutral-300 mx-auto" />
          <h2 className="text-lg font-bold text-neutral-800">{t('projectNotFound', 'Project not found')}</h2>
          <button onClick={() => navigate('/portfolio')} className="px-4 py-2 bg-red-600 text-white text-sm font-bold rounded-[3px] cursor-pointer hover:bg-red-700">
            {t('backToPortfolio', 'Back to Portfolio')}
          </button>
        </div>
      </div>
    );
  }



  let sectionCounter = 0;
  const nextSectionNum = () => { sectionCounter += 1; return String(sectionCounter).padStart(2, '0'); };

  const creditsList = (project.cast?.length > 0 ? project.cast : []).filter((c) => Array.isArray(c.name) ? c.name.length > 0 : !!c.name);

  const scrollToSection = (index) => {
    if (sectionRefs.current[index]) {
      const element = sectionRefs.current[index];
      const offset = 120;
      const elementPosition = element.getBoundingClientRect().top + window.pageYOffset;
      window.scrollTo({ top: elementPosition - offset, behavior: 'smooth' });
    }
  };

  const handleNextLightbox = (e) => {
    e?.stopPropagation();
    resetZoom();
    const allGroups = getAllPhotos();
    if (allGroups.length === 0) return;
    let groupIdx = lightboxGroupIndex;
    let photoIdx = lightboxPhoto.index;
    const currentGroup = allGroups[groupIdx];
    if (photoIdx < currentGroup.length - 1) {
      photoIdx += 1;
    } else {
      groupIdx = (groupIdx + 1) % allGroups.length;
      photoIdx = 0;
    }
    const item = allGroups[groupIdx][photoIdx];
    const totalPhotos = allGroups.reduce((sum, g) => sum + g.length, 0);
    let flatIndex = 0;
    for (let i = 0; i < groupIdx; i++) flatIndex += allGroups[i].length;
    flatIndex += photoIdx;
    setLightboxGroupIndex(groupIdx);
    setLightboxSectionItems(allGroups[groupIdx]);
    setLightboxPhoto({ url: item.url, title: getCaption(item, isArabic ? `لقطة #${flatIndex + 1}` : `Photo #${flatIndex + 1}`), index: photoIdx, flatIndex, totalPhotos });
    navigate(`/portfolio/${slug}/photo/${flatIndex}`, { replace: true });
  };

  const handlePrevLightbox = (e) => {
    e?.stopPropagation();
    resetZoom();
    const allGroups = getAllPhotos();
    if (allGroups.length === 0) return;
    let groupIdx = lightboxGroupIndex;
    let photoIdx = lightboxPhoto.index;
    if (photoIdx > 0) {
      photoIdx -= 1;
    } else {
      groupIdx = (groupIdx - 1 + allGroups.length) % allGroups.length;
      photoIdx = allGroups[groupIdx].length - 1;
    }
    const item = allGroups[groupIdx][photoIdx];
    const totalPhotos = allGroups.reduce((sum, g) => sum + g.length, 0);
    let flatIndex = 0;
    for (let i = 0; i < groupIdx; i++) flatIndex += allGroups[i].length;
    flatIndex += photoIdx;
    setLightboxGroupIndex(groupIdx);
    setLightboxSectionItems(allGroups[groupIdx]);
    setLightboxPhoto({ url: item.url, title: getCaption(item, isArabic ? `لقطة #${flatIndex + 1}` : `Photo #${flatIndex + 1}`), index: photoIdx, flatIndex, totalPhotos });
    navigate(`/portfolio/${slug}/photo/${flatIndex}`, { replace: true });
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    setFormSubmitted(true);
  };

  const projectName = isArabic ? project.titleAr : project.titleEn;
  const projectDesc = isArabic ? project.descriptionAr : project.descriptionEn;
  const coverUrl = getAbsoluteImageUrl(project.mainCover);
  const pageUrl = `${SITE_URL}/portfolio/${slug}`;

  let ogImageUrl = coverUrl;
  let ogTitle = `${projectName} | Saber Group`;
  let ogDescription = projectDesc || projectName;
  let ogUrl = pageUrl;

  if (cover !== undefined && cover !== null) {
    ogUrl = `${SITE_URL}/portfolio/${slug}/cover`;
  } else if (photoIndex !== undefined && photoIndex !== null && lightboxPhoto) {
    ogImageUrl = getAbsoluteImageUrl(lightboxPhoto.url);
    const photoCaption = lightboxPhoto.title || projectName;
    ogTitle = `${photoCaption} | ${projectName} | Saber Group`;
    ogDescription = `${photoCaption} - ${projectName}`;
    ogUrl = `${SITE_URL}/portfolio/${slug}/photo/${photoIndex}`;
  } else if (videoIndex !== undefined && videoIndex !== null && activeVideoUrl) {
    const found = getVideoByFlatIndex(parseInt(videoIndex, 10));
    if (found) {
      ogImageUrl = getAbsoluteImageUrl(found.item.thumbnail || found.item.url);
      const videoCaption = getCaption(found.item, projectName);
      ogTitle = `${videoCaption} | ${projectName} | Saber Group`;
      ogDescription = `${videoCaption} - ${projectName}`;
      ogUrl = `${SITE_URL}/portfolio/${slug}/video/${videoIndex}`;
    }
  }

  // Numbered layouts picked in the dashboard; no number (or an unknown one) keeps this default page
  const CustomLayout = getProjectLayout(project.internalLayout);
  if (CustomLayout) {
    return (
      <>
        <Helmet>
          <title>{ogTitle}</title>
          <meta name="description" content={ogDescription} />
          <link rel="canonical" href={ogUrl} />
          <meta property="og:type" content="article" />
          <meta property="og:title" content={ogTitle} />
          <meta property="og:description" content={ogDescription} />
          <meta property="og:image" content={ogImageUrl} />
          <meta property="og:url" content={ogUrl} />
          <meta name="twitter:card" content="summary_large_image" />
        </Helmet>
        <CustomLayout project={project} relatedProjects={relatedProjects} isArabic={isArabic} t={t} />
      </>
    );
  }

  return (
    <div className="w-full bg-white text-neutral-900 animate-fade-in pb-20 font-sans safe-area-inset">
      <Helmet>
        <title>{ogTitle}</title>
        <meta name="description" content={ogDescription} />
        <link rel="canonical" href={ogUrl} />
        <meta property="og:type" content="article" />
        <meta property="og:title" content={ogTitle} />
        <meta property="og:description" content={ogDescription} />
        <meta property="og:image" content={ogImageUrl} />
        <meta property="og:url" content={ogUrl} />
        <meta property="og:site_name" content="Saber Group" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={ogTitle} />
        <meta name="twitter:description" content={ogDescription} />
        <meta name="twitter:image" content={ogImageUrl} />
      </Helmet>
      {/* BREADCRUMB */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 sm:pt-28 pb-4">
        <div className="flex items-center gap-4 text-xs sm:text-sm font-medium">
          <button onClick={() => navigate('/portfolio')} className="flex items-center gap-2 font-bold text-neutral-950 hover:text-red-600 transition-colors cursor-pointer group min-h-[44px] touch-action-manipulation">
            {isRtl ? <ArrowRight className="w-4 h-4 text-red-600 transition-transform group-hover:translate-x-1" /> : <ArrowLeft className="w-4 h-4 text-red-600 transition-transform group-hover:-translate-x-1" />}
            <span>{t('backToPortfolio', 'Back to Portfolio')}</span>
          </button>
          <span className="w-[1px] h-4 bg-neutral-300" />
          <div className="flex items-center gap-2 text-neutral-400 overflow-hidden">
            <span className="hover:text-neutral-700 cursor-pointer" onClick={() => navigate('/portfolio')}>{t('portfolioLabel', 'Portfolio')}</span>
            <span>/</span>
            <span className="text-neutral-950 font-bold truncate max-w-xs sm:max-w-md">{isArabic ? project.titleAr : project.titleEn}</span>
          </div>
        </div>
      </div>

      {/* HERO SHOWCASE */}
      <div className="max-w-7xl mx-auto sm:px-6 lg:px-8 pt-4 pb-10 sm:pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex">
            <div onClick={() => { setLightboxSectionItems([{ url: project.mainCover, caption: isArabic ? project.titleAr : project.titleEn }]); setLightboxPhoto({ url: project.mainCover, title: isArabic ? project.titleAr : project.titleEn, index: 0, flatIndex: 0, totalPhotos: 1 }); navigate(`/portfolio/${slug}/cover`, { replace: true }); }} className="relative w-full aspect-[4/5] self-start overflow-hidden bg-neutral-950 border-y sm:border sm:border-neutral-200 cursor-pointer group shadow-2xs touch-action-manipulation active:scale-[0.98] transition-transform duration-150">
              <img src={project.mainCover} alt={isArabic ? project.titleAr : project.titleEn} loading="lazy" decoding="async" className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-700" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent sm:bg-neutral-950/40 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity" />
              <div className="absolute bottom-3 left-3 sm:bottom-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity flex items-center text-white">
                <span className="bg-black/70 sm:bg-neutral-950/80 backdrop-blur-sm text-[10px] sm:text-xs font-bold px-3 py-1.5 rounded-full sm:rounded-[2px] border border-white/20 flex items-center gap-1.5">
                  <Maximize2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-red-500" />
                  <span className="hidden sm:inline">{t('viewFullSize', 'View Full Screen')}</span>
                  <span className="sm:hidden">{t('tapToView', 'Tap to view')}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-between space-y-5 sm:space-y-6 px-4 sm:px-0">
            <div className="flex items-center justify-between gap-2 flex-wrap sm:flex-nowrap">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-red-600 inline-block shrink-0" />
                <span className="text-[10.5px] sm:text-xs font-black tracking-wider uppercase text-neutral-950 font-sans-en truncate">
                  {isArabic ? (project.categoryNameAr || project.sectorId || t('foodStylingCommercial', 'FOOD STYLING / COMMERCIAL CAMPAIGN')) : (project.sectorId || t('foodStylingCommercial', 'FOOD STYLING / COMMERCIAL CAMPAIGN'))}
                </span>
              </div>
              {/* <div className="text-[9.5px] sm:text-[11px] font-bold tracking-widest uppercase text-neutral-700 px-2 py-0.5 border border-neutral-300 rounded-[2px] font-sans-en shrink-0">{t('productionArchive', 'PRODUCTION ARCHIVE / 2026')}</div> */}
            </div>

            <div>
              <h1 className="text-xl sm:text-3xl lg:text-[34px] xl:text-[38px] font-black uppercase text-neutral-950 tracking-tight leading-[1.18] font-sans-en">
                {isArabic ? project.titleAr : project.titleEn}
              </h1>
              <div className="w-12 sm:w-14 h-[3px] bg-red-600 mt-3 mb-3" />
              <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed max-w-2xl font-normal">
                {isArabic ? project.descriptionAr : project.descriptionEn}
              </p>
              {(project.services || []).length > 0 && (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-3">
                  {(isArabic ? (project.servicesAr || project.services) : project.services).map((service, i) => (
                    <React.Fragment key={i}>
                      <span className="text-[11px] sm:text-xs font-bold text-neutral-700">{service}</span>
                      {i < (isArabic ? (project.servicesAr || project.services) : project.services).length - 1 && <span className="text-neutral-300">|</span>}
                    </React.Fragment>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-6 pt-4 sm:pt-5 border-t border-neutral-200">
              {(isArabic ? project.locationAr : project.locationEn) && (
                <div className="space-y-0.5 sm:space-y-1">
                  <span className="text-[9.5px] sm:text-[10px] font-extrabold uppercase tracking-widest text-neutral-400 font-sans-en block">{t('location', 'LOCATION')}</span>
                  <div className="flex items-center gap-1 text-[11px] sm:text-[12px] font-extrabold text-neutral-950 leading-snug">
                    <MapPin className="w-3 h-3 shrink-0 text-neutral-500" />
                    <span>{isArabic ? project.locationAr : project.locationEn}</span>
                  </div>
                </div>
              )}
              {project.shootedAt && (
                <div className="space-y-0.5 sm:space-y-1">
                  <span className="text-[9.5px] sm:text-[10px] font-extrabold uppercase tracking-widest text-neutral-400 font-sans-en block">{t('date', 'DATE')}</span>
                  <div className="text-xs sm:text-[13px] font-extrabold text-neutral-950 leading-snug">
                    {new Date(project.shootedAt).toLocaleDateString(isArabic ? 'ar-EG' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' })}
                  </div>
                </div>
              )}
              <div className="space-y-0.5 sm:space-y-1">
                <span className="text-[9.5px] sm:text-[10px] font-extrabold uppercase tracking-widest text-neutral-400 font-sans-en block">{t('sectordetails', 'SECTOR')}</span>
                <div className="text-xs sm:text-[13px] font-extrabold text-neutral-950 leading-snug">
                  {categoryName || t('restaurants', 'Restaurants & Culinary')}
                </div>
              </div>
              {/* SUB SECTORS */}
              {(project.subcategories || []).length > 0 && (
                <div className="space-y-0.5 sm:space-y-1">
                  <span className="text-[9.5px] sm:text-[10px] font-extrabold uppercase tracking-widest text-neutral-400 font-sans-en block">{t('subSectors', 'SUB SECTORS')}</span>
                  <div className="space-y-0.5 text-xs sm:text-[13px] font-extrabold text-neutral-950 leading-snug">
                    {project.subcategories.map((sub, i) => {
                      const name = typeof sub === 'string'
                        ? (allProjects.find((p) => p.id === sub) ? (isArabic ? allProjects.find((p) => p.id === sub).titleAr : allProjects.find((p) => p.id === sub).titleEn) : sub)
                        : (isArabic ? sub.name?.ar : sub.name?.en) || sub.name?.en || sub.name?.ar || sub._id || '';
                      return <div key={i}>{name}</div>;
                    })}
                  </div>
                </div>
              )}
              {/* COMPANIES */}
              {(project.companies || []).length > 0 && (
                <div className="space-y-0.5 sm:space-y-1">
                  <span className="text-[9.5px] sm:text-[10px] font-extrabold uppercase tracking-widest text-neutral-400 font-sans-en block">{t('companies', 'COMPANIES')}</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(project.companies || [])
                      .filter((comp) => !comp.isHidden)
                      .map((comp, i) => (
                        <div key={i} className="group flex items-center gap-1.5 px-2.5 py-1 bg-neutral-50 hover:bg-neutral-100 border border-neutral-100 hover:border-neutral-200 rounded-[3px] transition-all cursor-default">
                          {comp.logo && (
                            <img
                              src={comp.logo}
                              alt=""
                              className="w-4 h-4 sm:w-5 sm:h-5 rounded object-contain opacity-80 group-hover:opacity-100 transition-opacity"
                              loading="lazy"
                            />
                          )}
                          <div className="flex flex-col min-w-0">
                            <span className="text-[10px] sm:text-[11px] font-semibold text-neutral-950 truncate">
                              {isArabic ? comp.nameAr : comp.nameEn}
                            </span>
                            {((isArabic && comp.fieldAr) || comp.field) && (
                              <span className="text-[8px] sm:text-[9px] font-medium text-neutral-500 truncate">
                                {(isArabic && comp.fieldAr) || comp.field}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 pt-4 sm:pt-6 border-t border-neutral-200">
              {project.photosCount > 0 && (
                <div className="text-center sm:text-left pr-2 sm:pr-4">
                  <div className="text-lg sm:text-3xl lg:text-4xl font-black text-neutral-950 tracking-tight">{project.photosCount}</div>
                  <div className="text-[9px] sm:text-[11px] font-extrabold uppercase tracking-wider text-neutral-500 font-sans-en mt-0.5 sm:mt-1">{t('photosCount', 'PHOTOS')}</div>
                </div>
              )}
              {project.videosCount > 0 && (
                <div className="text-center sm:text-left px-2 sm:px-4 border-x border-neutral-200">
                  <div className="text-lg sm:text-3xl lg:text-4xl font-black text-neutral-950 tracking-tight">{String(project.videosCount).padStart(2, '0')}</div>
                  <div className="text-[9px] sm:text-[11px] font-extrabold uppercase tracking-wider text-neutral-500 font-sans-en mt-0.5 sm:mt-1">{t('videosCount', 'VIDEOS')}</div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* MEDIA SECTORS */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 border-t border-neutral-200 pt-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-6 order-1 lg:order-1">
            {/* Dynamic Photo/Video Groups */}
            {renderableGroups.map((group, groupIdx) => {
              const num = nextSectionNum();
              const isBeforeAfter = group.type === 'before_after';
              const items = isBeforeAfter ? (group.items || []) : (group.items || []);
              const allVideos = !isBeforeAfter && items.every((item) => item.type === 'video' || item.url?.match(/\.(mp4|webm|ogg)$/i));
              const filteredGroups = renderableGroups;
              const totalSections = filteredGroups.length;
              return (
                <div key={groupIdx} ref={(el) => { sectionRefs.current[groupIdx] = el; }}>
                  <SectorAccordion number={num} title={isArabic ? group.titleAr || `المجموعة ${groupIdx + 1}` : group.title || `Group ${groupIdx + 1}`} description={isArabic ? group.descriptionAr : group.descriptionEn} count={isBeforeAfter ? 2 : items.length} countLabel={isBeforeAfter ? t('photosLabel', 'PHOTOS') : allVideos ? t('reelsLabel', 'VIDEOS') : t('photosLabel', 'PHOTOS')} currentSection={groupIdx + 1} totalSections={totalSections} onPrev={() => scrollToSection(groupIdx - 1)} onNext={() => scrollToSection(groupIdx + 1)} hasPrev={groupIdx > 0} hasNext={groupIdx < totalSections - 1} isOpen={!!openSectors[`group_${groupIdx}`]} onToggle={() => setOpenSectors((prev) => ({ ...prev, [`group_${groupIdx}`]: !prev[`group_${groupIdx}`] }))}>
                  {isBeforeAfter ? (
                    <BeforeAfterSlider
                      beforeImage={group.before?.url}
                      afterImage={group.after?.url}
                      beforeLabel={group.before?.caption}
                      afterLabel={group.after?.caption}
                      isArabic={isArabic}
                    />
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5 sm:gap-3">
                      {items.map((item, idx) => {
                        const isVideo = item.type === 'video' || item.url?.match(/\.(mp4|webm|ogg)$/i);
                        return (
                          <div key={idx} onClick={() => { if (isVideo) { const videoItems = items.filter(i => i.type === 'video' || i.url?.match(/\.(mp4|webm|ogg)$/i)); const videoFlatIdx = getAllVideos().reduce((sum, g) => sum + g.length, 0); let vIdx = 0; for (let i = 0; i < groupIdx; i++) vIdx += getAllVideos()[i].length; const itemVideoIdx = videoItems.indexOf(item); vIdx += (itemVideoIdx >= 0 ? itemVideoIdx : 0); setActiveVideoUrl(item.url); navigate(`/portfolio/${slug}/video/${vIdx}`, { replace: true }); } else { const photoItems = items.filter(i => !(i.type === 'video' || i.url?.match(/\.(mp4|webm|ogg)$/i))); const photoIdx = photoItems.indexOf(item); setLightboxGroupIndex(groupIdx); setLightboxSectionItems(photoItems); const totalPhotos = getAllPhotos().reduce((sum, g) => sum + g.length, 0); let flatIndex = 0; for (let i = 0; i < groupIdx; i++) flatIndex += getAllPhotos()[i].length; flatIndex += (photoIdx >= 0 ? photoIdx : 0); setLightboxPhoto({ url: item.url, title: getCaption(item, isArabic ? `لقطة #${flatIndex + 1}` : `Photo #${flatIndex + 1}`), index: photoIdx >= 0 ? photoIdx : 0, flatIndex, totalPhotos }); navigate(`/portfolio/${slug}/photo/${flatIndex}`, { replace: true }); } }} className={`group relative bg-neutral-950 rounded-[2px] overflow-hidden border border-neutral-200 hover:border-red-500 transition-all cursor-pointer ${getAspectClass(item.url)} shadow-2xs touch-action-manipulation`}>
                            {isVideo ? (
                              <>
                                <video src={item.url} muted loop playsInline poster={item.thumbnail} onLoadedMetadata={(e) => handleMediaLoad(item.url, e)} className="w-full h-full object-cover" />
                                <div className="absolute inset-0 flex items-center justify-center">
                                  <div className="w-10 h-10 sm:w-12 sm:h-12 bg-black/60 backdrop-blur-sm rounded-full flex items-center justify-center border border-white/20 shadow-lg">
                                    <Play className="w-4 h-4 sm:w-5 sm:h-5 text-white ml-0.5" fill="white" />
                                  </div>
                                </div>
                              </>
                            ) : (
                              <GridPhoto item={item} onMediaLoad={(e) => handleMediaLoad(item.url, e)} />
                            )}
                            <div className="absolute inset-0 bg-neutral-950/80 opacity-0 sm:group-hover:opacity-100 transition-opacity p-2.5 flex flex-col justify-end text-white text-right">
                              <span className="text-[11px] font-bold leading-tight line-clamp-2">{isArabic ? (item.captionAr || item.caption) : item.caption}</span>
                              <span className="text-[9px] text-red-400 font-bold mt-1 flex items-center gap-1">
                                {isVideo ? <><Play className="w-2.5 h-2.5" />{t('playVideo', 'Play video')}</> : <><Maximize2 className="w-2.5 h-2.5" />{t('viewFullSize', 'View full size')}</>}
                              </span>
                            </div>
                            <div className="absolute top-1.5 left-1.5 bg-black/70 text-white text-[9px] font-bold px-1.5 py-0.2 rounded-[2px]">#{idx + 1}</div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </SectorAccordion>
                </div>
              );
            })}

            {/* META TAGS (desktop: under the media sections) */}
            {(project.tags || []).length > 0 && (
              <div className="hidden lg:block">
                <MetaTags tags={project.tags} slug={slug} />
              </div>
            )}
          </div>

          {/* SIDEBAR */}
          <div className="lg:col-span-4 flex flex-col gap-6 lg:sticky lg:top-20 order-2 lg:order-2">
            {/* Inquiry Form */}
            <div className="order-2 lg:order-1 bg-white rounded-[3px] border border-neutral-200 p-5 space-y-4 shadow-2xs">
              <div className="flex items-center gap-3 border-b border-neutral-100 pb-3">
                <div className="w-8 h-8 rounded-[2px] bg-red-600 text-white flex items-center justify-center font-bold shrink-0"><MessageSquare className="w-4 h-4" /></div>
                <div>
                  <h3 className="text-xs sm:text-sm font-extrabold text-neutral-950">{t('requestSimilarShoot', 'Request a Similar Shoot')}</h3>
                  <p className="text-[10.5px] text-neutral-500 font-medium">{t('requestDescription', 'Enter details to get an instant tailored quote')}</p>
                </div>
              </div>
              {formSubmitted ? (
                <div className="bg-emerald-50 border border-emerald-200 rounded-[2px] p-4 text-center space-y-2 animate-fade-in">
                  <div className="w-8 h-8 bg-emerald-600 text-white rounded-full flex items-center justify-center mx-auto shadow-xs"><Check className="w-4 h-4" /></div>
                  <h4 className="text-xs font-extrabold text-emerald-900">{t('requestSuccess', 'Request Received Successfully!')}</h4>
                  <p className="text-[11px] text-emerald-700">{t('requestSuccessDesc', 'Our production team will contact you shortly.')}</p>
                </div>
              ) : (
                <form onSubmit={handleFormSubmit} className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-neutral-700 mb-1">{t('nameBrand', 'Name / Brand Name *')}</label>
                    <input type="text" required placeholder={t('namePlaceholder', 'e.g. My Restaurant Brand')} value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="w-full bg-neutral-50 border border-neutral-200 rounded-[2px] px-3 py-3 sm:py-2 text-xs font-medium text-neutral-900 focus:outline-none focus:ring-1 focus:ring-red-500 focus:bg-white" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-neutral-700 mb-1">{t('phone', 'Phone / WhatsApp *')}</label>
                    <input type="tel" required placeholder="010xxxxxxx" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} className="w-full bg-neutral-50 border border-neutral-200 rounded-[2px] px-3 py-3 sm:py-2 text-xs font-medium text-neutral-900 focus:outline-none focus:ring-1 focus:ring-red-500 focus:bg-white" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-neutral-700 mb-1">{t('notes', 'Shooting Notes / Preferences')}</label>
                    <textarea rows={2} placeholder={t('notesPlaceholder', 'Number of photos, reels needed...')} value={formData.notes} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} className="w-full bg-neutral-50 border border-neutral-200 rounded-[2px] px-3 py-3 sm:py-2 text-xs font-medium text-neutral-900 focus:outline-none focus:ring-1 focus:ring-red-500 focus:bg-white resize-none" />
                  </div>
                  <button type="submit" className="w-full py-3 sm:py-2.5 bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-extrabold text-xs rounded-[2px] transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer touch-action-manipulation min-h-[44px]">
                    <Send className="w-3.5 h-3.5" />
                    <span>{t('submitRequest', 'Submit Shooting Request')}</span>
                  </button>
                </form>
              )}
            </div>

            {/* Credits */}
            <div className="order-1 lg:order-2 bg-white rounded-[3px] border border-neutral-200 p-4 space-y-3 shadow-2xs">
              <div className="flex items-center gap-2 border-b border-neutral-100 pb-2">
                <Users className="w-3.5 h-3.5 text-red-600" />
                <h3 className="text-xs font-extrabold text-neutral-950">{t('projectCredits', 'Project Credits & Crew')}</h3>
              </div>
              <div className="space-y-2">
                {creditsList.map((cred, idx) => (
                    <div key={idx} className="bg-neutral-50 px-2.5 py-2 rounded-[2px] border border-neutral-100 flex items-center justify-between gap-3 hover:bg-neutral-100/70 transition-colors">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {cred.avatar ? (
                          <img src={cred.avatar} alt={cred.name} className="w-7 h-7 rounded-full object-cover shrink-0 border border-neutral-200 shadow-2xs" loading="lazy" />
                        ) : (
                          <div className="w-7 h-7 rounded-full bg-red-600 text-white flex items-center justify-center shrink-0 text-[10px] font-bold">
                            {(Array.isArray(cred.name) ? cred.name[0] : cred.name)?.charAt(0)?.toUpperCase() || '?'}
                          </div>
                        )}
                        <div className="overflow-hidden">
                          <span className="text-[9.5px] font-bold text-neutral-500 block truncate">{Array.isArray(isArabic ? cred.roleAr : cred.roleEn) ? (isArabic ? cred.roleAr : cred.roleEn).join(', ') : (isArabic ? cred.roleAr : cred.roleEn)}</span>
                          <span className="text-xs font-bold text-neutral-950 block truncate">{Array.isArray(cred.name) ? cred.name.join(', ') : cred.name}</span>
                        </div>
                      </div>
                    </div>
                ))}
              </div>
            </div>

            {/* Related Projects */}
            {relatedProjects.length > 0 && (
              <div className="order-3 lg:order-3 bg-white rounded-[3px] border border-neutral-200 p-4 space-y-3 shadow-2xs">
                <h4 className="text-xs font-extrabold text-neutral-950 flex items-center gap-2"><Building2 className="w-3.5 h-3.5 text-red-600" /><span>{t('moreInSector', 'More in this Sector')}</span></h4>
                <div className="space-y-2">
                  {relatedProjects.slice(0, 3).map((rel) => (
                    <div key={rel.id} onClick={() => navigate(`/portfolio/${rel.slug}`)} className="p-2 rounded-[2px] hover:bg-neutral-50 border border-transparent hover:border-neutral-200 transition-all cursor-pointer flex items-center gap-3">
                      <img src={rel.coverImage} alt="" className="w-11 h-11 rounded-[2px] object-cover shrink-0" />
                      <div className="overflow-hidden">
                        <h5 className="text-xs font-bold text-neutral-950 truncate">{isArabic ? rel.titleAr : rel.titleEn}</h5>
                        <p className="text-[10px] text-neutral-500 truncate mt-0.5">{rel.hideClientName ? rel.tags?.slice(0, 2).join(', ') : (isArabic ? rel.clientNameAr : rel.clientName || rel.tags?.slice(0, 2).join(', '))}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* META TAGS (mobile: last block, under everything) */}
            {(project.tags || []).length > 0 && (
              <div className="lg:hidden order-4">
                <MetaTags tags={project.tags} slug={slug} />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* LIGHTBOX */}
      {lightboxPhoto && (
        <div ref={lightboxStageRef} onClick={() => { setLightboxPhoto(null); resetZoom(); navigate(`/portfolio/${slug}`, { replace: true }); }} className="fixed inset-0 z-60 overflow-hidden bg-black/95 backdrop-blur-xl flex items-center justify-center sm:p-4 select-none safe-area-inset" style={{ touchAction: 'none' }}>
          <button onClick={() => { setLightboxPhoto(null); resetZoom(); navigate(`/portfolio/${slug}`, { replace: true }); }} className="absolute top-3 right-3 sm:top-5 sm:right-5 z-70 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer touch-action-manipulation min-h-[44px] min-w-[44px]"><X className="w-5 h-5 sm:w-6 sm:h-6" /></button>
          <div className="absolute top-3 left-3 sm:top-6 sm:left-6 z-70 bg-neutral-900/90 text-white text-xs font-extrabold px-3 sm:px-4 py-1.5 sm:py-2 rounded-2xl backdrop-blur-md border border-neutral-700 flex items-center gap-2 sm:gap-3 max-w-[calc(100vw-8rem)]">
            <span className="shrink-0">{`${currentFlatIndex}/${totalLightboxPhotos}`}</span>
            <span className="text-neutral-300 max-w-[120px] sm:max-w-xs truncate hidden sm:inline">| {lightboxPhoto.title}</span>
            {zoomLevel > 1 && <span className="text-red-400 shrink-0">{Math.round(zoomLevel * 100)}%</span>}
          </div>
          <button onClick={handlePrevLightbox} className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-70 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer touch-action-manipulation min-h-[44px] min-w-[44px]">
            {isRtl ? <ArrowRight className="w-5 h-5 sm:w-6 sm:h-6" /> : <ArrowLeft className="w-5 h-5 sm:w-6 sm:h-6" />}
          </button>
          <div
            onTouchStart={handleLightboxSwipeStart}
            onTouchEnd={handleLightboxSwipeEnd}
            onClick={(e) => e.stopPropagation()}
            className="relative flex items-center justify-center"
          >
            <LightboxImage
              key={lightboxPhoto.url}
              photo={lightboxPhoto}
              onClick={handleImageClick}
              onPointerDown={handlePanStart}
              style={{
                transform: `translate(${zoomPosition.x}%, ${zoomPosition.y}%) scale(${zoomLevel})`,
                transition: isDragging ? 'none' : 'transform 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94)',
                cursor: zoomLevel > MIN_ZOOM ? (isDragging ? 'grabbing' : 'grab') : 'zoom-in',
              }}
            />
          </div>
          <button onClick={handleNextLightbox} className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-70 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer touch-action-manipulation min-h-[44px] min-w-[44px]">
            {isRtl ? <ArrowLeft className="w-5 h-5 sm:w-6 sm:h-6" /> : <ArrowRight className="w-5 h-5 sm:w-6 sm:h-6" />}
          </button>
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 z-70 flex items-center gap-0.5 rounded-full bg-neutral-900/90 backdrop-blur-md border border-white/15 p-1 shadow-lg"
          >
            <button
              type="button"
              onClick={zoomOut}
              disabled={zoomLevel <= MIN_ZOOM}
              aria-label={t('zoomOut', 'Zoom out')}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-white hover:bg-white/15 disabled:text-white/25 disabled:hover:bg-transparent transition-colors cursor-pointer disabled:cursor-default touch-action-manipulation"
            >
              <Minus className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
            <button
              type="button"
              onClick={resetZoom}
              aria-label={t('resetZoom', 'Reset zoom')}
              className="min-w-[54px] h-9 sm:h-10 px-1.5 rounded-full text-[11px] sm:text-xs font-extrabold text-white tabular-nums hover:bg-white/15 transition-colors cursor-pointer touch-action-manipulation"
            >
              {`${Math.round(zoomLevel * 100)}%`}
            </button>
            <button
              type="button"
              onClick={zoomIn}
              disabled={zoomLevel >= MAX_ZOOM}
              aria-label={t('zoomIn', 'Zoom in')}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-white hover:bg-white/15 disabled:text-white/25 disabled:hover:bg-transparent transition-colors cursor-pointer disabled:cursor-default touch-action-manipulation"
            >
              <Plus className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
        </div>
      )}

      {/* VIDEO MODAL */}
      {activeVideoUrl && (
        <div onClick={() => { setActiveVideoUrl(null); navigate(`/portfolio/${slug}`, { replace: true }); }} className="fixed inset-0 z-60 bg-black/95 backdrop-blur-xl flex items-center justify-center p-4 safe-area-inset">
          <button onClick={() => { setActiveVideoUrl(null); navigate(`/portfolio/${slug}`, { replace: true }); }} className="absolute top-3 right-3 sm:top-5 sm:right-5 z-70 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer touch-action-manipulation min-h-[44px] min-w-[44px]"><X className="w-5 h-5 sm:w-6 sm:h-6" /></button>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm aspect-9/16 max-h-[85vh] bg-black rounded-3xl overflow-hidden shadow-2xl border border-white/10">
            {activeVideoUrl.match(/\.(mp4|webm|ogg)$/i) ? (
              <video src={activeVideoUrl} controls autoPlay className="w-full h-full object-contain" />
            ) : (
              <iframe src={activeVideoUrl} title="Full Screen Video 9:16" className="w-full h-full border-0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
            )}
          </div>
        </div>
      )}
    </div>
  );
};

/* Grid photo: small proxied preview with a per-cell loading spinner.
   Also invisibly preloads the full-quality original (lazy = only near the
   viewport) so the lightbox can show it instantly from cache. */
const GridPhoto = ({ item, onMediaLoad }) => {
  const [loaded, setLoaded] = useState(false);
  return (
    <>
      {!loaded && (
        <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
          <LoaderCircle className="w-6 h-6 text-white/80 animate-spin" aria-hidden="true" />
        </div>
      )}
      <img
        src={getProxiedCoverUrl(item.thumbnail || item.url, { width: 640, quality: 60 })}
        alt={item.caption || ''}
        onLoad={(e) => { setLoaded(true); onMediaLoad(e); }}
        onError={() => setLoaded(true)}
        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        loading="lazy"
        decoding="async"
      />
      <img
        src={item.thumbnail || item.url}
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        className="absolute w-px h-px opacity-0 pointer-events-none -z-10"
      />
    </>
  );
};

/* Lightbox photo: a small proxied preview paints instantly (spinner covers it
   on a cache miss), then the full-quality original crossfades on top once it
   finishes loading — normally already cached by the grid's hidden preload.
   The box is fitted to the viewport, so a photo larger than the screen is
   always shown whole and scaled down instead of being cropped. */
const LightboxImage = ({ photo, style, onClick, onPointerDown }) => {
  const [previewLoaded, setPreviewLoaded] = useState(false);
  const [fullReady, setFullReady] = useState(false);
  const [natural, setNatural] = useState(null);
  const [viewport, setViewport] = useState(() => (
    typeof window === 'undefined' ? { width: 0, height: 0 } : { width: window.innerWidth, height: window.innerHeight }
  ));

  useEffect(() => {
    const readViewport = () => setViewport({ width: window.innerWidth, height: window.innerHeight });
    readViewport();
    window.addEventListener('resize', readViewport);
    window.addEventListener('orientationchange', readViewport);
    return () => {
      window.removeEventListener('resize', readViewport);
      window.removeEventListener('orientationchange', readViewport);
    };
  }, []);

  const box = fitBoxToViewport(natural, viewport);
  const imageClass =
    'absolute inset-0 w-full h-full object-contain rounded-lg sm:rounded-2xl transition-opacity duration-200';

  return (
    <div
      className="relative shrink-0 overflow-hidden rounded-lg sm:rounded-2xl shadow-2xl border border-white/10 select-none"
      style={{
        ...style,
        width: box.width,
        height: box.height,
        transformOrigin: 'center center',
        willChange: 'transform',
      }}
      onClick={onClick}
      onPointerDown={onPointerDown}
    >
      {!previewLoaded && (
        <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
          <LoaderCircle className="w-10 h-10 text-white/70 animate-spin" aria-hidden="true" />
        </div>
      )}
      <img
        src={getProxiedCoverUrl(photo.url, { width: 1600, quality: 70 })}
        alt=""
        aria-hidden="true"
        onLoad={(e) => {
          const { naturalWidth, naturalHeight } = e.currentTarget;
          setPreviewLoaded(true);
          setNatural((prev) => prev || { width: naturalWidth, height: naturalHeight });
        }}
        onError={() => setPreviewLoaded(true)}
        className={`${imageClass} pointer-events-none ${fullReady ? 'opacity-0' : 'opacity-100'}`}
        draggable={false}
      />
      <img
        src={photo.url}
        alt={photo.title}
        className={`${imageClass} z-10 ${fullReady ? 'opacity-100' : 'opacity-0'}`}
        onLoad={(e) => {
          const { naturalWidth, naturalHeight } = e.currentTarget;
          setNatural({ width: naturalWidth, height: naturalHeight });
          setFullReady(true);
        }}
        onError={() => setFullReady(true)}
        draggable={false}
      />
    </div>
  );
};

/* Before / After Comparison Slider */
const BeforeAfterSlider = ({ beforeImage, afterImage, beforeLabel, afterLabel, isArabic }) => {
  const containerRef = useRef(null);
  const beforeClipRef = useRef(null);
  const sliderLineRef = useRef(null);
  const posRef = useRef(50);

  const lblBefore = beforeLabel || (isArabic ? 'قبل' : 'Before');
  const lblAfter = afterLabel || (isArabic ? 'بعد' : 'After');

  const setPosition = (pct) => {
    const clamped = Math.max(0, Math.min(100, pct));
    posRef.current = clamped;
    if (beforeClipRef.current) beforeClipRef.current.style.clipPath = `inset(0 ${100 - clamped}% 0 0)`;
    if (sliderLineRef.current) sliderLineRef.current.style.left = `${clamped}%`;
  };

  const handlePointerDown = (e) => {
    e.preventDefault();
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    setPosition(((e.clientX - rect.left) / rect.width) * 100);

    const onMove = (ev) => {
      ev.preventDefault();
      const r = container.getBoundingClientRect();
      setPosition(((ev.clientX - r.left) / r.width) * 100);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full overflow-hidden rounded-[3px] bg-neutral-950 border border-neutral-200 cursor-ew-resize select-none shadow-2xs touch-action-none"
      onPointerDown={handlePointerDown}
    >
      {/* Spacer image - defines correct container height */}
      {afterImage && (
        <img src={afterImage} alt="" className="w-full h-auto block pointer-events-none" style={{ visibility: 'hidden' }} draggable={false} loading="lazy" />
      )}

      {/* After image */}
      {afterImage && (
        <img src={afterImage} alt={lblAfter} className="absolute top-0 left-0 w-full h-full pointer-events-none" style={{ objectFit: 'cover', objectPosition: 'center' }} draggable={false} loading="lazy" />
      )}

      {/* Before image (clipped via clip-path) */}
      {beforeImage && (
        <img ref={beforeClipRef} src={beforeImage} alt={lblBefore} className="absolute top-0 left-0 w-full h-full pointer-events-none" style={{ objectFit: 'cover', objectPosition: 'center', clipPath: 'inset(0 50% 0 0)' }} draggable={false} loading="lazy" />
      )}

      {/* Slider line */}
      <div ref={sliderLineRef} className="absolute top-0 bottom-0 w-0.5 bg-white shadow-lg z-10 pointer-events-none" style={{ left: '50%', transform: 'translateX(-50%)' }}>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 sm:w-10 sm:h-10 bg-white rounded-full shadow-xl flex items-center justify-center border-2 border-neutral-200">
          <div className="flex items-center gap-0">
            <ArrowLeft className="w-3.5 h-3.5 text-neutral-600" />
            <ArrowRight className="w-3.5 h-3.5 text-neutral-600" />
          </div>
        </div>
      </div>

      {/* Labels */}
      {beforeImage && (
        <div className="absolute top-2 left-2 sm:top-3 sm:left-3 bg-black/70 backdrop-blur-sm text-white text-[9px] sm:text-[11px] font-bold px-2 py-1 sm:px-2.5 sm:py-1 rounded-[2px] z-10 pointer-events-none max-w-[45%] truncate">
          {lblBefore}
        </div>
      )}
      {afterImage && (
        <div className="absolute top-2 right-2 sm:top-3 sm:right-3 bg-black/70 backdrop-blur-sm text-white text-[9px] sm:text-[11px] font-bold px-2 py-1 sm:px-2.5 sm:py-1 rounded-[2px] z-10 pointer-events-none max-w-[45%] truncate">
          {lblAfter}
        </div>
      )}
    </div>
  );
};

/* Sector Accordion Wrapper */
const SectorAccordion = ({ number, title, description, count, countLabel, currentSection, totalSections, onPrev, onNext, hasPrev, hasNext, isOpen, onToggle, children }) => (
  <div className="bg-white rounded-[3px] border border-neutral-200 shadow-2xs overflow-hidden">
    <div role="button" tabIndex={0} onClick={onToggle} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onToggle(); }} className="w-full p-4 sm:p-5 bg-white hover:bg-neutral-50/80 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4 cursor-pointer border-b border-neutral-200 text-left min-h-[56px] touch-action-manipulation">
      <div className="flex items-start sm:items-center gap-3 sm:gap-4">
        <div className="flex items-baseline shrink-0">
          <span className="text-2xl sm:text-3xl font-black text-neutral-950 font-sans-en tracking-tight border-b-2 border-red-600 pb-0.5 leading-none">{number}</span>
          <span className="text-xl sm:text-2xl font-light text-red-600 ml-1.5 sm:ml-2">/</span>
        </div>
        <div className="space-y-0.5">
          <div className="text-[10px] sm:text-[11px] font-black tracking-wider text-red-600 uppercase font-sans-en leading-none">{title}</div>
          {description && <p className="text-[10px] sm:text-[11px] text-neutral-500 leading-relaxed max-w-xl">{description}</p>}
        </div>
      </div>
      <div className="flex items-center justify-between sm:justify-center sm:flex-col sm:items-end gap-2.5 w-full sm:w-auto pt-2.5 sm:pt-0 border-t border-neutral-100 sm:border-t-0 shrink-0">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <span className="text-[9.5px] sm:text-[11px] font-extrabold tracking-wider text-neutral-500 uppercase font-sans-en">{count} {countLabel}</span>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button onClick={(e) => { e.stopPropagation(); if (hasPrev) onPrev(); }} className={`w-8 h-8 sm:w-7 sm:h-7 flex items-center justify-center rounded-[2px] border transition-colors cursor-pointer touch-action-manipulation min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 ${hasPrev ? 'border-neutral-300 bg-white text-neutral-950 hover:bg-neutral-50' : 'border-neutral-200 text-neutral-300 cursor-not-allowed'}`}><ArrowLeft className="w-3.5 h-3.5 sm:w-3.5 sm:h-3.5" /></button>
          <div className="text-[11px] sm:text-xs font-sans-en px-1">
            <span className="font-black text-neutral-950">{String(currentSection).padStart(2, '0')}</span>
            <span className="text-neutral-400 font-medium ml-0.5">/ {String(totalSections).padStart(2, '0')}</span>
          </div>
          <button onClick={(e) => { e.stopPropagation(); if (hasNext) onNext(); }} className={`w-8 h-8 sm:w-7 sm:h-7 flex items-center justify-center rounded-[3px] border transition-colors cursor-pointer touch-action-manipulation min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 ${hasNext ? 'border-neutral-300 bg-white shadow-2xs text-neutral-950 hover:bg-neutral-50' : 'border-neutral-200 text-neutral-300 cursor-not-allowed'}`}><ArrowRight className="w-3.5 h-3.5 sm:w-3.5 sm:h-3.5" /></button>
        </div>
      </div>
    </div>
    {isOpen && <div className="p-3 sm:p-5 bg-white animate-fade-in">{children}</div>}
  </div>
);

export default ProjectDetail;