import { mountDance } from './dance.js';
for (const stage of document.querySelectorAll<HTMLElement>('[data-dance]')) mountDance(stage, Posable);
