import { BRAND, BUILTIN_TEMPLATES, buildDesign, designDataFrom, designHeight, DESIGN_W, planVideoScenes, PREVIEW_QUALITY, type InviteProps } from '@cardai/shared';
import type { ComponentType } from 'react';
import { Composition, Still } from 'remotion';
import { COMPOSITIONS } from '../compositions';
import { fixedFrame } from '../components/PreviewMark';
import { InviteCard } from '../InviteCard';
import { InviteVideo } from '../InviteVideo';
import { DesignCard, DesignVideo, planDesignVideo, type DesignRenderProps } from '../design/compositions';
import { sampleInviteProps } from '../sample';
import { SiteVideo, siteVideoFrames, type SiteVideoProps } from '../site-video/SiteVideo';
import { STATUS_VIDEO_SECONDS, StatusVideo, type StatusVideoProps } from '../site-video/StatusVideo';

const defaultProps = sampleInviteProps(BUILTIN_TEMPLATES[0]!);
// Remotion's generic props typing is stricter than our serialisable InviteProps.
const Card = InviteCard as ComponentType<Record<string, unknown>>;
const Video = InviteVideo as ComponentType<Record<string, unknown>>;
const DCard = DesignCard as ComponentType<Record<string, unknown>>;
const DVideo = DesignVideo as ComponentType<Record<string, unknown>>;
// Laid out in fixed 1080x1920 px: scaled as a whole when a preview renders them at half size.
const SVideo = fixedFrame(SiteVideo as ComponentType<Record<string, unknown>>);
const StVideo = fixedFrame(StatusVideo as ComponentType<Record<string, unknown>>);

const siteVideoDefaults: SiteVideoProps = {
  designId: 'rose-seal',
  language: 'en',
  timezone: 'Asia/Kolkata',
  content: { ...defaultProps.content, primaryNames: ['Abhishek', 'Kanika'], headline: 'Wedding Celebration', connector: 'weds', hashtag: '#AbhiWedsKanika' },
  functions: [
    { name: 'Mehendi', startsAt: '2026-12-12T16:00:00+05:30', venueName: 'Rambagh Gardens', dressCode: 'Shades of green' },
    { name: 'Sangeet', startsAt: '2026-12-13T19:00:00+05:30', venueName: 'Rambagh Palace' },
    { name: 'Wedding', startsAt: '2026-12-14T18:00:00+05:30', venueName: 'Rambagh Palace', venueAddress: 'Bhawani Singh Rd, Jaipur' },
  ],
  musicUrl: null,
  watermark: false,
  watermarkText: BRAND.watermarkText,
  link: 'https://example.test/s/abcde',
};

const statusDefaults: StatusVideoProps = {
  designId: 'gulab-bagh',
  language: 'en',
  timezone: 'Asia/Kolkata',
  content: siteVideoDefaults.content,
  target: { name: 'Wedding', startsAt: '2026-12-14T18:00:00+05:30', venueName: 'Rambagh Palace' },
  days: 7,
  photos: [],
  musicUrl: null,
  watermark: false,
  watermarkText: BRAND.watermarkText,
  link: 'noyta.in/ak',
};

const designDefaults: DesignRenderProps = (() => {
  const template = BUILTIN_TEMPLATES.find((t) => t.design) ?? BUILTIN_TEMPLATES[0]!;
  const data = designDataFrom({ content: defaultProps.content, functions: [{ name: 'Wedding', startsAt: '2026-12-14T19:00:00+05:30', venueName: 'Rambagh Palace', venueAddress: 'Jaipur' }], language: 'en', eventType: 'wedding' });
  return { design: buildDesign({ template, data, language: 'en', eventType: 'wedding' }), data, language: 'en', page: 0, watermark: false, watermarkText: BRAND.watermarkText, musicUrl: null, aiClipUrl: null };
})();

export function RemotionRoot() {
  return (
    <>
      <Still id={COMPOSITIONS.card.id} component={Card} width={COMPOSITIONS.card.width} height={COMPOSITIONS.card.height} defaultProps={defaultProps} />
      <Still
        id={COMPOSITIONS.cardPrint.id}
        component={Card}
        width={COMPOSITIONS.cardPrint.width}
        height={COMPOSITIONS.cardPrint.height}
        defaultProps={defaultProps}
      />
      <Composition
        id={COMPOSITIONS.video.id}
        component={Video}
        width={COMPOSITIONS.video.width}
        height={COMPOSITIONS.video.height}
        fps={COMPOSITIONS.video.fps}
        durationInFrames={300}
        defaultProps={defaultProps}
        calculateMetadata={({ props }) => ({
          durationInFrames: planVideoScenes(props as InviteProps, COMPOSITIONS.video.fps).durationInFrames,
        })}
      />
      <Still
        id={COMPOSITIONS.designCard.id}
        component={DCard}
        width={COMPOSITIONS.designCard.width}
        height={COMPOSITIONS.designCard.height}
        defaultProps={designDefaults}
        calculateMetadata={({ props }) => {
          // Card stills take the design's own aspect (story, 5:7 card or square).
          const p = props as unknown as DesignRenderProps;
          const full = { width: COMPOSITIONS.designCard.width, height: Math.round((COMPOSITIONS.designCard.width * designHeight(p.design)) / DESIGN_W) };
          return { ...full, ...previewSize(props, full) };
        }}
      />
      <Still id={COMPOSITIONS.designCardPrint.id} component={DCard} width={COMPOSITIONS.designCardPrint.width} height={COMPOSITIONS.designCardPrint.height} defaultProps={designDefaults} />
      <Composition
        id={COMPOSITIONS.designVideo.id}
        component={DVideo}
        width={COMPOSITIONS.designVideo.width}
        height={COMPOSITIONS.designVideo.height}
        fps={COMPOSITIONS.designVideo.fps}
        durationInFrames={300}
        defaultProps={designDefaults}
        calculateMetadata={({ props }) => {
          const p = props as unknown as DesignRenderProps;
          const fps = videoFps(p, COMPOSITIONS.designVideo.fps);
          return { fps, ...previewSize(p, COMPOSITIONS.designVideo), durationInFrames: planDesignVideo(p.design, fps, Boolean(p.aiClipUrl)).durationInFrames };
        }}
      />
      <Composition
        id={COMPOSITIONS.siteVideo.id}
        component={SVideo}
        width={COMPOSITIONS.siteVideo.width}
        height={COMPOSITIONS.siteVideo.height}
        fps={COMPOSITIONS.siteVideo.fps}
        durationInFrames={900}
        defaultProps={siteVideoDefaults}
        calculateMetadata={({ props }) => {
          const fps = videoFps(props, COMPOSITIONS.siteVideo.fps);
          return { fps, ...previewSize(props, COMPOSITIONS.siteVideo), durationInFrames: siteVideoFrames(props as unknown as SiteVideoProps, fps) };
        }}
      />
      <Composition
        id={COMPOSITIONS.statusVideo.id}
        component={StVideo}
        width={COMPOSITIONS.statusVideo.width}
        height={COMPOSITIONS.statusVideo.height}
        fps={COMPOSITIONS.statusVideo.fps}
        durationInFrames={STATUS_VIDEO_SECONDS * COMPOSITIONS.statusVideo.fps}
        defaultProps={statusDefaults}
        calculateMetadata={({ props }) => {
          const fps = videoFps(props, COMPOSITIONS.statusVideo.fps);
          return { fps, ...previewSize(props, COMPOSITIONS.statusVideo), durationInFrames: STATUS_VIDEO_SECONDS * fps };
        }}
      />
    </>
  );
}

/** In-app previews render at a lower frame rate (half the frames); all animation is timed in seconds. */
function videoFps(props: unknown, full: number): number {
  return (props as { preview?: boolean }).preview ? PREVIEW_QUALITY.fps : full;
}

/**
 * Previews are laid out at half size instead of rendered with Remotion's `scale: 0.5`: a device
 * pixel ratio below 1 made Chrome slower than full size (it paints big, then downsamples).
 */
function previewSize(props: unknown, full: { width: number; height: number }): { width: number; height: number } | Record<string, never> {
  if (!(props as { preview?: boolean }).preview) return {};
  return { width: Math.round(full.width * PREVIEW_QUALITY.scale), height: Math.round(full.height * PREVIEW_QUALITY.scale) };
}
