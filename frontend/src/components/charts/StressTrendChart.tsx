import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer 
} from "recharts";

const data = [
  { time: "8 AM", stress: 45, mood: 60 },
  { time: "10 AM", stress: 35, mood: 75 },
  { time: "12 PM", stress: 55, mood: 50 },
  { time: "2 PM", stress: 40, mood: 65 },
  { time: "4 PM", stress: 65, mood: 40 },
  { time: "6 PM", stress: 50, mood: 55 },
  { time: "8 PM", stress: 75, mood: 30 },
  { time: "10 PM", stress: 40, mood: 70 },
];

export function StressTrendChart() {
  return (
    <div className="h-[300px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data}>
          <defs>
            <linearGradient id="colorStress" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.3}/>
              <stop offset="95%" stopColor="#38BDF8" stopOpacity={0}/>
            </linearGradient>
            <linearGradient id="colorMood" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#4ADE80" stopOpacity={0.2}/>
              <stop offset="95%" stopColor="#4ADE80" stopOpacity={0}/>
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.05)" />
          <XAxis 
            dataKey="time" 
            axisLine={false} 
            tickLine={false} 
            tick={{ fill: "#64748B", fontSize: 12 }}
            dy={10}
          />
          <YAxis 
            axisLine={false} 
            tickLine={false} 
            tick={{ fill: "#64748B", fontSize: 12 }}
            hide
          />
          <Tooltip 
            contentStyle={{ 
              backgroundColor: "#0F172A", 
              border: "1px solid rgba(255,255,255,0.1)",
              borderRadius: "12px",
              boxShadow: "0 10px 30px rgba(0,0,0,0.5)"
            }}
            itemStyle={{ color: "#E2E8F0" }}
          />
          <Area 
            type="monotone" 
            dataKey="stress" 
            stroke="#38BDF8" 
            strokeWidth={3}
            fillOpacity={1} 
            fill="url(#colorStress)" 
          />
          <Area 
            type="monotone" 
            dataKey="mood" 
            stroke="#4ADE80" 
            strokeWidth={3}
            fillOpacity={1} 
            fill="url(#colorMood)" 
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
