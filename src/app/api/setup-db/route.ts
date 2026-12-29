import { createTable } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE, isValidSession } from '@/lib/auth';


export async function GET(request: NextRequest) {
    if (!(await isValidSession(request.cookies.get(SESSION_COOKIE)?.value))) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    try {
        await createTable();
        return NextResponse.json({ message: 'Table created successfully' });
    } catch (error) {
        return NextResponse.json({ error: String(error) }, { status: 500 });
    }
}
