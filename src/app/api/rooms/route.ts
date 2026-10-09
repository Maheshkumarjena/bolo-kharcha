export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { generateRoomCode } from '@/lib/rooms';

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: { message: 'Unauthorized' } }, { status: 401 });
    }

    // Get all room IDs user is a member of
    const { data: memberships, error: memberErr } = await (supabase.from('room_members') as any)
      .select('room_id, role, joined_at')
      .eq('user_id', user.id);

    if (memberErr) {
      // Table might not exist yet if migration hasn't been run
      return NextResponse.json({ data: [] });
    }

    if (!memberships || memberships.length === 0) {
      return NextResponse.json({ data: [] });
    }

    const roomIds = memberships.map((m: any) => m.room_id);

    // Fetch room details
    const { data: rooms, error: roomsErr } = await (supabase.from('rooms') as any)
      .select('*')
      .in('id', roomIds)
      .order('created_at', { ascending: false });

    if (roomsErr) {
      return NextResponse.json({ error: { message: roomsErr.message } }, { status: 500 });
    }

    // Fetch member counts & profiles for each room
    const { data: allMembers } = await (supabase.from('room_members') as any)
      .select('room_id, user_id, role')
      .in('room_id', roomIds);

    const { data: allExpenses } = await (supabase.from('room_expenses') as any)
      .select('room_id, amount')
      .in('room_id', roomIds);

    const enrichedRooms = (rooms || []).map((room: any) => {
      const roomMembers = (allMembers || []).filter((m: any) => m.room_id === room.id);
      const roomExpenses = (allExpenses || []).filter((e: any) => e.room_id === room.id);
      const totalSpend = roomExpenses.reduce((sum: number, e: any) => sum + Number(e.amount || 0), 0);

      return {
        ...room,
        member_count: roomMembers.length,
        total_spend: totalSpend,
        my_role: memberships.find((m: any) => m.room_id === room.id)?.role || 'member',
      };
    });

    return NextResponse.json({ data: enrichedRooms });
  } catch (err: any) {
    console.error('Failed to fetch rooms', err);
    return NextResponse.json({ error: { message: err.message || 'Server error' } }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: { message: 'Unauthorized' } }, { status: 401 });
    }

    const body = await req.json();
    const name = body.name?.trim();
    const description = body.description?.trim() || null;

    if (!name) {
      return NextResponse.json({ error: { message: 'Room name is required' } }, { status: 400 });
    }

    let code = generateRoomCode(name);
    let attempts = 0;

    // Ensure unique code
    while (attempts < 5) {
      const { data: existing } = await (supabase.from('rooms') as any)
        .select('id')
        .eq('code', code)
        .single();
      if (!existing) break;
      code = generateRoomCode();
      attempts++;
    }

    // Insert room
    const { data: room, error: roomErr } = await (supabase.from('rooms') as any)
      .insert({
        created_by: user.id,
        name,
        description,
        code,
      })
      .select()
      .single();

    if (roomErr) {
      return NextResponse.json({ error: { message: roomErr.message } }, { status: 500 });
    }

    // Insert creator as owner in room_members
    await (supabase.from('room_members') as any).insert({
      room_id: room.id,
      user_id: user.id,
      role: 'owner',
    });

    return NextResponse.json({ data: room }, { status: 201 });
  } catch (err: any) {
    console.error('Failed to create room', err);
    return NextResponse.json({ error: { message: err.message || 'Server error' } }, { status: 500 });
  }
}
