import React, { useState, useEffect, useRef, useMemo } from 'react'
import {
  MapContainer,
  TileLayer,
  ZoomControl,
  useMap,
  useMapEvents,
  Marker
} from 'react-leaflet'
import L from 'leaflet'
import { FreezerAlert, AnalysisResult, WeatherData, NewsItem } from '../types'
import { generateRandomAlert } from '../services/mockApiService'
import MinimapMarker from './MinimapMarker'
import {
  analyzeAlertWithGemini,
  fetchWeatherAndNews
} from '../services/geminiService'
import {
  Activity,
  Snowflake,
  MapPin,
  LayoutGrid,
  ScanEye,
  Globe,
  Map as MapIcon,
  PanelLeftClose,
  PanelLeftOpen,
  Volume2,
  VolumeX,
  Search,
  Filter,
  Maximize2,
  CloudSun,
  Wind,
  Droplets,
  Newspaper,
  RefreshCw,
  PanelRightClose,
  PanelRightOpen,
  ExternalLink,
  Clock,
  X,
  AlertCircle,
  RotateCcw
} from 'lucide-react'
import CriticalTrendChart, { HistoryPoint } from './CriticalTrendChart'
import Cookies from 'js-cookie'

// Tile Layer Configurations
const MAP_STYLES = {
  dark: {
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://carto.com/attributions">CARTO</a>'
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution:
      'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'
  }
}

// --- Mini Map Card Component for Grid View ---
// Optimization: Wrap in React.memo to prevent re-rendering all cards when one updates
const GridMapCard = React.memo(
  ({
    alert,
    mapStyle,
    isSelected,
    onClick
  }: {
    alert: FreezerAlert
    mapStyle: 'dark' | 'satellite'
    isSelected: boolean
    onClick: () => void
  }) => {
    // Custom Icon for Mini Map (Simpler than the main map marker)
    const simpleIcon = useMemo(
      () =>
        L.divIcon({
          className: 'bg-transparent border-none',
          html: `<div class="w-3 h-3 rounded-full ${
            alert.status === 'CRITICAL'
              ? 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]'
              : 'bg-orange-400 shadow-[0_0_8px_rgba(251,146,60,0.8)]'
          }"></div>`,
          iconSize: [12, 12],
          iconAnchor: [6, 6]
        }),
      [alert.status]
    )

    return (
      <div
        onClick={onClick}
        title={`Select Unit ${alert.unitId}`}
        className={`relative flex flex-col h-64 rounded-xl overflow-hidden border transition-all duration-300 cursor-pointer group ${
          isSelected
            ? 'border-cyan-500 shadow-[0_0_20px_rgba(6,182,212,0.3)] ring-1 ring-cyan-500/50'
            : 'border-slate-800 hover:border-slate-600 shadow-lg'
        }`}
      >
        {/* Header / Info */}
        <div className='bg-slate-900/70 backdrop-blur-sm p-3 border-b border-slate-800 z-10 flex justify-between items-start'>
          <div>
            <div className='flex items-center gap-2'>
              <span
                className={`text-sm font-bold font-mono ${
                  isSelected ? 'text-cyan-400' : 'text-slate-200'
                }`}
              >
                {alert.unitId}
              </span>
              <span
                className={`text-[9px] px-1.5 py-0.5 rounded border ${
                  alert.status === 'CRITICAL'
                    ? 'bg-red-500/10 border-red-500/30 text-red-400'
                    : 'bg-orange-500/10 border-orange-500/30 text-orange-400'
                }`}
              >
                {alert.status}
              </span>
            </div>
            <div className='text-[10px] text-slate-500 truncate w-32 mt-0.5 flex items-center gap-1'>
              <MapPin className='w-2.5 h-2.5' />
              {alert.locationName}
            </div>
          </div>
          <div className='text-right'>
            <div
              className={`text-lg font-bold ${
                alert.status === 'CRITICAL' ? 'text-red-400' : 'text-orange-400'
              }`}
            >
              {alert.currentTemp}°
            </div>
            <div className='text-[9px] text-slate-500'>
              Limit: {alert.maxTemp}°
            </div>
          </div>
        </div>

        {/* Mini Map Area */}
        <div className='flex-1 relative bg-slate-950'>
          <MapContainer
            center={[alert.coordinates.lat, alert.coordinates.lng]}
            zoom={13}
            zoomControl={false}
            dragging={false} // Disable interaction for cleaner grid experience
            scrollWheelZoom={false}
            doubleClickZoom={false}
            attributionControl={false}
            className='h-full w-full z-0 pointer-events-none' // Disable pointer events on map to let Card click handle selection
          >
            <TileLayer url={MAP_STYLES[mapStyle].url} />
            <Marker
              position={[alert.coordinates.lat, alert.coordinates.lng]}
              icon={simpleIcon}
            />
          </MapContainer>

          {/* Overlay Gradient for depth */}
          <div className='absolute inset-0 bg-gradient-to-t from-slate-900/80 via-transparent to-transparent pointer-events-none z-[400] group-hover:from-slate-900/60 transition-all'></div>

          {/* Hover CTA */}
          <div className='absolute bottom-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity z-[401]'>
            <span className='text-[10px] bg-cyan-500/20 text-cyan-400 border border-cyan-500/50 px-2 py-1 rounded font-bold backdrop-blur-sm'>
              LOCATE
            </span>
          </div>
        </div>
      </div>
    )
  },
  (prevProps, nextProps) => {
    // Custom comparison function for React.memo
    return (
      prevProps.alert.id === nextProps.alert.id &&
      prevProps.alert.currentTemp === nextProps.alert.currentTemp &&
      prevProps.isSelected === nextProps.isSelected &&
      prevProps.mapStyle === nextProps.mapStyle
    )
  }
)

// Controller to handle map interactions
const MapController = ({
  selectedAlert,
  onDeselect,
  isSidebarOpen,
  resetTrigger
}: {
  selectedAlert: FreezerAlert | null
  onDeselect: () => void
  isSidebarOpen: boolean
  resetTrigger: number
}) => {
  const map = useMap()
  const prevSidebarState = useRef(isSidebarOpen)

  useMapEvents({
    click: () => {
      onDeselect()
    }
  })

  // FIX: Force map layout recalculation after mount to ensure correct centering
  useEffect(() => {
    const timer = setTimeout(() => {
      requestAnimationFrame(() => {
        map.invalidateSize()
        if (!selectedAlert) {
          map.setView([13.0, 101.5], 6)
        }
      })
    }, 300) // 300ms delay to ensure DOM is ready

    return () => clearTimeout(timer)
  }, [map])

  useEffect(() => {
    const isSidebarChanged = prevSidebarState.current !== isSidebarOpen
    prevSidebarState.current = isSidebarOpen

    const adjustMap = () => {
      // Optimization: Wrap invalidateSize in RAF to align with paint cycles
      requestAnimationFrame(() => {
        map.invalidateSize()
      })

      if (selectedAlert) {
        // Zoom IN to the selected alert
        map.flyTo(
          [selectedAlert.coordinates.lat, selectedAlert.coordinates.lng],
          15,
          { animate: true, duration: 1.5, easeLinearity: 0.25 }
        )
      } else {
        // Zoom OUT (Reset) to Thailand view
        map.closePopup()
        map.flyTo(
          [13.0, 101.5], // Centered for Thailand (visually adjusted)
          6,
          { animate: true, duration: 1.5 }
        )
      }
    }

    if (isSidebarChanged) {
      // If sidebar changed, wait for animation to finish (300ms)
      const timer = setTimeout(adjustMap, 300)
      return () => clearTimeout(timer)
    } else {
      // If just selecting/deselecting/resetting, DO IT IMMEDIATELY for snappy feel
      adjustMap()
    }
  }, [selectedAlert, isSidebarOpen, map, resetTrigger])

  return null
}

const DashboardLayout: React.FC = () => {
  const [alerts, setAlerts] = useState<FreezerAlert[]>([])
  const [selectedAlert, setSelectedAlert] = useState<FreezerAlert | null>(null)
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null)
  const [mapStyle, setMapStyle] = useState<'dark' | 'satellite'>('dark')
  const [viewMode, setViewMode] = useState<'map' | 'grid'>('map') // New State: View Mode
  const [isSidebarOpen, setIsSidebarOpen] = useState(true)
  const [isRightSidebarOpen, setIsRightSidebarOpen] = useState(false) // New Right Sidebar State
  const [isChartVisible, setIsChartVisible] = useState(true)
  const [currentTime, setCurrentTime] = useState(new Date()) // State for Clock
  const [selectedNews, setSelectedNews] = useState<NewsItem | null>(null) // State for News Modal
  const [mapResetTrigger, setMapResetTrigger] = useState(0)

  // Weather & News State
  const [userLocation, setUserLocation] = useState<{
    lat: number
    lng: number
  } | null>(null)
  const [weather, setWeather] = useState<WeatherData | null>(null)
  const [news, setNews] = useState<NewsItem[]>([])
  const [isWeatherLoading, setIsWeatherLoading] = useState(false)

  // Search & Filter State
  const [searchTerm, setSearchTerm] = useState('')
  const [filterStatus, setFilterStatus] = useState<
    'ALL' | 'CRITICAL' | 'WARNING'
  >('ALL')

  // Sound & Auto-Focus State
  const [isSoundEnabled, setIsSoundEnabled] = useState(false)
  const [autoFocus, setAutoFocus] = useState(false)

  // Refs for accessing state inside intervals
  const autoFocusRef = useRef(false)
  const isSoundEnabledRef = useRef(false)

  // Critical History State for Chart
  const [criticalHistory, setCriticalHistory] = useState<HistoryPoint[]>([])

  const toggleAutoFocus = () => {
    const newState = !autoFocus
    setAutoFocus(newState)
    autoFocusRef.current = newState
  }

  // --- Clock Effect ---
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date())
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  // --- Geolocation & Weather Fetch ---
  useEffect(() => {
    // Request Location on Mount
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        position => {
          const { latitude, longitude } = position.coords
          setUserLocation({ lat: latitude, lng: longitude })
          loadWeatherAndNews(latitude, longitude)
        },
        error => {
          console.error('Error getting location:', error)
          // Default to Bangkok if location denied
          loadWeatherAndNews(13.7563, 100.5018)
        }
      )
    } else {
      loadWeatherAndNews(13.7563, 100.5018)
    }
  }, [])

  const loadWeatherAndNews = async (lat: number, lng: number) => {
    setIsWeatherLoading(true)
    try {
      const data = await fetchWeatherAndNews(lat, lng)
      if (data.weather) setWeather(data.weather)
      if (data.news) setNews(data.news)
    } catch (e) {
      console.error('Failed to load environment data', e)
    } finally {
      setIsWeatherLoading(false)
    }
  }

  // --- Web Audio API Setup ---
  const audioContextRef = useRef<AudioContext | null>(null)

  const toggleSound = async () => {
    // 1. Initialize Context if missing
    if (!audioContextRef.current) {
      const AudioContextClass =
        window.AudioContext || (window as any).webkitAudioContext
      if (AudioContextClass) {
        audioContextRef.current = new AudioContextClass()
      }
    }

    const ctx = audioContextRef.current

    // 2. CRITICAL: Resume context immediately on user interaction
    if (ctx && ctx.state === 'suspended') {
      try {
        await ctx.resume()
      } catch (err) {
        console.error('Failed to resume audio context:', err)
      }
    }

    const newState = !isSoundEnabled
    setIsSoundEnabled(newState)
    isSoundEnabledRef.current = newState

    // 3. Play test sound
    if (newState) {
      playAlertSound(true)
    }
  }

  const playAlertSound = (isTest = false) => {
    try {
      const ctx = audioContextRef.current
      if (!ctx) return

      // Extra safety resume
      if (ctx.state === 'suspended') {
        ctx.resume()
      }

      const now = ctx.currentTime

      // Nodes Creation
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      const delay = ctx.createDelay()
      const feedback = ctx.createGain()
      const masterGain = ctx.createGain()

      // --- ECHO EFFECT CHAIN ---
      // Main signal path: Oscillator -> Envelope Gain -> Master Gain -> Destination
      osc.connect(gain)
      gain.connect(masterGain)

      // Delay path: Oscillator -> Envelope Gain -> Delay -> Master Gain
      gain.connect(delay)
      delay.connect(feedback) // Feedback loop start
      feedback.connect(delay) // Feedback loop end
      delay.connect(masterGain)

      masterGain.connect(ctx.destination)

      // Configure Echo
      delay.delayTime.value = 0.25 // 250ms echo delay
      feedback.gain.value = 0.3 // 30% decay per echo
      masterGain.gain.value = 0.8 // Overall volume

      // SOUND DESIGN: "Two-Beat Data Burst" (Beep-Beep)
      osc.type = 'triangle'

      // Beep 1 (0.00s - 0.08s)
      osc.frequency.setValueAtTime(880, now) // Mid pitch
      gain.gain.setValueAtTime(0, now)
      gain.gain.linearRampToValueAtTime(0.2, now + 0.01) // Attack
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08) // Decay

      // Silence Gap (0.08s - 0.12s)

      // Beep 2 (0.12s - 0.20s)
      osc.frequency.setValueAtTime(1200, now + 0.12) // Higher pitch
      gain.gain.setValueAtTime(0, now + 0.12) // Reset volume logic
      gain.gain.linearRampToValueAtTime(0.2, now + 0.13) // Attack
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2) // Decay

      osc.start(now)
      osc.stop(now + 1.5) // Allow time for delay tail to fade out
    } catch (e) {
      console.error('Audio playback failed', e)
    }
  }

  // Load History from Cookie on Mount
  useEffect(() => {
    const savedHistory = Cookies.get('etemp_critical_history')
    if (savedHistory) {
      try {
        setCriticalHistory(JSON.parse(savedHistory))
      } catch (e) {
        console.error('Failed to parse history cookie', e)
      }
    }
  }, [])

  // Initialize with some data and start simulation
  useEffect(() => {
    const initialAlerts = Array.from({ length: 5 }, () => generateRandomAlert())
    setAlerts(initialAlerts)

    const interval = setInterval(() => {
      const newAlert = generateRandomAlert()

      // 1. Play Sound (if enabled)
      if (isSoundEnabledRef.current) {
        playAlertSound()
      }

      // 2. Update Alerts
      setAlerts(prev => {
        const updated = [...prev, newAlert]
        const finalAlerts =
          updated.length > 30 ? updated.slice(updated.length - 30) : updated

        // --- CHART UPDATE LOGIC ---
        // Calculate critical count from the *current* set of active alerts
        const criticalCount = finalAlerts.filter(
          a => a.status === 'CRITICAL'
        ).length

        const now = new Date()
        const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now
          .getMinutes()
          .toString()
          .padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`

        setCriticalHistory(prevHistory => {
          const newPoint = { time: timeStr, count: criticalCount }
          // Keep last 15 points
          const newHistory = [...prevHistory, newPoint].slice(-15)

          // Save to Cookie (expires in 1 day)
          Cookies.set('etemp_critical_history', JSON.stringify(newHistory), {
            expires: 1
          })

          return newHistory
        })

        return finalAlerts
      })

      // 3. Auto-Focus Logic
      if (autoFocusRef.current) {
        setSelectedAlert(newAlert)
      }
    }, 8000)

    return () => clearInterval(interval)
  }, [])

  // Effect to call Gemini service when an alert is selected
  useEffect(() => {
    if (!selectedAlert) {
      setAnalysis(null)
      return
    }

    setAnalysis({
      unitId: selectedAlert.unitId,
      analysis: '',
      recommendation: '',
      loading: true
    })

    let isCancelled = false

    const getAnalysis = async () => {
      const result = await analyzeAlertWithGemini(selectedAlert)
      if (!isCancelled) {
        setAnalysis({
          unitId: selectedAlert.unitId,
          analysis: result.analysis,
          recommendation: result.recommendation,
          loading: false
        })
      }
    }

    getAnalysis()

    return () => {
      isCancelled = true
    }
  }, [selectedAlert])

  // --- Filter Logic ---
  const filteredAlerts = useMemo(() => {
    return alerts
      .slice()
      .reverse()
      .filter(alert => {
        // 1. Search Filter
        const searchLower = searchTerm.toLowerCase()
        const matchesSearch =
          alert.unitId.toLowerCase().includes(searchLower) ||
          alert.locationName.toLowerCase().includes(searchLower)

        // 2. Status Filter
        const matchesStatus =
          filterStatus === 'ALL' || alert.status === filterStatus

        return matchesSearch && matchesStatus
      })
  }, [alerts, searchTerm, filterStatus])

  const handleMarkerSelect = (alert: FreezerAlert) => {
    setSelectedAlert(alert)
  }

  return (
    <div className='flex h-screen w-screen bg-slate-950 text-slate-200 font-sans selection:bg-cyan-500 selection:text-white overflow-hidden relative'>
      {/* LEFT Sidebar / HUD */}
      <div
        className={`absolute left-0 top-0 h-full w-96 flex flex-col border-r border-slate-800 bg-slate-900/70 backdrop-blur-xl z-[2000] shadow-2xl transition-all duration-300 ease-in-out transform ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-96'
        }`}
      >
        <div className='p-4 border-b border-slate-800'>
          <div className='flex items-center gap-3 mb-2'>
            <div className='p-2 bg-cyan-500/10 rounded-lg'>
              <Snowflake className='w-5 h-5 text-cyan-400' />
            </div>
            <h1 className='text-2xl font-bold bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent'>
              SMTrack
            </h1>
          </div>
          <div className='flex justify-between items-end mt-1'>
            <p className='text-[10px] text-slate-500 uppercase tracking-widest font-semibold pl-1'>
              System Online
            </p>
            <p className='text-xs font-mono text-cyan-400/80 font-bold tracking-tight'>
              {currentTime.toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short'
              })}{' '}
              • {currentTime.toLocaleTimeString('en-GB', { hour12: false })}
            </p>
          </div>
        </div>

        {/* Selected Unit Details */}
        <div className='flex-1 overflow-y-auto p-4 space-y-4'>
          {selectedAlert ? (
            <div className='space-y-4 animate-in fade-in slide-in-from-left-4 duration-300'>
              <div className='bg-slate-800/50 p-4 rounded-xl border border-slate-700/50 relative overflow-hidden group'>
                <div className='absolute top-0 left-0 w-1 h-full bg-cyan-500'></div>
                <div className='flex justify-between items-start'>
                  <div>
                    <h2 className='text-2xl font-mono font-bold text-white'>
                      {selectedAlert.unitId}
                    </h2>
                    <div className='flex items-center gap-1 text-slate-400 text-sm mt-1'>
                      <MapPin className='w-3 h-3' />
                      {selectedAlert.locationName}
                    </div>
                  </div>
                  <div
                    className={`px-3 py-1 rounded-full text-xs font-bold border ${
                      selectedAlert.status === 'CRITICAL'
                        ? 'bg-red-500/20 text-red-400 border-red-500/50'
                        : 'bg-orange-500/20 text-orange-400 border-orange-500/50'
                    }`}
                  >
                    {selectedAlert.status}
                  </div>
                </div>
                <div className='grid grid-cols-2 gap-2'>
                  <div className='bg-slate-900/50 p-3 rounded-lg text-center'>
                    <p className='text-xs text-slate-500 mb-1'>CURRENT</p>
                    <p
                      className={`text-2xl font-bold ${
                        selectedAlert.currentTemp > selectedAlert.maxTemp
                          ? 'text-red-400'
                          : 'text-cyan-400'
                      }`}
                    >
                      {selectedAlert.currentTemp}°
                    </p>
                  </div>
                  <div className='bg-slate-900/50 p-3 rounded-lg text-center'>
                    <p className='text-xs text-slate-500 mb-1'>TARGET</p>
                    <p className='text-2xl font-bold text-slate-300'>
                      {selectedAlert.maxTemp}°
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className='h-full flex flex-col items-center justify-center text-slate-600 space-y-4 opacity-50'>
              <Activity className='w-16 h-16' />
              <p className='text-sm text-center'>
                Select a pulsing node on the map
                <br />
                for detailed analysis.
              </p>
            </div>
          )}
        </div>

        {/* Live Feed List */}
        <div className='h-2/5 border-t border-slate-800 p-4 overflow-hidden flex flex-col'>
          <div className='flex flex-col gap-3 mb-3'>
            {/* Header Row */}
            <div className='flex items-center justify-between'>
              <h3 className='text-xs font-bold text-slate-500 flex items-center gap-2'>
                SIGNAL FEED
                <span className='text-slate-600'>
                  ({filteredAlerts.length})
                </span>
              </h3>

              <div className='flex items-center gap-2'>
                <button
                  title={isSoundEnabled ? 'Mute Sound' : 'Enable Sound'}
                  onClick={toggleSound}
                  className={`px-2 py-1 rounded border transition-all ${
                    isSoundEnabled
                      ? 'bg-cyan-500/10 border-cyan-500/50 text-cyan-400'
                      : 'bg-slate-800 border-slate-700 text-slate-500'
                  }`}
                >
                  {isSoundEnabled ? (
                    <Volume2 className='w-4 h-4' />
                  ) : (
                    <VolumeX className='w-4 h-4' />
                  )}
                </button>
                <button
                  title={autoFocus ? 'Disable Auto-Focus' : 'Enable Auto-Focus'}
                  onClick={toggleAutoFocus}
                  className={`flex items-center gap-2 px-2 py-1 rounded border transition-all ${
                    autoFocus
                      ? 'bg-cyan-500/10 border-cyan-500/50 text-cyan-400'
                      : 'bg-slate-800 border-slate-700 text-slate-500'
                  }`}
                >
                  <ScanEye className='w-4 h-4' />
                </button>
              </div>
            </div>

            {/* Search & Filter Row */}
            <div className='space-y-2'>
              {/* Search Input */}
              <div className='relative'>
                <Search className='absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500' />
                <input
                  type='text'
                  placeholder='Search Unit ID or Location...'
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  className='w-full bg-slate-900 border border-slate-700 rounded-md py-1.5 pl-8 pr-3 text-xs text-slate-200 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 placeholder:text-slate-600 transition-all'
                />
              </div>

              {/* Filter Tabs */}
              <div className='flex gap-1'>
                {[
                  { id: 'ALL', label: 'ALL', count: alerts.length },
                  {
                    id: 'CRITICAL',
                    label: 'CRIT',
                    count: alerts.filter(a => a.status === 'CRITICAL').length
                  },
                  {
                    id: 'WARNING',
                    label: 'WARN',
                    count: alerts.filter(a => a.status === 'WARNING').length
                  }
                ].map(tab => (
                  <button
                    key={tab.id}
                    title={`Show ${tab.label} Alerts`}
                    onClick={() => setFilterStatus(tab.id as any)}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-1 text-[10px] font-bold rounded border transition-all ${
                      filterStatus === tab.id
                        ? tab.id === 'CRITICAL'
                          ? 'bg-red-500/20 border-red-500/50 text-red-400'
                          : tab.id === 'WARNING'
                          ? 'bg-orange-500/20 border-orange-500/50 text-orange-400'
                          : 'bg-cyan-500/20 border-cyan-500/50 text-cyan-400'
                        : 'bg-slate-900 border-slate-800 text-slate-500 hover:bg-slate-800'
                    }`}
                  >
                    {tab.label}
                    <span
                      className={`px-1 rounded-sm text-[9px] ${
                        filterStatus === tab.id ? 'bg-black/20' : 'bg-slate-800'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* List */}
          <div className='space-y-2 overflow-y-auto pr-2 custom-scrollbar flex-1'>
            {filteredAlerts.length > 0 ? (
              filteredAlerts.map(alert => (
                <div
                  key={alert.id}
                  title='Click to view details'
                  onClick={() => handleMarkerSelect(alert)}
                  className={`flex items-center justify-between p-2 rounded cursor-pointer transition-all hover:bg-slate-800 border-l-2 ${
                    selectedAlert?.id === alert.id
                      ? 'bg-slate-800 border-cyan-500'
                      : 'border-transparent'
                  }`}
                >
                  <div className='flex flex-col'>
                    <span className='text-xs font-mono text-slate-300 flex items-center gap-1'>
                      {alert.unitId}
                    </span>
                    <span className='text-[10px] text-slate-500 truncate w-32'>
                      {alert.locationName}
                    </span>
                  </div>
                  <div
                    className={`text-xs font-bold ${
                      alert.status === 'CRITICAL'
                        ? 'text-red-400'
                        : 'text-orange-400'
                    }`}
                  >
                    {alert.currentTemp}°C
                  </div>
                </div>
              ))
            ) : (
              <div className='flex flex-col items-center justify-center h-20 text-slate-600 text-xs'>
                <Filter className='w-5 h-5 mb-1 opacity-50' />
                <span>No signals match filters</span>
              </div>
            )}
          </div>
        </div>

        {/* SIDEBAR CHART PANEL */}
        <div className='mt-auto border-t border-slate-800'>
          <CriticalTrendChart
            data={criticalHistory}
            isVisible={isChartVisible}
            onToggleVisibility={() => setIsChartVisible(!isChartVisible)}
          />
        </div>
      </div>

      {/* RIGHT SIDEBAR (Weather & News) */}
      <div
        className={`absolute right-0 top-0 h-full w-80 flex flex-col border-l border-slate-800 bg-slate-900/70 backdrop-blur-xl z-[2000] shadow-2xl transition-transform duration-300 ease-in-out transform ${
          isRightSidebarOpen ? 'translate-x-0' : 'translate-x-80'
        }`}
      >
        {/* Header */}
        <div className='p-4 border-b border-slate-800 flex justify-between items-center bg-slate-900/50'>
          <div>
            <h2 className='text-sm font-bold text-slate-200 flex items-center gap-2'>
              <CloudSun className='w-4 h-4 text-cyan-400' />
              LOCAL CONDITIONS
            </h2>
            <p className='text-[10px] text-slate-500 uppercase tracking-wider'>
              Real-time Environment Data
            </p>
          </div>
          <button
            title='Refresh Weather & News'
            onClick={() =>
              userLocation &&
              loadWeatherAndNews(userLocation.lat, userLocation.lng)
            }
            className={`p-1.5 rounded-md hover:bg-slate-800 transition-colors ${
              isWeatherLoading ? 'animate-spin text-cyan-400' : 'text-slate-500'
            }`}
          >
            <RefreshCw className='w-3.5 h-3.5' />
          </button>
        </div>

        <div className='flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar'>
          {/* Weather Card */}
          <div className='bg-gradient-to-br from-slate-800 to-slate-900 rounded-xl p-4 border border-slate-700/50 shadow-lg relative overflow-hidden'>
            <div className='absolute top-0 right-0 p-3 opacity-10'>
              <CloudSun className='w-24 h-24 text-white' />
            </div>

            {weather ? (
              <div className='relative z-10'>
                <div className='flex items-start justify-between mb-4'>
                  <div>
                    <h3 className='text-3xl font-bold text-white tracking-tighter'>
                      {weather.temp}
                    </h3>
                    <p className='text-cyan-400 text-sm font-medium'>
                      {weather.condition}
                    </p>
                  </div>
                  <div className='text-right'>
                    <p className='text-xs text-slate-400 font-mono flex items-center justify-end gap-1'>
                      <MapPin className='w-3 h-3' />
                      {weather.location}
                    </p>
                    <p className='text-[10px] text-slate-500 mt-1'>
                      Current Location
                    </p>
                  </div>
                </div>

                <div className='grid grid-cols-2 gap-2 mt-2'>
                  <div className='bg-slate-950/50 p-2 rounded flex items-center gap-2 border border-slate-800'>
                    <Droplets className='w-4 h-4 text-blue-400' />
                    <div>
                      <p className='text-[9px] text-slate-500 uppercase'>
                        Humidity
                      </p>
                      <p className='text-xs font-bold text-slate-300'>
                        {weather.humidity}
                      </p>
                    </div>
                  </div>
                  <div className='bg-slate-950/50 p-2 rounded flex items-center gap-2 border border-slate-800'>
                    <Wind className='w-4 h-4 text-teal-400' />
                    <div>
                      <p className='text-[9px] text-slate-500 uppercase'>
                        Wind
                      </p>
                      <p className='text-xs font-bold text-slate-300'>
                        {weather.wind}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className='h-32 flex flex-col items-center justify-center text-slate-600 gap-2'>
                <div className='animate-pulse bg-slate-800 h-8 w-24 rounded'></div>
                <div className='animate-pulse bg-slate-800 h-4 w-32 rounded'></div>
              </div>
            )}
          </div>

          {/* News Feed */}
          <div>
            <div className='flex items-center gap-2 mb-3 border-b border-slate-800 pb-2'>
              <Newspaper className='w-4 h-4 text-slate-400' />
              <h3 className='text-xs font-bold text-slate-300 tracking-wider'>
                REGIONAL UPDATES
              </h3>
            </div>

            <div className='space-y-3'>
              {news.length > 0 ? (
                news.map((item, idx) => (
                  <div
                    key={idx}
                    title='Click to read article'
                    onClick={() => setSelectedNews(item)}
                    className='block bg-slate-900/50 border border-slate-800 hover:border-slate-600 p-3 rounded-lg transition-all group cursor-pointer'
                  >
                    <div className='flex justify-between items-start mb-1'>
                      <span className='text-[10px] text-cyan-500/80 font-mono px-1.5 py-0.5 rounded bg-cyan-900/20 border border-cyan-900/50'>
                        {item.source}
                      </span>
                      <div className='opacity-0 group-hover:opacity-100 transition-opacity'>
                        <ExternalLink className='w-3 h-3 text-cyan-400' />
                      </div>
                    </div>
                    <h4 className='text-xs font-bold text-slate-300 leading-relaxed mb-1.5 group-hover:text-white transition-colors'>
                      {item.title}
                    </h4>
                    <p className='text-[10px] text-slate-500 flex items-center gap-1'>
                      {item.time}
                    </p>
                  </div>
                ))
              ) : (
                <div className='text-center py-6'>
                  <p className='text-xs text-slate-600'>
                    Scanning local news feeds...
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Area (Map or Grid) */}
      <div
        className={`flex-1 relative bg-slate-900 overflow-hidden h-full w-full transition-all duration-300`}
      >
        {/* Top Right Controls Group: View Mode, Map Style, Right Toggle */}
        <div
          className={`absolute top-6 z-[1000] flex items-center gap-2 transition-all duration-300 ${
            isRightSidebarOpen ? 'right-[21rem]' : 'right-6'
          }`}
        >
          {/* View Mode Switcher */}
          <div className='flex bg-slate-900/70 backdrop-blur rounded-lg border border-slate-700 p-1 shadow-xl'>
            <button
              title='Switch to Full Map View'
              onClick={() => setViewMode('map')}
              className={`px-3 py-1.5 text-xs font-bold rounded flex items-center gap-2 transition-all ${
                viewMode === 'map'
                  ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/50'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Maximize2 className='w-3 h-3' /> FULL
            </button>
            <button
              title='Switch to Grid View'
              onClick={() => setViewMode('grid')}
              className={`px-3 py-1.5 text-xs font-bold rounded flex items-center gap-2 transition-all ${
                viewMode === 'grid'
                  ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/50'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <LayoutGrid className='w-3 h-3' /> GRID
            </button>
          </div>

          {/* Map Style Switcher */}
          <div className='flex bg-slate-900/70 backdrop-blur rounded-lg border border-slate-700 p-1 shadow-xl'>
            <button
              title='Switch to Dark Map Style'
              onClick={() => setMapStyle('dark')}
              className={`px-3 py-1.5 text-xs font-bold rounded flex items-center gap-2 transition-all ${
                mapStyle === 'dark'
                  ? 'bg-slate-700 text-white shadow-lg'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <MapIcon className='w-3 h-3' /> MAP
            </button>
            <button
              title='Switch to Satellite Map Style'
              onClick={() => setMapStyle('satellite')}
              className={`px-3 py-1.5 text-xs font-bold rounded flex items-center gap-2 transition-all ${
                mapStyle === 'satellite'
                  ? 'bg-blue-600 text-white shadow-lg'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Globe className='w-3 h-3' /> SAT
            </button>
          </div>

          {/* Reset Map Button */}
          <div className='p-1 bg-slate-900/70 backdrop-blur rounded-lg border border-slate-700 shadow-xl'>
            <button
              onClick={() => {
                setSelectedAlert(null)
                setMapResetTrigger(prev => prev + 1)
              }}
              title='Reset Map View'
              className='flex items-center justify-center py-0.5 rounded transition-all w-[25px] h-[25px] text-slate-400 hover:text-white'
            >
              <RotateCcw className='w-4 h-4' />
            </button>
          </div>

          {/* Right Sidebar Toggle Button */}
          <div className='p-1 bg-slate-900/70 backdrop-blur rounded-lg border border-slate-700 shadow-xl'>
            <button
              title={
                isRightSidebarOpen
                  ? 'Close Information Panel'
                  : 'Open Information Panel'
              }
              onClick={() => setIsRightSidebarOpen(!isRightSidebarOpen)}
              className={`flex items-center justify-center py-0.5 rounded transition-all w-[25px] h-[25px] ${
                isRightSidebarOpen
                  ? 'bg-cyan-500/10 text-cyan-400'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {isRightSidebarOpen ? (
                <PanelRightClose className='w-4 h-4' />
              ) : (
                <PanelRightOpen className='w-4 h-4' />
              )}
            </button>
          </div>
        </div>

        {/* Left Sidebar Toggle Button */}
        <div
          className={`absolute top-6 z-[1000] transition-all duration-300 ${
            isSidebarOpen ? 'left-96 ml-4' : 'left-6'
          }`}
        >
          <div className='p-1 bg-slate-900/70 backdrop-blur rounded-lg border border-slate-700 shadow-xl'>
            <button
              title={isSidebarOpen ? 'Close Sidebar' : 'Open Sidebar'}
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className={`flex items-center justify-center p-0.5 rounded transition-all w-[25px] h-[25px] text-slate-400 hover:text-white ${
                isSidebarOpen ? 'text-cyan-400' : ''
              }`}
            >
              {isSidebarOpen ? (
                <PanelLeftClose className='w-4 h-4' />
              ) : (
                <PanelLeftOpen className='w-4 h-4' />
              )}
            </button>
          </div>
        </div>

        {/* Conditional Rendering: MAP View */}
        {viewMode === 'map' && (
          <div className='h-full w-full animate-in fade-in duration-500'>
            <MapContainer
              center={[13.0, 101.5]}
              zoom={6}
              scrollWheelZoom={true}
              zoomControl={false}
              className='h-full w-full z-0 outline-none'
              style={{ background: '#0f172a' }}
            >
              <TileLayer
                attribution={MAP_STYLES[mapStyle].attribution}
                url={MAP_STYLES[mapStyle].url}
              />
              <ZoomControl position='bottomright' />
              <MapController
                selectedAlert={selectedAlert}
                onDeselect={() => setSelectedAlert(null)}
                isSidebarOpen={isSidebarOpen}
                resetTrigger={mapResetTrigger}
              />
              {alerts
                .filter(
                  a =>
                    a &&
                    a.coordinates &&
                    typeof a.coordinates.lat === 'number' &&
                    typeof a.coordinates.lng === 'number'
                )
                .map(alert => (
                  <MinimapMarker
                    key={alert.id}
                    alert={alert}
                    isSelected={selectedAlert?.id === alert.id}
                    onSelect={handleMarkerSelect}
                    onDeselect={() => setSelectedAlert(null)}
                  />
                ))}
            </MapContainer>

            {/* Map Overlay Gradients */}
            <div className='absolute top-0 left-0 w-full h-20 bg-gradient-to-b from-slate-950/80 to-transparent pointer-events-none z-[500]'></div>
            <div className='absolute bottom-0 left-0 w-full h-20 bg-gradient-to-t from-slate-950/80 to-transparent pointer-events-none z-[500]'></div>

            {/* Legend */}
            <div
              className={`absolute bottom-8 z-[500] bg-slate-900/70 backdrop-blur border border-slate-700 p-3 rounded-lg text-xs space-y-2 shadow-xl transition-all duration-300 ${
                isRightSidebarOpen ? 'right-80 mr-6' : 'right-6'
              }`}
            >
              <div className='flex items-center gap-2'>
                <span className='w-2 h-2 rounded-full bg-red-500 animate-pulse'></span>
                <span className='text-slate-300'>Critical {'>'} -10°C</span>
              </div>
              <div className='flex items-center gap-2'>
                <span className='w-2 h-2 rounded-full bg-orange-400'></span>
                <span className='text-slate-300'>Warning {'<'} -25°C</span>
              </div>
            </div>
          </div>
        )}

        {/* Conditional Rendering: GRID View */}
        {viewMode === 'grid' && (
          <div
            className={`h-full w-full overflow-y-auto bg-slate-950 p-6 pt-24 animate-in zoom-in-95 duration-300 ${
              isSidebarOpen ? 'pl-96' : ''
            } ${isRightSidebarOpen ? 'pr-80' : ''}`}
          >
            {/* Added padding logic via class interpolation above to prevent overlap */}
            <div className='grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4 pb-20 max-w-7xl mx-auto'>
              {filteredAlerts.length > 0 ? (
                filteredAlerts.map(alert => (
                  <GridMapCard
                    key={alert.id}
                    alert={alert}
                    mapStyle={mapStyle}
                    isSelected={selectedAlert?.id === alert.id}
                    onClick={() => {
                      setSelectedAlert(alert)
                      setViewMode('map')
                    }}
                  />
                ))
              ) : (
                <div className='col-span-full flex flex-col items-center justify-center h-64 text-slate-500'>
                  <LayoutGrid className='w-12 h-12 mb-2 opacity-50' />
                  <p>No units match the current filter.</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* News Reader Modal */}
      {selectedNews && (
        <div className='fixed inset-0 z-[3000] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200'>
          <div className='bg-slate-900 w-full max-w-5xl h-[85vh] border border-slate-700 rounded-xl flex flex-col shadow-2xl relative'>
            {/* Modal Header */}
            <div className='p-4 border-b border-slate-700 flex justify-between items-center bg-slate-800/50 rounded-t-xl'>
              <div className='flex flex-col'>
                <h3 className='text-sm font-bold text-slate-200 line-clamp-1'>
                  {selectedNews.title}
                </h3>
                <div className='flex items-center gap-2 mt-1'>
                  <span className='text-[10px] text-cyan-400 font-mono px-1.5 py-0.5 rounded bg-cyan-900/20 border border-cyan-900/50'>
                    {selectedNews.source}
                  </span>
                  <span className='text-[10px] text-slate-500'>
                    {selectedNews.time}
                  </span>
                </div>
              </div>
              <div className='flex items-center gap-2'>
                <a
                  href={selectedNews.url}
                  target='_blank'
                  rel='noopener noreferrer'
                  title='Open in external browser'
                  className='flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 transition-colors border border-slate-600'
                >
                  <ExternalLink className='w-3.5 h-3.5' />
                  Open in Browser
                </a>
                <button
                  title='Close Modal'
                  onClick={() => setSelectedNews(null)}
                  className='p-1.5 rounded-lg hover:bg-slate-700 text-slate-400 hover:text-white transition-colors'
                >
                  <X className='w-5 h-5' />
                </button>
              </div>
            </div>

            {/* Modal Body / Iframe */}
            <div className='flex-1 bg-white relative rounded-b-xl overflow-hidden'>
              {/* Warning Overlay for X-Frame-Options */}
              <div className='absolute top-0 left-0 w-full p-2 bg-yellow-100/90 text-yellow-800 text-[10px] flex justify-center items-center gap-2 z-10'>
                <AlertCircle className='w-3 h-3' />
                <span>
                  Note: Some news sites may block previewing inside the app. If
                  blank, please use "Open in Browser".
                </span>
              </div>
              <iframe
                src={selectedNews.url}
                className='w-full h-full border-none'
                title='News Reader'
                sandbox='allow-same-origin allow-scripts allow-popups allow-forms'
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default DashboardLayout
