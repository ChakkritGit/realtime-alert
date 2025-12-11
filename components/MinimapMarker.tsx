import React, { useEffect, useRef, useMemo } from 'react'
import { Marker, Tooltip, Popup } from 'react-leaflet'
import L from 'leaflet'
import { FreezerAlert } from '../types'
import { X, Thermometer, MapPin, Crosshair, ArrowRight } from 'lucide-react'

interface MinimapMarkerProps {
  alert: FreezerAlert
  isSelected: boolean
  onSelect: (alert: FreezerAlert) => void
  onDeselect: () => void
}

const MinimapMarker: React.FC<MinimapMarkerProps> = ({
  alert,
  isSelected,
  onSelect,
  onDeselect
}) => {
  const markerRef = useRef<L.Marker>(null)

  // FIX: Use a ref to track selection state inside event handlers (solves stale closure issue)
  const isSelectedRef = useRef(isSelected)

  // Update ref whenever prop changes
  useEffect(() => {
    isSelectedRef.current = isSelected
  }, [isSelected])

  // Sync Leaflet Popup state with React State
  useEffect(() => {
    const marker = markerRef.current
    if (marker) {
      if (isSelected) {
        // Open popup when selected
        marker.openPopup()
        // CRITICAL: Force close tooltip when popup opens to prevent overlap
        marker.closeTooltip()
      } else {
        marker.closePopup()
      }
    }
  }, [isSelected])

  // Determine color based on severity/temp deviation
  const colorClass =
    alert.status === 'CRITICAL' ? 'bg-red-500' : 'bg-orange-400'
  const glowClass = alert.status === 'CRITICAL' ? 'bg-red-500' : 'bg-orange-400'
  const textClass =
    alert.status === 'CRITICAL' ? 'text-red-400' : 'text-orange-400'

  // Optimization: Memoize the icon creation to prevent unnecessary DOM reconstruction by Leaflet
  const customIcon = useMemo(() => {
    const iconHtml = `
      <div class="relative flex items-center justify-center w-6 h-6">
        <span class="absolute inline-flex h-full w-full rounded-full ${glowClass} opacity-75 animate-ping"></span>
        <span class="relative inline-flex rounded-full h-3 w-3 ${colorClass} shadow-[0_0_10px_rgba(255,0,0,0.8)]"></span>
      </div>
    `

    return L.divIcon({
      className: 'bg-transparent border-none',
      html: iconHtml,
      iconSize: [24, 24],
      iconAnchor: [12, 12]
    })
  }, [colorClass, glowClass]) // Only recreate if status color changes

  return (
    <Marker
      ref={markerRef}
      position={[alert.coordinates.lat, alert.coordinates.lng]}
      icon={customIcon}
      eventHandlers={{
        click: e => {
          // IMPORTANT: Prevent map background click from triggering (which deselects)
          L.DomEvent.stopPropagation(e.originalEvent)
          onSelect(alert)
          // Immediately close tooltip on click
          e.target.closeTooltip()
        },
        mouseover: e => {
          // FIX: Check the REF value, not the stale prop
          if (isSelectedRef.current) {
            e.target.closeTooltip()
            return // Stop hover effect if selected
          }

          const marker = markerRef.current
          if (marker) {
            const el = marker.getElement()
            if (el) el.classList.add('marker-hover')
            marker.setZIndexOffset(100) // Bring to front on hover
          }
        },
        mouseout: () => {
          const marker = markerRef.current
          if (marker) {
            const el = marker.getElement()
            if (el) el.classList.remove('marker-hover')
            marker.setZIndexOffset(0) // Reset z-index
          }
        }
      }}
    >
      {/* Tooltip for Hover - Minimalist Dark Theme */}
      <Tooltip
        direction='top'
        offset={[0, -16]}
        opacity={1}
        className={`custom-tooltip ${isSelected ? 'hidden-tooltip' : ''}`}
      >
        <div className='flex rounded overflow-hidden min-w-[180px]'>
          {/* Status Strip */}
          <div
            className={`w-1 ${
              alert.status === 'CRITICAL' ? 'bg-red-500' : 'bg-orange-400'
            }`}
          ></div>

          <div className='flex-1 p-2.5'>
            {/* Header */}
            <div className='flex items-center justify-between gap-3 mb-1.5 pb-1.5 border-b border-slate-800'>
              <span className='font-mono font-bold text-cyan-400 text-sm tracking-tight'>
                {alert.unitId}
              </span>
              <span
                className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${
                  alert.status === 'CRITICAL'
                    ? 'bg-red-500/10 text-red-400 border-red-500/20'
                    : 'bg-orange-500/10 text-orange-400 border-orange-500/20'
                }`}
              >
                {alert.status}
              </span>
            </div>

            {/* Content Grid */}
            <div className='flex items-center justify-between mb-2'>
              <div className='flex flex-col'>
                <span className='text-[9px] text-slate-500 uppercase font-semibold'>
                  Current
                </span>
                <div
                  className={`text-base font-bold leading-tight flex items-center gap-1 ${textClass}`}
                >
                  <Thermometer className='w-3.5 h-3.5' />
                  {alert.currentTemp}°
                </div>
              </div>
              <div className='flex flex-col items-end'>
                <span className='text-[9px] text-slate-500 uppercase font-semibold'>
                  Limit
                </span>
                <span className='text-sm font-bold text-slate-400 leading-tight'>
                  {alert.maxTemp}°
                </span>
              </div>
            </div>

            {/* Location Footer */}
            <div className='flex items-center gap-1.5 text-[10px] text-slate-400 truncate mt-1 pt-1 border-t border-slate-800/50'>
              <MapPin className='w-3 h-3 text-slate-600 flex-shrink-0' />
              <span className='truncate max-w-[150px]'>
                {alert.locationName}
              </span>
            </div>
          </div>
        </div>
      </Tooltip>

      {/* Popup for Click - Detailed View */}
      <Popup
        offset={[0, -14]}
        closeButton={false}
        autoPan={false}
        className='custom-popup'
      >
        <div className='flex flex-col gap-2 p-1'>
          {/* Header */}
          <div className='flex justify-between items-start border-b border-slate-700 pb-2 mb-1'>
            <div>
              <h3 className='font-bold text-slate-100 text-base flex items-center gap-2'>
                {alert.unitId}
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full border ${
                    alert.status === 'CRITICAL'
                      ? 'border-red-500/50 bg-red-500/10 text-red-400'
                      : 'border-orange-500/50 bg-orange-500/10 text-orange-400'
                  }`}
                >
                  {alert.status}
                </span>
              </h3>
              <p className='text-xs text-slate-400 flex items-center gap-1 mt-0.5'>
                <MapPin className='w-3 h-3' />
                {alert.locationName}
              </p>
            </div>
            <button
              title='Close Popup'
              onClick={e => {
                // Prevent click from bubbling to map (which deselects)
                e.stopPropagation()
                onDeselect()
              }}
              className='text-slate-500 hover:text-white transition-colors p-1 rounded hover:bg-slate-700'
            >
              <X className='w-4 h-4' />
            </button>
          </div>

          {/* Stats */}
          <div className='grid grid-cols-2 gap-2'>
            <div className='bg-slate-900/50 p-2 rounded border border-slate-700/50'>
              <p className='text-[10px] text-slate-500 uppercase font-bold tracking-wider'>
                Temperature
              </p>
              <p
                className={`text-xl font-bold flex items-center gap-1 mt-0.5 ${textClass}`}
              >
                <Thermometer className='w-4 h-4' />
                {alert.currentTemp}°C
              </p>
            </div>
            <div className='bg-slate-900/50 p-2 rounded border border-slate-700/50'>
              <p className='text-[10px] text-slate-500 uppercase font-bold tracking-wider'>
                Threshold
              </p>
              <p className='text-xl font-bold text-slate-300 mt-0.5'>
                {alert.maxTemp}°C
              </p>
            </div>
          </div>

          {/* Action Hint */}
          <div className='mt-1 flex justify-end'>
            <div className='text-[10px] text-cyan-500 flex items-center gap-1 animate-pulse'>
              Analyzing data...
            </div>
          </div>
        </div>
      </Popup>
    </Marker>
  )
}

// Optimization: React.memo prevents re-render if props (alert/selection) haven't changed
export default React.memo(MinimapMarker)
