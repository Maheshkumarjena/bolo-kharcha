export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { calculateRoomBalances } from '@/lib/rooms';

export async function GET(req: Request, { params }: { params: { id: string } }) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: { message: 'Unauthorized' } }, { status: 401 });
    }

    const roomId = params.id;

    // Check membership
    const { data: memberShip } = await (supabase.from('room_members') as any)
      .select('role')
      .eq('room_id', roomId)
      .eq('user_id', user.id)
      .single();

    if (!memberShip) {
      return NextResponse.json({ error: { message: 'You are not a member of this room' } }, { status: 403 });
    }

    // Fetch room
    const { data: room, error: roomErr } = await (supabase.from('rooms') as any)
      .select('*')
      .eq('id', roomId)
      .single();

    if (roomErr || !room) {
      return NextResponse.json({ error: { message: 'Room not found' } }, { status: 404 });
    }

    // Fetch room members & their display names
    const { data: membersRaw } = await (supabase.from('room_members') as any)
      .select('user_id, role, joined_at')
      .eq('room_id', roomId);

    const memberUserIds = (membersRaw || []).map((m: any) => m.user_id);

    // Fetch profiles for display names
    const { data: profiles } = await (supabase.from('profiles') as any)
      .select('id, display_name')
      .in('id', memberUserIds);

    const profileMap = new Map<string, string>();
    (profiles || []).forEach((p: any) => {
      profileMap.set(p.id, p.display_name || 'Member');
    });

    const members = (membersRaw || []).map((m: any) => ({
      user_id: m.user_id,
      display_name: profileMap.get(m.user_id) || 'Member',
      role: m.role,
      joined_at: m.joined_at,
    }));

    // Fetch room expenses
    const { data: expensesRaw } = await (supabase.from('room_expenses') as any)
      .select('*')
      .eq('room_id', roomId)
      .order('occurred_on', { ascending: false })
      .order('created_at', { ascending: false });

    const expenses = (expensesRaw || []).map((e: any) => ({
      ...e,
      paid_by_name: profileMap.get(e.paid_by) || 'Member',
    }));

    // Calculate balances and settlements
    const { balances, settlements, totalGroupSpend } = calculateRoomBalances(members, expenses);

    return NextResponse.json({
      data: {
        room,
        my_role: memberShip.role,
        members,
        expenses,
        balances,
        settlements,
        totalGroupSpend,
      },
    });
  } catch (err: any) {
    console.error('Failed to fetch room detail', err);
    return NextResponse.json({ error: { message: err.message || 'Server error' } }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: { message: 'Unauthorized' } }, { status: 401 });
    }

    const roomId = params.id;

    // Fetch room to check ownership
    const { data: room } = await (supabase.from('rooms') as any)
      .select('created_by')
      .eq('id', roomId)
      .single();

    if (room && room.created_by === user.id) {
      // Owner deleting entire room
      await (supabase.from('rooms') as any).delete().eq('id', roomId);
    } else {
      // Member leaving room
      await (supabase.from('room_members') as any)
        .delete()
        .eq('room_id', roomId)
        .eq('user_id', user.id);
    }

    return NextResponse.json({ data: { success: true } });
  } catch (err: any) {
    console.error('Failed to delete/leave room', err);
    return NextResponse.json({ error: { message: err.message || 'Server error' } }, { status: 500 });
  }
}
