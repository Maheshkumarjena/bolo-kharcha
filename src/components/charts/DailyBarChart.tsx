'use client';

import React from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { formatINR } from '@/lib/money';

interface DayData {
  date: string;
  expense: number;
  income: number;
}

interface DailyBarChartProps {
  data: DayData[];
}

export function DailyBarChart({ data }: DailyBarChartProps) {
  if (!data || data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center border border-dashed border-slate-800 rounded-2xl text-slate-500 text-xs">
        No daily activity data for this period
      </div>
    );
  }

  const formattedData = data.map((d) => {
    const parts = d.date.split('-');
    return {
      ...d,
      label: `${parts[2]}/${parts[1]}`,
    };
  });

  return (
    <div className="w-full h-72">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={formattedData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
          <XAxis dataKey="label" stroke="#64748b" fontSize={11} tickLine={false} />
          <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
          <Tooltip
            formatter={(value: number, name: string) => [
              formatINR(value),
              name === 'expense' ? 'Expense' : 'Income',
            ]}
            contentStyle={{
              backgroundColor: '#0f172a',
              borderColor: '#1e293b',
              borderRadius: '12px',
              color: '#fff',
              fontSize: '12px',
            }}
          />
          <Bar dataKey="expense" fill="#ef4444" radius={[6, 6, 0, 0]} name="Expense" />
          <Bar dataKey="income" fill="#22c55e" radius={[6, 6, 0, 0]} name="Income" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
