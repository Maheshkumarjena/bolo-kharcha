export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: { message: 'Unauthorized' } }, { status: 401 });
    }

    const body = await req.json();
    const code = body.code?.trim()?.toUpperCase();

    if (!code) {
      return NextResponse.json({ error: { message: 'Room code is required' } }, { status: 400 });
    }

    // Find room by code
    const { data: room, error: roomErr } = await (supabase.from('rooms') as any)
      .select('*')
      .eq('code', code)
      .single();

    if (roomErr || !room) {
      return NextResponse.json({ error: { message: 'Invalid room code. Please check and try again.' } }, { status: 444 });
    }

    // Check if already a member
    const { data: existingMember } = await (supabase.from('room_members') as any)
      .select('id')
      .eq('room_id', room.id)
      .eq('user_id', user.id)
      .single();

    if (!existingMember) {
      const { error: joinErr } = await (supabase.from('room_members') as any).insert({
        room_id: room.id,
        user_id: user.id,
        role: 'member',
      });

      if (joinErr) {
        return NextResponse.json({ error: { message: joinErr.message } }, { status: 500 });
      }
    }

    return NextResponse.json({ data: room });
  } catch (err: any) {
    console.error('Failed to join room', err);
    return NextResponse.json({ error: { message: err.message || 'Server error' } }, { status: 500 });
  }
}
