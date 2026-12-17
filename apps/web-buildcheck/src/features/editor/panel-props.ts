import type { PickImage } from './photo-pool';
import type { DesignData, EventDto } from '@cardai/shared';
import type { useEventWriter } from './use-event-data';

/** What every tool panel of the card editor receives. */
export interface PanelProps {
  event: EventDto;
  data: DesignData | null;
  writer: ReturnType<typeof useEventWriter>;
  pickImage: PickImage;
  close: () => void;
}
