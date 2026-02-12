import React from 'react';
import {
    LineChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer,
    AreaChart,
    Area
} from 'recharts';

export default function OrderChart({ data, title }) {
    // Format the date period for better readability
    const formattedData = data.map(item => ({
        ...item,
        displayDate: new Date(item.period + '-01').toLocaleDateString('default', { month: 'short', year: 'numeric' })
    }));

    return (
        <div style={{ height: '100%', width: '100%' }}>
            <h3 style={{ fontSize: '1rem', marginBottom: '1rem', color: 'var(--text-muted)' }}>{title || 'Monthly Order Trends'}</h3>
            <ResponsiveContainer width="100%" height="85%">
                <AreaChart
                    data={formattedData}
                    margin={{ top: 10, right: 30, left: 0, bottom: 0 }}
                >
                    <defs>
                        <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="var(--primary-color)" stopOpacity={0.1} />
                            <stop offset="95%" stopColor="var(--primary-color)" stopOpacity={0} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis
                        dataKey="displayDate"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
                    />
                    <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
                    />
                    <Tooltip
                        contentStyle={{
                            borderRadius: '12px',
                            border: 'none',
                            boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)'
                        }}
                    />
                    <Area
                        type="monotone"
                        dataKey="order_count"
                        name="Orders"
                        stroke="var(--primary-color)"
                        fillOpacity={1}
                        fill="url(#colorCount)"
                        strokeWidth={3}
                    />
                    <Area
                        type="monotone"
                        dataKey="total_amount"
                        name="Total (₹)"
                        stroke="var(--success-color)"
                        fill="transparent"
                        strokeWidth={2}
                        strokeDasharray="5 5"
                    />
                </AreaChart>
            </ResponsiveContainer>
        </div>
    );
}
