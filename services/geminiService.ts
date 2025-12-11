import { GoogleGenAI, Type } from '@google/genai'
import { FreezerAlert, WeatherData, NewsItem } from '../types'

// Initialize Gemini Client
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY })

export const analyzeAlertWithGemini = async (
  alert: FreezerAlert
): Promise<{ analysis: string; recommendation: string }> => {
  const prompt = `
    Analyze the following freezer unit alert from a cold chain logistics network in Thailand.

    Alert Data:
    - Unit ID: ${alert.unitId}
    - Location: ${alert.locationName} (Lat: ${alert.coordinates.lat}, Lng: ${
    alert.coordinates.lng
  })
    - Current Temperature: ${alert.currentTemp}°C
    - Target Temperature Range: ${alert.minTemp}°C to ${alert.maxTemp}°C
    - Anomaly Detected: ${
      alert.currentTemp > alert.maxTemp
        ? 'Temperature too HIGH (Thawing Risk)'
        : 'Temperature too LOW (Energy Waste/Freezer Burn Risk)'
    }
    
    Your Task:
    1.  **Analysis**: Provide a brief, technical analysis of the potential cause (e.g., mechanical, electrical, environmental). Consider the impact of a tropical climate like Thailand's.
    2.  **Recommendation**: Provide one immediate, actionable recommendation for an on-site technician.
  `

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            analysis: {
              type: Type.STRING,
              description:
                'Brief technical analysis of the potential failure cause. Max 2 sentences.'
            },
            recommendation: {
              type: Type.STRING,
              description:
                'A single, actionable recommendation for the on-site team. Max 1 sentence.'
            }
          },
          required: ['analysis', 'recommendation']
        }
      }
    })

    const text = response.text
    if (!text) throw new Error('No response from AI')

    const json = JSON.parse(text.trim())
    return {
      analysis: json.analysis || 'Analysis unavailable.',
      recommendation: json.recommendation || 'Check equipment immediately.'
    }
  } catch (error) {
    console.error('Gemini Error:', error)
    return {
      analysis: 'Unable to connect to AI diagnostic node.',
      recommendation:
        'Perform manual hardware inspection and check network connectivity.'
    }
  }
}

export const fetchWeatherAndNews = async (
  lat: number,
  lng: number
): Promise<{ weather: WeatherData | null; news: NewsItem[] }> => {
  const prompt = `
    I am a logistics manager in Thailand at coordinates ${lat}, ${lng}.
    
    Task 1: Search for the CURRENT weather conditions specifically at these coordinates (Temperature, Condition, Humidity, Wind).
    Task 2: Search for 3 recent short news headlines related to Weather, Floods, or Logistics in Thailand.
    
    Return the result strictly as a JSON object with this structure:
    {
      "weather": {
        "temp": "XX°C",
        "condition": "Short description (e.g. Partly Cloudy)",
        "humidity": "XX%",
        "wind": "XX km/h",
        "location": "District/City Name"
      },
      "news": [
        {
          "title": "Headline 1",
          "time": "e.g. 2 hours ago",
          "source": "Source Name"
        }
      ]
    }
  `

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }]
        // Note: responseMimeType JSON is not fully compatible with googleSearch in all cases, so we parse manually
      }
    })

    // 1. Extract Sources from Grounding Metadata
    const groundingChunks =
      response.candidates?.[0]?.groundingMetadata?.groundingChunks || []
    const webSources = groundingChunks
      .map((chunk: any) => chunk.web?.uri)
      .filter((uri: string | undefined) => uri)

    // 2. Parse JSON from text
    const text = response.text || ''
    // Find JSON block start/end
    const jsonStart = text.indexOf('{')
    const jsonEnd = text.lastIndexOf('}')

    if (jsonStart !== -1 && jsonEnd !== -1) {
      const jsonStr = text.substring(jsonStart, jsonEnd + 1)
      const data = JSON.parse(jsonStr)

      // Map URLs to news items if available (simple assignment strategy)
      const newsWithUrls = data.news.map((item: NewsItem, index: number) => ({
        ...item,
        url: webSources[index] || webSources[0] || '#'
      }))

      return {
        weather: data.weather,
        news: newsWithUrls
      }
    }

    throw new Error('Failed to parse JSON from Gemini response')
  } catch (error) {
    console.error('Weather/News Error:', error)
    // Return fallback data
    return {
      weather: null,
      news: []
    }
  }
}
