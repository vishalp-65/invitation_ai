'use client';

import { BackgroundPanel } from './background-panel';
import type { PanelProps } from './panel-props';
import { TemplatesPanel } from './templates-panel';
import { TextPanel } from './text-panel';
import { ElementsPanel } from './elements-panel';
import { PhotosPanel } from './photos-panel';
import { DetailsPanel } from './details-panel';
import { PagesPanel } from './pages-panel';
import { LayersPanel } from './layers-panel';

export type ToolId =
  'templates' | 'text' | 'elements' | 'photos' | 'background' | 'details' | 'pages' | 'layers';

/** The panel of the open tool. */
export function ToolPanel({ tool, ...props }: PanelProps & { tool: ToolId }) {
  switch (tool) {
    case 'templates':
      return <TemplatesPanel {...props} />;
    case 'text':
      return <TextPanel {...props} />;
    case 'elements':
      return <ElementsPanel {...props} />;
    case 'photos':
      return <PhotosPanel {...props} />;
    case 'background':
      return <BackgroundPanel event={props.event} pickImage={props.pickImage} />;
    case 'details':
      return <DetailsPanel {...props} />;
    case 'pages':
      return <PagesPanel {...props} />;
    case 'layers':
      return <LayersPanel {...props} />;
  }
}
