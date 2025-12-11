
export interface Coordinates {
  lat: number;
  lng: number;
}

export interface FreezerAlert {
  id: string;
  unitId: string;
  locationName: string; // e.g., "Warehouse A - Bangkok"
  coordinates: Coordinates;
  currentTemp: number;
  minTemp: number;
  maxTemp: number;
  timestamp: Date;
  status: 'CRITICAL' | 'WARNING';
}

export interface AnalysisResult {
  unitId: string;
  analysis: string;
  recommendation: string;
  loading: boolean;
}

export interface WeatherData {
  temp: string;
  condition: string;
  humidity: string;
  location: string;
  wind: string;
}

export interface NewsItem {
  title: string;
  time: string;
  source: string;
  url?: string;
}
