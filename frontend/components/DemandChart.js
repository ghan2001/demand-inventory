import React from 'react';
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer
} from 'recharts';

export default function DemandChart({ data }) {
    return (
        <div style={{ height: 400, background: 'white', padding: '1rem', borderRadius: '0.5rem' }}>
            <ResponsiveContainer width="100%" height="100%">
                <BarChart
                    data={data}
                    margin={{
                        top: 5,
                        right: 30,
                        left: 20,
                        bottom: 5,
                    }}
                >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="product_name" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="daily_average_sales" name="Daily Avg Sales" fill="#8884d8" />
                    <Bar dataKey="predicted_demand_next_7_days" name="Predicted (7 Days)" fill="#82ca9d" />
                </BarChart>
            </ResponsiveContainer>
        </div>
    );
}
