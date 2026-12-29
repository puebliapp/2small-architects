'use server';
import { sql } from '@vercel/postgres';
import { put } from '@vercel/blob';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { SESSION_COOKIE, isValidSession } from '@/lib/auth';
import { ensureSiteSettings } from '@/lib/db';
import { normalizeHexColor } from '@/lib/theme';

const SESSION_ERROR = 'La sesión ha caducado. Vuelve a iniciar sesión.';

// Server actions are public endpoints: each one has to check the session itself
async function isAdmin() {
    return isValidSession(cookies().get(SESSION_COOKIE)?.value);
}


function slugify(text: string) {
    return text
        .toString()
        .toLowerCase()
        .trim()
        .replace(/\s+/g, '-')     // Replace spaces with -
        .replace(/[^\w-]+/g, '')  // Remove all non-word chars
        .replace(/--+/g, '-');    // Replace multiple - with single -
}

export async function createProject(formData: FormData) {
    if (!(await isAdmin())) return { success: false, error: SESSION_ERROR };

    const title = formData.get('title') as string;
    const slug = slugify(title); // Automated
    const location = formData.get('location') as string;
    const type = formData.get('type') as string;
    const description = formData.get('description') as string;
    const description2 = formData.get('description2') as string;
    const description3 = formData.get('description3') as string;
    const pressLink = formData.get('pressLink') as string;

    // File Uploads
    const imageFile = formData.get('imageFile') as File;
    const dotsIconFile = formData.get('dotsIconFile') as File;
    const galleryFiles = formData.getAll('galleryFiles') as File[];

    let imageUrl = '';
    let dotsIconUrl = '';
    let galleryUrls: string[] = [];

    try {
        // Upload Gallery first to pick the first one as cover if needed
        for (const file of galleryFiles) {
            if (file && file.size > 0) {
                const blob = await put(file.name, file, {
                    access: 'public',
                    addRandomSuffix: true
                });
                galleryUrls.push(blob.url);
            }
        }

        if (imageFile && imageFile.size > 0) {
            const blob = await put(imageFile.name, imageFile, {
                access: 'public',
                addRandomSuffix: true
            });
            imageUrl = blob.url;
        } else if (galleryUrls.length > 0) {
            imageUrl = galleryUrls[0]; // Auto-pick first as cover
        }

        if (dotsIconFile && dotsIconFile.size > 0) {
            const blob = await put(dotsIconFile.name, dotsIconFile, {
                access: 'public',
                addRandomSuffix: true
            });
            dotsIconUrl = blob.url;
        }

        await sql`
            INSERT INTO projects (title, slug, location, type, description, description_2, description_3, image_url, dots_icon_url, images, press_link)
            VALUES (${title}, ${slug}, ${location}, ${type}, ${description}, ${description2}, ${description3}, ${imageUrl}, ${dotsIconUrl}, ${galleryUrls as any}, ${pressLink})
        `;

        revalidatePath('/admin/dashboard');
        revalidatePath('/');
        return { success: true };
    } catch (error: any) {
        console.error('Failed to create project - Full Error:', error);
        if (error.message?.includes('projects_slug_key')) {
            return { success: false, error: 'El proyecto ya existe (título similar). Por favor, cambia el título.' };
        }
        return { success: false, error: `Upload error: ${error.message || String(error)}` };
    }
}

export async function updateProject(id: string, formData: FormData) {
    if (!(await isAdmin())) return { success: false, error: SESSION_ERROR };

    const title = formData.get('title') as string;
    const slug = slugify(title); // Maintain automated slug sync
    const location = formData.get('location') as string;
    const type = formData.get('type') as string;
    const description = formData.get('description') as string;
    const description2 = formData.get('description2') as string;
    const description3 = formData.get('description3') as string;
    const pressLink = formData.get('pressLink') as string;

    const imageFile = formData.get('imageFile') as File;
    const dotsIconFile = formData.get('dotsIconFile') as File;
    const galleryFiles = formData.getAll('galleryFiles') as File[];

    try {
        // Handle Image Update
        if (imageFile && imageFile.size > 0) {
            const blob = await put(imageFile.name, imageFile, {
                access: 'public',
                addRandomSuffix: true
            });
            await sql`UPDATE projects SET image_url = ${blob.url} WHERE id = ${id}`;
        }

        // Handle Dots Icon Update
        if (dotsIconFile && dotsIconFile.size > 0) {
            const blob = await put(dotsIconFile.name, dotsIconFile, {
                access: 'public',
                addRandomSuffix: true
            });
            await sql`UPDATE projects SET dots_icon_url = ${blob.url} WHERE id = ${id}`;
        }

        // Handle Gallery Append
        const newGalleryUrls: string[] = [];
        for (const file of galleryFiles) {
            if (file && file.size > 0) {
                const blob = await put(file.name, file, {
                    access: 'public',
                    addRandomSuffix: true
                });
                newGalleryUrls.push(blob.url);
            }
        }

        if (newGalleryUrls.length > 0) {
            await sql`UPDATE projects SET images = array_cat(images, ${newGalleryUrls as any}) WHERE id = ${id}`;
        }

        // Execute main fields update
        await sql`UPDATE projects SET 
            title = ${title}, 
            slug = ${slug}, 
            location = ${location}, 
            type = ${type}, 
            description = ${description},
            description_2 = ${description2},
            description_3 = ${description3},
            press_link = ${pressLink}
            WHERE id = ${id}
        `;

        // Safety: ensure image_url is set if it was somehow cleared, by pointing to first image
        await sql`UPDATE projects SET image_url = (SELECT images[1] FROM projects WHERE id = ${id}) WHERE id = ${id} AND (image_url IS NULL OR image_url = '')`;

        revalidatePath('/admin/dashboard');
        revalidatePath(`/admin/project/${id}`);
        revalidatePath('/');
        return { success: true };
    } catch (e: any) {
        console.error('Update failed - Full Error:', e);
        return { success: false, error: `Update upload error: ${e.message || String(e)}` };
    }
}

export async function deleteProject(id: string) {
    if (!(await isAdmin())) return { success: false, error: SESSION_ERROR };

    try {
        await sql`DELETE FROM projects WHERE id = ${id}`;
        revalidatePath('/admin/dashboard');
        revalidatePath('/');
        return { success: true };
    } catch (e) {
        console.error('Delete failed', e);
        return { success: false, error: String(e) };
    }
}

export async function removeImageFromProject(id: string, imageUrl: string) {
    if (!(await isAdmin())) return { success: false, error: SESSION_ERROR };

    try {
        await sql`UPDATE projects SET images = array_remove(images, ${imageUrl}) WHERE id = ${id}`;
        // Sync cover image if it was the removed one
        await sql`UPDATE projects SET image_url = (SELECT images[1] FROM projects WHERE id = ${id}) WHERE id = ${id} AND image_url = ${imageUrl}`;

        revalidatePath(`/admin/project/${id}`);
        revalidatePath('/');
        return { success: true };
    } catch (e) {
        console.error('Image removal failed', e);
        return { success: false, error: String(e) };
    }
}

export async function updateSiteLogo(formData: FormData) {
    if (!(await isAdmin())) return { success: false, error: SESSION_ERROR };

    const logoFile = formData.get('logoFile') as File;

    if (!logoFile || logoFile.size === 0) {
        return { success: false, error: 'No se ha seleccionado ningún archivo' };
    }

    try {
        const blob = await put(logoFile.name, logoFile, {
            access: 'public',
            addRandomSuffix: true
        });

        await sql`UPDATE site_settings SET logo_url = ${blob.url}`;

        revalidatePath('/admin/dashboard');
        revalidatePath('/');
        return { success: true };
    } catch (e) {
        console.error('Logo update failed', e);
        return { success: false, error: String(e) };
    }
}

export async function updatePrimaryColor(formData: FormData) {
    if (!(await isAdmin())) return { success: false, error: SESSION_ERROR };

    const color = normalizeHexColor(formData.get('primaryColor'));
    if (!color) {
        return { success: false, error: 'Color no válido. Usa el formato #RRGGBB, por ejemplo #2C67FF' };
    }

    try {
        await ensureSiteSettings();
        await sql`UPDATE site_settings SET primary_color = ${color}`;

        revalidatePath('/', 'layout');
        return { success: true };
    } catch (e) {
        console.error('Primary color update failed', e);
        return { success: false, error: String(e) };
    }
}

const MAX_FAVICON_SIZE = 1024 * 1024;
const FAVICON_EXTENSIONS = /\.(png|svg|ico)$/i;

export async function updateSiteFavicon(formData: FormData) {
    if (!(await isAdmin())) return { success: false, error: SESSION_ERROR };

    const file = formData.get('faviconFile') as File;
    if (!file || !file.size) {
        return { success: false, error: 'No se ha seleccionado ningún archivo' };
    }
    if (!FAVICON_EXTENSIONS.test(file.name)) {
        return { success: false, error: 'El favicon debe ser un archivo PNG, SVG o ICO' };
    }
    if (file.size > MAX_FAVICON_SIZE) {
        return { success: false, error: 'El favicon no puede pesar más de 1 MB' };
    }

    try {
        await ensureSiteSettings();
        const blob = await put(file.name, file, {
            access: 'public',
            addRandomSuffix: true
        });
        await sql`UPDATE site_settings SET favicon_url = ${blob.url}`;

        revalidatePath('/', 'layout');
        return { success: true };
    } catch (e) {
        console.error('Favicon update failed', e);
        return { success: false, error: String(e) };
    }
}

export async function updateProjectsOrder(projectIds: string[]) {
    if (!(await isAdmin())) return { success: false, error: SESSION_ERROR };

    try {
        // Update each project's sort_order based on its index in the array
        const updates = projectIds.map((id, index) =>
            sql`UPDATE projects SET sort_order = ${index} WHERE id = ${id}`
        );

        await Promise.all(updates);

        revalidatePath('/admin/dashboard');
        revalidatePath('/');
        return { success: true };
    } catch (e) {
        console.error('Order update failed', e);
        return { success: false, error: String(e) };
    }
}

export async function updateGalleryOrder(projectId: string, imageUrls: string[]) {
    if (!(await isAdmin())) return { success: false, error: SESSION_ERROR };

    try {
        await sql`UPDATE projects SET images = ${imageUrls as any} WHERE id = ${projectId}`;
        // Automatically sync project_image to the first one in the new order
        if (imageUrls.length > 0) {
            await sql`UPDATE projects SET image_url = ${imageUrls[0]} WHERE id = ${projectId}`;
        }

        revalidatePath(`/admin/project/${projectId}`);
        revalidatePath('/');
        return { success: true };
    } catch (e) {
        console.error('Gallery order update failed', e);
        return { success: false, error: String(e) };
    }
}

// Team Members Actions
export async function createTeamMember(formData: FormData) {
    if (!(await isAdmin())) return { success: false, error: SESSION_ERROR };

    const name = formData.get('name') as string;
    const description_es = formData.get('description_es') as string;
    const description_en = formData.get('description_en') as string;

    try {
        await sql`
            INSERT INTO team_members (name, description_es, description_en)
            VALUES (${name}, ${description_es}, ${description_en})
        `;
        revalidatePath('/admin/dashboard');
        revalidatePath('/');
        return { success: true };
    } catch (e) {
        console.error('Failed to create team member', e);
        return { success: false, error: String(e) };
    }
}

export async function updateTeamMember(id: string, formData: FormData) {
    if (!(await isAdmin())) return { success: false, error: SESSION_ERROR };

    const name = formData.get('name') as string;
    const description_es = formData.get('description_es') as string;
    const description_en = formData.get('description_en') as string;

    try {
        await sql`
            UPDATE team_members 
            SET name = ${name}, description_es = ${description_es}, description_en = ${description_en}
            WHERE id = ${id}
        `;
        revalidatePath('/admin/dashboard');
        revalidatePath('/');
        return { success: true };
    } catch (e) {
        console.error('Failed to update team member', e);
        return { success: false, error: String(e) };
    }
}

export async function deleteTeamMember(id: string) {
    if (!(await isAdmin())) return { success: false, error: SESSION_ERROR };

    try {
        await sql`DELETE FROM team_members WHERE id = ${id}`;
        revalidatePath('/admin/dashboard');
        revalidatePath('/');
        return { success: true };
    } catch (e) {
        console.error('Failed to delete team member', e);
        return { success: false, error: String(e) };
    }
}

export async function updateTeamOrder(ids: string[]) {
    if (!(await isAdmin())) return { success: false, error: SESSION_ERROR };

    try {
        const updates = ids.map((id, index) =>
            sql`UPDATE team_members SET sort_order = ${index} WHERE id = ${id}`
        );
        await Promise.all(updates);
        revalidatePath('/admin/dashboard');
        revalidatePath('/');
        return { success: true };
    } catch (e) {
        console.error('Failed to update team order', e);
        return { success: false, error: String(e) };
    }
}
