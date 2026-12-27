import type { PresentationDictionary } from '../resolver.js';
import { skeletonSurface } from './shared/skeleton.js';

export const skeletonAppearance: PresentationDictionary = {
  skeleton: [
    {
      selector: '&',
      declarations: skeletonSurface('inherit'),
    },
    {
      selector: '&[animated][data-motion="sweep"]::after',
      declarations: {
        background: 'linear-gradient(90deg, transparent, var(--tp-muted-foreground), transparent)',
      },
    },
  ],
};
