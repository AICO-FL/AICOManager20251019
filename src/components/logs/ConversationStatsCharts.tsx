import {
  BarChart,
  Bar,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from 'recharts';

interface HourlyData {
  hour: string;
  count: number;
}

interface DistributionData {
  name: string;
  value: number;
}

interface ConversationStatsChartsProps {
  hourlyData: HourlyData[];
  ageData: DistributionData[];
  genderData: DistributionData[];
  nationalityData: DistributionData[];
}

const COLORS = {
  primary: ['#6366f1', '#818cf8', '#a5b4fc', '#c7d2fe', '#e0e7ff'],
  gender: ['#3b82f6', '#ec4899', '#8b5cf6'],
  age: ['#f59e0b', '#f97316', '#ef4444', '#dc2626', '#991b1b'],
  nationality: ['#10b981', '#14b8a6', '#06b6d4', '#0ea5e9', '#3b82f6', '#6366f1', '#8b5cf6'],
};

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white p-3 shadow-lg rounded-lg border border-gray-200">
        <p className="font-semibold text-gray-900">{label}</p>
        <p className="text-sm text-indigo-600">
          {payload[0].name}: <span className="font-bold">{payload[0].value}</span>
        </p>
      </div>
    );
  }
  return null;
};

export function ConversationStatsCharts({
  hourlyData,
  ageData,
  genderData,
  nationalityData,
}: ConversationStatsChartsProps) {
  return (
    <div className="space-y-6">
      {/* 時間帯別の会話数 - 大きく表示 */}
      <div className="bg-gradient-to-br from-indigo-50 to-purple-50 p-8 rounded-xl shadow-lg border border-indigo-100">
        <div className="flex items-center mb-6">
          <div className="w-1 h-8 bg-gradient-to-b from-indigo-500 to-purple-500 rounded-full mr-3"></div>
          <h3 className="text-2xl font-bold text-gray-900">時間帯別会話分布</h3>
        </div>
        <ResponsiveContainer width="100%" height={350}>
          <AreaChart data={hourlyData}>
            <defs>
              <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#6366f1" stopOpacity={0.8}/>
                <stop offset="95%" stopColor="#6366f1" stopOpacity={0.1}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis 
              dataKey="hour" 
              stroke="#6b7280"
              style={{ fontSize: '12px', fontWeight: '500' }}
            />
            <YAxis 
              stroke="#6b7280"
              style={{ fontSize: '12px', fontWeight: '500' }}
            />
            <Tooltip content={<CustomTooltip />} />
            <Area 
              type="monotone" 
              dataKey="count" 
              name="会話人数"
              stroke="#6366f1" 
              strokeWidth={3}
              fillOpacity={1} 
              fill="url(#colorCount)" 
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* 年齢・性別・国籍を横並びで表示 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 年齢別分布 */}
        <div className="bg-gradient-to-br from-orange-50 to-red-50 p-6 rounded-xl shadow-lg border border-orange-100">
          <div className="flex items-center mb-4">
            <div className="w-1 h-6 bg-gradient-to-b from-orange-500 to-red-500 rounded-full mr-2"></div>
            <h3 className="text-lg font-bold text-gray-900">年齢別分布</h3>
          </div>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={ageData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#fed7aa" />
              <XAxis 
                dataKey="name" 
                stroke="#9a3412"
                style={{ fontSize: '11px', fontWeight: '600' }}
              />
              <YAxis 
                stroke="#9a3412"
                style={{ fontSize: '11px' }}
              />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="value" name="会話人数" radius={[8, 8, 0, 0]}>
                {ageData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS.age[index % COLORS.age.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* 性別分布 */}
        <div className="bg-gradient-to-br from-blue-50 to-pink-50 p-6 rounded-xl shadow-lg border border-blue-100">
          <div className="flex items-center mb-4">
            <div className="w-1 h-6 bg-gradient-to-b from-blue-500 to-pink-500 rounded-full mr-2"></div>
            <h3 className="text-lg font-bold text-gray-900">性別分布</h3>
          </div>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie
                data={genderData}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, percent }) => `${name}\n${(percent * 100).toFixed(0)}%`}
                outerRadius={90}
                fill="#8884d8"
                dataKey="value"
                strokeWidth={2}
                stroke="#fff"
              >
                {genderData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS.gender[index % COLORS.gender.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* 国籍別分布 */}
        <div className="bg-gradient-to-br from-emerald-50 to-cyan-50 p-6 rounded-xl shadow-lg border border-emerald-100">
          <div className="flex items-center mb-4">
            <div className="w-1 h-6 bg-gradient-to-b from-emerald-500 to-cyan-500 rounded-full mr-2"></div>
            <h3 className="text-lg font-bold text-gray-900">国籍別分布</h3>
          </div>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={nationalityData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#a7f3d0" />
              <XAxis 
                type="number"
                stroke="#065f46"
                style={{ fontSize: '11px' }}
              />
              <YAxis 
                dataKey="name" 
                type="category" 
                width={60}
                stroke="#065f46"
                style={{ fontSize: '11px', fontWeight: '600' }}
              />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="value" name="会話人数" radius={[0, 8, 8, 0]}>
                {nationalityData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS.nationality[index % COLORS.nationality.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

