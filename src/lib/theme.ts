export const DEFAULT_PRIMARY_COLOR = '#2C67FF';

// Returns the colour as #RRGGBB, or null if it isn't a valid hex colour
export function normalizeHexColor(value: unknown) {
    if (typeof value !== 'string') return null;
    const hex = value.trim().replace(/^#/, '');
    if (/^[0-9a-f]{3}$/i.test(hex)) return `#${hex.replace(/./g, '$&$&').toUpperCase()}`;
    if (/^[0-9a-f]{6}$/i.test(hex)) return `#${hex.toUpperCase()}`;
    return null;
}
