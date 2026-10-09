export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: { message: 'Unauthorized' } }, { status: 401 });
    }

    const roomId = params.id;

    // Verify user is in room
    const { data: membership } = await (supabase.from('room_members') as any)
      .select('id')
      .eq('room_id', roomId)
      .eq('user_id', user.id)
      .single();

    if (!membership) {
      return NextResponse.json({ error: { message: 'Not a member of this room' } }, { status: 403 });
    }

    const body = await req.json();
    const title = body.title?.trim();
    const amount = Number(body.amount);
    const paid_by = body.paid_by || user.id;
    const category_slug = body.category_slug || 'other-expense';
    const split_type = body.split_type || 'equal';
    const split_details = body.split_details || null;
    const occurred_on = body.occurred_on || new Date().toISOString().split('T')[0];

    if (!title || !amount || amount <= 0) {
      return NextResponse.json({ error: { message: 'Title and positive amount are required' } }, { status: 400 });
    }

    const { data: expense, error: expErr } = await (supabase.from('room_expenses') as any)
      .insert({
        room_id: roomId,
        paid_by,
        amount,
        title,
        category_slug,
        split_type,
        split_details,
        occurred_on,
      })
      .select()
      .single();

    if (expErr) {
      return NextResponse.json({ error: { message: expErr.message } }, { status: 500 });
    }

    return NextResponse.json({ data: expense }, { status: 201 });
  } catch (err: any) {
    console.error('Failed to add room expense', err);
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

    const { searchParams } = new URL(req.url);
    const expenseId = searchParams.get('expenseId');

    if (!expenseId) {
      return NextResponse.json({ error: { message: 'Expense ID required' } }, { status: 400 });
    }

    await (supabase.from('room_expenses') as any)
      .delete()
      .eq('id', expenseId)
      .eq('room_id', params.id);

    return NextResponse.json({ data: { success: true } });
  } catch (err: any) {
    console.error('Failed to delete room expense', err);
    return NextResponse.json({ error: { message: err.message || 'Server error' } }, { status: 500 });
  }
}
