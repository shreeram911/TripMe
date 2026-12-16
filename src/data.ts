export const cities: Record<string, number[]> = {
  Bagalkot: [75.697, 16.18],
  Goa: [73.83, 15.49],
  Bengaluru: [77.5946, 12.9716],
  Mysuru: [76.6394, 12.2958],
  Coorg: [75.738, 12.424],
  Hampi: [76.46, 15.335],
  Hubballi: [75.124, 15.364],
  Belagavi: [74.497, 15.849],
  Pune: [73.856, 18.52],
  Mumbai: [72.878, 19.076],
  Hyderabad: [78.487, 17.385],
  Chennai: [80.27, 13.08],
  Mangaluru: [74.856, 12.914],
  Gokarna: [74.318, 14.548],
  Udupi: [74.742, 13.34],
  Ooty: [76.695, 11.41],
  Delhi: [77.21, 28.61],
  Jaipur: [75.788, 26.91],
  Agra: [78.008, 27.176],
  Kochi: [76.27, 9.93],
  Munnar: [77.06, 10.09],
};
export const featured = ["Goa", "Hampi", "Coorg", "Mysuru"];
export const guides = [
  "Follow the Mandovi waterfront in Panaji, then wander through the colourful lanes of Fontainhas.",
  "Pair the stone chariot at Vittala Temple with the boulder landscape near the Tungabhadra.",
  "Base yourself in Madikeri for coffee estates, Abbey Falls and a sunset at Raja’s Seat.",
  "Walk the palace district and explore Devaraja Market before heading up Chamundi Hill.",
];
export const places = [
  ["Gokak Falls", 74.78, 16.19, "Waterfall"],
  ["Belgaum Fort", 74.522, 15.858, "Heritage"],
  ["Jamboti", 74.383, 15.708, "Nature"],
  ["Tambdi Surla", 74.252, 15.439, "Temple"],
  ["Badami Caves", 75.684, 15.918, "Heritage"],
  ["Pattadakal", 75.817, 15.949, "Temple"],
  ["Aihole", 75.881, 16.02, "Heritage"],
  ["Srirangapatna Fort", 76.679, 12.425, "Heritage"],
  ["Ranganathittu Bird Sanctuary", 76.656, 12.424, "Nature"],
  ["Channapatna", 77.21, 12.65, "Craft"],
  ["Mysore Palace", 76.655, 12.305, "Heritage"],
  ["Kamal Basadi", 74.5213889, 15.8580556, "Temple"],
  ["Nisargadhama", 75.9375, 12.4458, "Nature"],
  ["Chitradurga Fort", 76.397, 14.216, "Heritage"],
  ["Tungabhadra Dam", 76.34, 15.261, "Nature"],
  ["Dudhsagar viewpoint, Kulem", 74.24, 15.33, "Nature"],
  ["Lonavala", 73.407, 18.754, "Nature"],
  ["Fatehpur Sikri", 77.667, 27.095, "Heritage"],
  ["Baga Beach", 73.75, 15.556, "Beach"],
  ["Virupaksha Temple", 76.46, 15.336, "Temple"],
  ["Abbey Falls", 75.72, 12.455, "Waterfall"],
  ["Chamundi Hill", 76.67, 12.272, "Temple"],
].map(([name, x, y, kind]) => ({
  name: String(name),
  xy: [+x, +y],
  kind: String(kind),
  minutes: 45,
  hours: "",
}));
export type Place = (typeof places)[number];
export const key = (points: number[][]) =>
  points.map((p) => p.join(",")).join(";");
export const routeSchemaURL = "https://router.project-osrm.org";
