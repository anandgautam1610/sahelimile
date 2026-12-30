import { Coordinates } from "../types";

export interface PanIndiaPreset {
  id: string;
  name: string;
  cityName: string;
  source: {
    title: string;
    subtitle: string;
    city: string;
    coordinates: Coordinates;
  };
  destination: {
    title: string;
    subtitle: string;
    city: string;
    coordinates: Coordinates;
  };
}

export const POPULAR_PAN_INDIA_PRESETS: PanIndiaPreset[] = [
  {
    id: "bhopal-pilot",
    name: "Rani Kamalapati ➔ Arera Colony",
    cityName: "Bhopal",
    source: {
      title: "Rani Kamalapati Railway Station (Gate 1)",
      subtitle: "Habibganj, Bhopal, Madhya Pradesh",
      city: "Bhopal",
      coordinates: { lat: 23.2185, lng: 77.4398 },
    },
    destination: {
      title: "Arera Colony (E-6 Sector)",
      subtitle: "Near 10 Number Market, Bhopal",
      city: "Bhopal",
      coordinates: { lat: 23.2098, lng: 77.4278 },
    },
  },
  {
    id: "delhi-nizamuddin",
    name: "Hazrat Nizamuddin ➔ Saket Metro",
    cityName: "Delhi NCR",
    source: {
      title: "Hazrat Nizamuddin Railway Station",
      subtitle: "Central, South East Delhi",
      city: "New Delhi",
      coordinates: { lat: 28.5883, lng: 77.2449 },
    },
    destination: {
      title: "Saket Metro Station (Select CITYWALK)",
      subtitle: "Saket, South Delhi",
      city: "New Delhi",
      coordinates: { lat: 28.5204, lng: 77.2014 },
    },
  },
  {
    id: "mumbai-bkc",
    name: "Bandra Station ➔ BKC G-Block",
    cityName: "Mumbai",
    source: {
      title: "Bandra Terminus Railway Station",
      subtitle: "Bandra East, Western Suburbs",
      city: "Mumbai",
      coordinates: { lat: 19.0622, lng: 77.8465 },
    },
    destination: {
      title: "Bandra Kurla Complex (BKC)",
      subtitle: "G Block, Corporate Hub, Mumbai",
      city: "Mumbai",
      coordinates: { lat: 19.0664, lng: 72.8687 },
    },
  },
  {
    id: "bengaluru-majestic",
    name: "KSR Majestic ➔ Indiranagar 100ft",
    cityName: "Bengaluru",
    source: {
      title: "KSR Bengaluru City Railway Station (Majestic)",
      subtitle: "Kempegowda Metro, Central Bengaluru",
      city: "Bengaluru",
      coordinates: { lat: 12.9784, lng: 77.5684 },
    },
    destination: {
      title: "Indiranagar (100 Feet Road)",
      subtitle: "Near CMH Road Metro, East Bengaluru",
      city: "Bengaluru",
      coordinates: { lat: 12.9719, lng: 77.6412 },
    },
  },
];

// Calculate dynamic Indian Auto-Rickshaw fare (Standard Meter Formula: Base ₹25 + ₹14/km)
export function calculatePanIndiaAutoFare(distanceKm: number): {
  soloFare: number;
  sharedFare: number;
  savings: number;
  distanceKm: number;
  travelTimeMins: number;
} {
  const cleanDist = Math.max(0.8, distanceKm);
  const baseMeter = 25; // covers first 1.5 km
  const perKmRate = 14;
  const rawSolo = baseMeter + Math.max(0, cleanDist - 1.5) * perKmRate;
  const soloFare = Math.max(30, Math.round(rawSolo / 5) * 5); // round to ₹5
  const sharedFare = Math.round((soloFare * 0.5) / 5) * 5;
  const savings = Math.max(0, soloFare - sharedFare);
  const travelTimeMins = Math.max(4, Math.round(cleanDist * 2.8));

  return {
    soloFare,
    sharedFare,
    savings,
    distanceKm: Number(cleanDist.toFixed(1)),
    travelTimeMins,
  };
}
