import { FreezerAlert } from '../types'

// Approximate bounds for Thailand
const TH_BOUNDS = {
  minLat: 5.6,
  maxLat: 20.4,
  minLng: 97.3,
  maxLng: 105.6
}

// Adjusted coordinates to be more inland/central to safe zones to prevent sea-spawning with the random offset
const CITIES = [
  { name: 'Bangkok', lat: 13.7563, lng: 100.5018 },
  { name: 'Chiang Mai', lat: 18.7883, lng: 98.9853 },
  { name: 'Phuket', lat: 7.98, lng: 98.36 }, // Moved to Thalang (Center North of Island)
  { name: 'Khon Kaen', lat: 16.4322, lng: 102.8236 },
  { name: 'Chonburi', lat: 13.3611, lng: 101.02 }, // Moved East of Pattaya/City to industrial zone
  { name: 'Hat Yai', lat: 7.0084, lng: 100.4747 },
  { name: 'Nakhon Ratchasima', lat: 14.9799, lng: 102.0978 },
  { name: 'Udon Thani', lat: 17.4156, lng: 102.7872 },
  { name: 'Surat Thani', lat: 9.1, lng: 99.25 }, // Moved slightly inland (West)
  { name: 'Ubon Ratchathani', lat: 15.2448, lng: 104.8473 }
]

export const generateRandomAlert = (): FreezerAlert => {
  const baseCity = CITIES[Math.floor(Math.random() * CITIES.length)]

  // Reduced spread factor from 1.5 to 0.2 degrees (approx 22km)
  // This keeps points reasonably close to the city center (land)
  const spreadFactor = 0.2
  const offsetLat = (Math.random() - 0.5) * spreadFactor
  const offsetLng = (Math.random() - 0.5) * spreadFactor

  const currentTemp =
    Math.random() > 0.5
      ? -5 + Math.random() * 10 // Too warm (e.g., -4 to +5)
      : -30 - Math.random() * 5 // Too cold (e.g., -35)

  const isHot = currentTemp > -10

  return {
    id: Math.random().toString(36).substring(7),
    unitId: `FZ-${Math.floor(Math.random() * 9000) + 1000}`,
    locationName: `${baseCity.name} Distribution Center ${
      Math.floor(Math.random() * 5) + 1
    }`,
    coordinates: {
      lat: baseCity.lat + offsetLat,
      lng: baseCity.lng + offsetLng
    },
    currentTemp: parseFloat(currentTemp.toFixed(1)),
    minTemp: -25,
    maxTemp: -15,
    timestamp: new Date(),
    status: isHot ? 'CRITICAL' : 'WARNING'
  }
}
