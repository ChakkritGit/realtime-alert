import React from 'react'
// FIX: Added YAxis to the import from recharts to resolve a rendering error.
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer
} from 'recharts'
import {
  TrendingUp,
  TrendingDown,
  Minus,
  AlertTriangle,
  ChevronDown,
  ChevronUp
} from 'lucide-react'

export interface HistoryPoint {
  time: string
  count: number
}

interface CriticalTrendChartProps {
  data: HistoryPoint[]
  isVisible: boolean
  onToggleVisibility: () => void
}

const StatCard: React.FC<{ title: string; children: React.ReactNode }> = ({
  title,
  children
}) => (
  <div className='flex flex-col items-center justify-center p-2 bg-slate-900/50 rounded border border-slate-800/50'>
    <p className='text-[9px] text-slate-500 font-bold tracking-wider mb-1'>
      {title}
    </p>
    <div className='text-base font-bold'>{children}</div>
  </div>
)

// Optimization: React.memo prevents the chart from re-rendering if data/visibility hasn't changed
const CriticalTrendChart: React.FC<CriticalTrendChartProps> = React.memo(
  ({ data, isVisible, onToggleVisibility }) => {
    // --- Analysis Logic ---
    const current = data[data.length - 1]?.count ?? 0
    const peak = data.length > 0 ? Math.max(...data.map(p => p.count)) : 0
    const average =
      data.length > 0
        ? (data.reduce((sum, p) => sum + p.count, 0) / data.length).toFixed(1)
        : '0.0'

    let trend: 'up' | 'down' | 'neutral' = 'neutral'
    if (data.length >= 2) {
      const last = data[data.length - 1].count
      const secondLast = data[data.length - 2].count
      if (last > secondLast) trend = 'up'
      if (last < secondLast) trend = 'down'
    }

    const TrendIcon = () => {
      if (trend === 'up') return <TrendingUp className='w-4 h-4 text-red-400' />
      if (trend === 'down')
        return <TrendingDown className='w-4 h-4 text-green-400' />
      return <Minus className='w-4 h-4 text-slate-400' />
    }

    return (
      <div className='relative bg-transparent w-full'>
        {/* Toggle Button */}
        <button
          title={
            isVisible ? 'Collapse Analysis Panel' : 'Expand Analysis Panel'
          }
          onClick={onToggleVisibility}
          className='absolute -top-3 left-1/2 -translate-x-1/2 p-1 bg-slate-800 border border-slate-700 rounded-full text-slate-400 hover:text-white hover:bg-slate-700 transition z-10 shadow-md'
          aria-label={
            isVisible ? 'Collapse Analysis Panel' : 'Expand Analysis Panel'
          }
        >
          {isVisible ? (
            <ChevronDown className='w-3 h-3' />
          ) : (
            <ChevronUp className='w-3 h-3' />
          )}
        </button>

        {/* Collapsible Content */}
        <div
          className={`transition-all duration-500 ease-in-out grid ${
            isVisible
              ? 'grid-rows-[1fr] opacity-100'
              : 'grid-rows-[0.1fr] opacity-0'
          }`}
        >
          <div className='overflow-hidden'>
            <div className='p-4 pt-5'>
              {/* Header Title */}
              <div className='flex items-center gap-2 mb-1'>
                <AlertTriangle className='w-4 h-4 text-red-400' />
                <h3 className='text-xs font-bold text-slate-200 tracking-wider'>
                  CRITICAL ALERTS ANALYSIS
                </h3>
              </div>
              <p className='text-[10px] text-slate-500 mb-4'>
                Live trend of active critical units (~2 mins).
              </p>

              {/* Analysis Stats Grid */}
              <div className='grid grid-cols-4 gap-2 mb-4'>
                <StatCard title='CURRENT'>
                  <span className='text-red-400'>{current}</span>
                </StatCard>
                <StatCard title='PEAK'>
                  <span className='text-slate-300'>{peak}</span>
                </StatCard>
                <StatCard title='AVG'>
                  <span className='text-slate-300'>{average}</span>
                </StatCard>
                <StatCard title='TREND'>
                  <div className='flex items-center h-full'>
                    <TrendIcon />
                  </div>
                </StatCard>
              </div>

              {/* Chart */}
              <div className='h-24 w-full'>
                <ResponsiveContainer width='100%' height='100%'>
                  <AreaChart
                    data={data}
                    margin={{ top: 5, right: 0, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient
                        id='colorCount'
                        x1='0'
                        y1='0'
                        x2='0'
                        y2='1'
                      >
                        <stop
                          offset='5%'
                          stopColor='#ef4444'
                          stopOpacity={0.4}
                        />
                        <stop
                          offset='95%'
                          stopColor='#ef4444'
                          stopOpacity={0}
                        />
                      </linearGradient>
                    </defs>
                    <XAxis
                      dataKey='time'
                      tick={{ fontSize: 9, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                      interval='preserveStartEnd'
                      minTickGap={30}
                    />
                    <YAxis hide={true} domain={[0, 'dataMax + 2']} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'rgba(30, 41, 59, 0.95)',
                        border: '1px solid #334155',
                        borderRadius: '4px',
                        color: '#f8fafc',
                        fontSize: '11px',
                        padding: '4px 8px'
                      }}
                      labelStyle={{ fontWeight: 'bold', marginBottom: '2px' }}
                      itemStyle={{
                        color: '#ef4444',
                        fontWeight: 'bold',
                        padding: 0
                      }}
                      cursor={{
                        stroke: '#475569',
                        strokeWidth: 1,
                        strokeDasharray: '3 3'
                      }}
                    />
                    <Area
                      type='monotone'
                      dataKey='count'
                      stroke='#ef4444'
                      strokeWidth={2}
                      fillOpacity={1}
                      fill='url(#colorCount)'
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }
)

export default CriticalTrendChart
