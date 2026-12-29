'use client';
import { useEffect, useState } from 'react';
import { updatePrimaryColor, updateSiteFavicon, updateSiteLogo } from '@/app/actions';
import { DEFAULT_PRIMARY_COLOR, normalizeHexColor } from '@/lib/theme';
import styles from './form.module.css';

interface Props {
    currentLogo?: string | null;
    currentColor?: string | null;
    currentFavicon?: string | null;
}

type Action = (formData: FormData) => Promise<{ success: boolean; error?: string }>;

const previewBox = { marginBottom: '1rem', padding: '1rem', background: 'white', borderRadius: '8px', border: '1px solid #ddd', display: 'inline-block', alignSelf: 'flex-start' };
const hint = { fontSize: '0.85rem', color: '#64748b', marginTop: '0.5rem' };
const caption = { fontSize: '0.75rem', color: '#666', marginTop: '0.5rem' };

function SettingForm({ action, submitLabel, successMessage, children }: {
    action: Action;
    submitLabel: string;
    successMessage: string;
    children: React.ReactNode;
}) {
    const [pending, setPending] = useState(false);
    const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

    async function handleSubmit(formData: FormData) {
        setPending(true);
        setResult(null);
        try {
            const res = await action(formData);
            setResult(res.success
                ? { ok: true, text: successMessage }
                : { ok: false, text: 'Error: ' + res.error });
        } catch (error) {
            setResult({ ok: false, text: 'Algo salió mal. Inténtalo de nuevo.' });
        } finally {
            setPending(false);
        }
    }

    return (
        <form action={handleSubmit} className={styles.form} style={{ marginBottom: '2.5rem' }}>
            <div className={styles.group}>{children}</div>

            <button type="submit" disabled={pending} className={styles.submitBtn}>
                {pending ? 'Actualizando...' : submitLabel}
            </button>

            {result && (
                <p role="status" style={{
                    padding: '0.75rem',
                    borderRadius: '6px',
                    backgroundColor: result.ok ? '#f0fdf4' : '#fef2f2',
                    color: result.ok ? '#166534' : '#991b1b',
                    fontSize: '0.9rem'
                }}>
                    {result.text}
                </p>
            )}
        </form>
    );
}

export default function SiteSettingsForm({ currentLogo, currentColor, currentFavicon }: Props) {
    const [color, setColor] = useState(normalizeHexColor(currentColor) ?? DEFAULT_PRIMARY_COLOR);
    const [faviconPreview, setFaviconPreview] = useState<string | null>(null);
    const validColor = normalizeHexColor(color);

    // Free the temporary preview URL when it is replaced or the form goes away
    useEffect(() => {
        if (!faviconPreview) return;
        return () => URL.revokeObjectURL(faviconPreview);
    }, [faviconPreview]);

    return (
        <div style={{ background: '#f8fafc', padding: '2rem', borderRadius: '12px', marginBottom: '2rem', border: '1px solid #e2e8f0' }}>
            <h2 style={{ fontSize: '1.25rem', marginBottom: '1.5rem', color: '#1e293b' }}>Configuración del Sitio</h2>

            <SettingForm action={updatePrimaryColor} submitLabel="Actualizar Color" successMessage="Color actualizado correctamente ✨">
                <label htmlFor="primaryColor">Color principal</label>
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                    <input
                        type="color"
                        aria-label="Selector de color"
                        value={(validColor ?? DEFAULT_PRIMARY_COLOR).toLowerCase()}
                        onChange={(e) => setColor(e.target.value.toUpperCase())}
                        style={{ width: '56px', height: '44px', padding: '4px', flexShrink: 0 }}
                    />
                    <input
                        id="primaryColor"
                        name="primaryColor"
                        type="text"
                        value={color}
                        onChange={(e) => setColor(e.target.value)}
                        placeholder={DEFAULT_PRIMARY_COLOR}
                        pattern="\s*#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})\s*"
                        title="Un color hexadecimal, por ejemplo #2C67FF"
                        required
                        style={{ maxWidth: '140px' }}
                    />
                    <button
                        type="button"
                        onClick={() => setColor(DEFAULT_PRIMARY_COLOR)}
                        style={{ background: 'none', border: 'none', textDecoration: 'underline', fontSize: '0.85rem' }}
                    >
                        Volver al azul original
                    </button>
                </div>
                <p style={hint}>
                    Cambia el color en toda la web. Si el logo es un archivo SVG subido, conserva sus propios colores.
                </p>
            </SettingForm>

            <SettingForm action={updateSiteFavicon} submitLabel="Actualizar Favicon" successMessage="Favicon actualizado correctamente ✨">
                <label htmlFor="faviconFile">Favicon (PNG, SVG o ICO)</label>
                <div style={previewBox}>
                    <img
                        src={faviconPreview ?? currentFavicon ?? '/favicon.ico'}
                        alt=""
                        style={{ width: '48px', height: '48px', objectFit: 'contain', display: 'block' }}
                    />
                    <p style={caption}>{faviconPreview ? 'Vista previa' : 'Favicon actual'}</p>
                </div>
                <input
                    id="faviconFile"
                    name="faviconFile"
                    type="file"
                    accept=".png,.svg,.ico"
                    className={styles.input}
                    onChange={(e) => {
                        const file = e.target.files?.[0];
                        setFaviconPreview(file ? URL.createObjectURL(file) : null);
                    }}
                    required
                />
                <p style={hint}>
                    La imagen pequeña de la pestaña del navegador. Mejor cuadrada, de 512×512 px, y de 1 MB como máximo.
                </p>
            </SettingForm>

            <SettingForm action={updateSiteLogo} submitLabel="Actualizar Logo" successMessage="Logo actualizado correctamente ✨">
                <label htmlFor="logoFile">Logo de la web (Archivo SVG)</label>
                {currentLogo && (
                    <div style={previewBox}>
                        <img src={currentLogo} alt="Logo actual" style={{ maxHeight: '80px', display: 'block' }} />
                        <p style={caption}>Logo actual</p>
                    </div>
                )}
                <input
                    id="logoFile"
                    name="logoFile"
                    type="file"
                    accept=".svg,image/svg+xml"
                    className={styles.input}
                    required
                />
                <p style={hint}>
                    Sube el archivo SVG que te pasó la diseñadora. Se actualizará en el footer inmediatamente.
                </p>
            </SettingForm>
        </div>
    );
}
