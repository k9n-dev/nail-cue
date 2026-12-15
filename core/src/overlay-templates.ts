import type { Language } from './wording';

/**
 * Built-in overlay reminder templates: a foreground/background colour pair plus an optional text.
 * Pure data and helpers, no I/O. Every pair keeps at least 7:1 contrast (checked by a unit test).
 * `text: null` means "use the user's own reminder wording" (the classic look).
 */
export interface OverlayTemplate {
  id: string;
  name: Record<Language, string>;
  /** Text and border colour, `#rrggbb`. */
  fg: string;
  /** Background colour, `#rrggbb`. */
  bg: string;
  text: Record<Language, string> | null;
}

export type OverlayJiggle = 'none' | 'light' | 'strong';

function tpl(
  id: string,
  nameDe: string,
  nameEn: string,
  fg: string,
  bg: string,
  textDe: string,
  textEn: string,
): OverlayTemplate {
  return { id, name: { de: nameDe, en: nameEn }, fg, bg, text: { de: textDe, en: textEn } };
}

export const OVERLAY_TEMPLATES: readonly OverlayTemplate[] = [
  { id: 'classic', name: { de: 'Klassisch', en: 'Classic' }, fg: '#ffffff', bg: '#37239b', text: null },
  tpl('ocean', 'Ozean', 'Ocean', '#ffffff', '#0b3c5d', 'Hände kurz entspannen.', 'Let your hands relax.'),
  tpl('forest', 'Wald', 'Forest', '#ffffff', '#14532d', 'Atme kurz durch.', 'Take a slow breath.'),
  tpl('plum', 'Pflaume', 'Plum', '#ffffff', '#5b1a6b', 'Kurze Pause?', 'A little pause?'),
  tpl('berry', 'Beere', 'Berry', '#ffffff', '#8a0f3c', 'Alles gut, nur ein Stups.', 'All good, just a nudge.'),
  tpl('slate', 'Schiefer', 'Slate', '#ffffff', '#263238', 'Finger weg vom Mund.', 'Fingers away from the mouth.'),
  tpl('rust', 'Rost', 'Rust', '#ffffff', '#7a2e0e', 'Schultern locker, Hände ruhig.', 'Relax your shoulders and hands.'),
  tpl('teal', 'Petrol', 'Teal', '#ffffff', '#0f4c4c', 'Du schaffst das.', 'You can do this.'),
  tpl('night-gold', 'Nacht und Gold', 'Night and gold', '#ffd54a', '#1b1b1b', 'Kurz innehalten.', 'Pause for a moment.'),
  tpl('night-mint', 'Nacht und Minze', 'Night and mint', '#8ff0c8', '#0d2b24', 'Ein ruhiger Moment.', 'A calm moment.'),
  tpl('night-pink', 'Nacht und Rosa', 'Night and pink', '#ffb3e6', '#2a0f2a', 'Psst, nur ein freundlicher Hinweis.', 'Psst, just a friendly hint.'),
  tpl('sunshine', 'Sonnenschein', 'Sunshine', '#2b2200', '#ffe45c', 'Hände frei, Kopf frei.', 'Hands free, mind free.'),
  tpl('peach', 'Pfirsich', 'Peach', '#4a1d00', '#ffd1b3', 'Lass die Hände sinken.', 'Let your hands rest.'),
  tpl('mint', 'Minze', 'Mint', '#0b3d24', '#c8f5dc', 'Tief durchatmen.', 'Breathe deeply.'),
  tpl('sky', 'Himmel', 'Sky', '#0a2a52', '#cfe8ff', 'Kurze Pause für dich.', 'A short break for you.'),
  tpl('lavender', 'Lavendel', 'Lavender', '#2a1470', '#e3d9ff', 'Ganz entspannt bleiben.', 'Stay relaxed.'),
  tpl('rose', 'Rosé', 'Rose', '#5c0a25', '#ffd6e0', 'Sanfter Stups: Hände weg.', 'Gentle nudge: hands away.'),
  tpl('lime', 'Limette', 'Lime', '#243300', '#dff59a', 'Frische Luft für die Hände.', 'Fresh air for your hands.'),
  tpl('cream', 'Creme', 'Cream', '#3a2a00', '#fff4d6', 'Einen Moment Ruhe.', 'One moment of calm.'),
  tpl('paper', 'Papier', 'Paper', '#1a1a1a', '#ffffff', 'Hände kurz woanders hin.', 'Hands somewhere else.'),
];

export const DEFAULT_OVERLAY_TEMPLATES: readonly string[] = ['classic'];
export const OVERLAY_TEMPLATE_IDS: readonly string[] = OVERLAY_TEMPLATES.map((t) => t.id);

const FALLBACK_TEMPLATE_ID = 'classic';

export function isOverlayTemplateId(v: unknown): v is string {
  return typeof v === 'string' && OVERLAY_TEMPLATE_IDS.includes(v);
}

/** Unknown ids fall back to the classic template. */
export function getOverlayTemplate(id: unknown): OverlayTemplate {
  return OVERLAY_TEMPLATES.find((t) => t.id === id) ?? OVERLAY_TEMPLATES[0]!;
}

/**
 * Keeps known ids only, removes duplicates and orders them like the catalogue. A non-array becomes
 * the default; an empty array stays empty (the user deselected everything).
 */
export function sanitizeOverlayTemplates(v: unknown): string[] {
  if (!Array.isArray(v)) return [...DEFAULT_OVERLAY_TEMPLATES];
  const wanted = new Set(v.filter(isOverlayTemplateId));
  return OVERLAY_TEMPLATE_IDS.filter((id) => wanted.has(id));
}

/**
 * Picks one of the selected templates at random. The previous one is skipped when there is a choice.
 * Nothing valid selected means the classic template.
 */
export function pickTemplate(
  selected: readonly string[],
  lastId: string | null,
  rng: () => number = Math.random,
): string {
  const valid = sanitizeOverlayTemplates(selected);
  if (valid.length === 0) return FALLBACK_TEMPLATE_ID;
  const candidates = valid.length > 1 ? valid.filter((id) => id !== lastId) : valid;
  const index = Math.min(candidates.length - 1, Math.floor(rng() * candidates.length));
  return candidates[index]!;
}

/** Share of reminders without shake and of light shakes; the rest is a strong shake. */
const JIGGLE_NONE_SHARE = 0.4;
const JIGGLE_LIGHT_SHARE = 0.3;

/** Random shake intensity for one reminder. Always 'none' when the setting is off. */
export function pickJiggle(enabled: boolean, rng: () => number = Math.random): OverlayJiggle {
  if (!enabled) return 'none';
  const r = rng();
  if (r < JIGGLE_NONE_SHARE) return 'none';
  return r < JIGGLE_NONE_SHARE + JIGGLE_LIGHT_SHARE ? 'light' : 'strong';
}

/**
 * Text shown for a template. Priority: the text typed for this template, then the general custom
 * wording (`hasCustomWording`), then the template's own text, then the reminder wording.
 */
export function overlayText(
  template: OverlayTemplate,
  ownTexts: Readonly<Record<string, string>>,
  wording: string,
  hasCustomWording: boolean,
  lang: Language,
): string {
  const own = ownTexts[template.id];
  if (own !== undefined && own.trim() !== '') return own;
  return hasCustomWording ? wording : templateText(template, wording, lang);
}

/** The template's own text, or the user's wording for templates without text. */
export function templateText(template: OverlayTemplate, wording: string, lang: Language): string {
  return template.text?.[lang] ?? wording;
}
