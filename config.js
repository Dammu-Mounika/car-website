/* ==========================================================================
   NOCTIS — Site Configuration
   All section heights, chapter ranges, frame counts, paths, callout positions,
   and lineup metadata live here for quick tuning.
   ========================================================================== */

window.NOCTIS_CONFIG = {
  mobileBreakpoint: 768,

  sections: {
    heroHeight: "600vh",
    dismantleHeight: "350vh"
  },

  frames: {
    heroCount: 599,
    dismantleCount: 200,
    heroPreloadGate: 40
  },

  paths: {
    heroDesktop: "assets/frames/hero",
    heroMobile: "assets/frames/hero-mobile",
    dismantleDesktop: "assets/frames/dismantle",
    dismantleMobile: "assets/frames/dismantle-mobile"
  },

  heroFadeOutStart: 0.95,

  hud: {
    maxSpeedKmh: 118,
    maxDistanceKm: 4.2
  },

  heroChapters: [
    { start: 0.0, end: 0.12 },
    { start: 0.22, end: 0.40 },
    { start: 0.50, end: 0.68 },
    { start: 0.80, end: 1.0 }
  ],

  /* Percentage coordinates over the dismantle sticky stage */
  dismantleCallouts: [
    {
      id: "body",
      label: "BODY",
      text: "Carbon composite monocoque",
      x: 38,
      y: 34,
      align: "left",
      threshold: 0.70
    },
    {
      id: "battery",
      label: "BATTERY",
      text: "110 kWh structural pack",
      x: 45,
      y: 67,
      align: "down",
      threshold: 0.76
    },
    {
      id: "drive",
      label: "DRIVE",
      text: "Dual axial-flux motors, 680 kW",
      x: 72,
      y: 60,
      align: "up",
      threshold: 0.82
    },
    {
      id: "light",
      label: "LIGHT",
      text: "Single-line LED signature",
      x: 87,
      y: 55,
      align: "up",
      threshold: 0.88
    }
  ],

  lineup: [
    {
      id: "gt-e",
      number: "01",
      name: "GT-E",
      tagline: "The grand tourer.",
      image: "assets/cars/gt-e.webp",
      specs: {
        range: "640 km",
        accel: "3.1 s",
        power: "680 kW"
      },
      swatches: [
        { name: "Matte Graphite", hex: "#2A2D33" },
        { name: "Asphalt Black", hex: "#0C0E12" },
        { name: "Fog Titanium", hex: "#6F747D" },
        { name: "Bone Satin", hex: "#DCD8D0" }
      ]
    },
    {
      id: "s",
      number: "02",
      name: "S",
      tagline: "Four doors, no compromise.",
      image: "assets/cars/s.webp",
      specs: {
        range: "600 km",
        accel: "3.6 s",
        power: "520 kW"
      },
      swatches: [
        { name: "Satin Bone", hex: "#E4E0D8" },
        { name: "Matte Graphite", hex: "#2A2D33" },
        { name: "Midnight Slate", hex: "#1B2432" },
        { name: "Obsidian", hex: "#101215" }
      ]
    },
    {
      id: "x",
      number: "03",
      name: "X",
      tagline: "Higher, never heavier.",
      image: "assets/cars/x.webp",
      specs: {
        range: "560 km",
        accel: "4.2 s",
        power: "480 kW"
      },
      swatches: [
        { name: "Midnight Blue", hex: "#162238" },
        { name: "Matte Graphite", hex: "#2A2D33" },
        { name: "Satin Bone", hex: "#E4E0D8" },
        { name: "Basalt", hex: "#181A1E" }
      ]
    },
    {
      id: "r",
      number: "04",
      name: "R",
      tagline: "Built for the track.",
      image: "assets/cars/r.webp",
      specs: {
        range: "420 km",
        accel: "2.4 s",
        power: "900 kW"
      },
      swatches: [
        { name: "Satin Black", hex: "#141619" },
        { name: "Taillight Red", hex: "#9E1B16" },
        { name: "Carbon Raw", hex: "#26282C" },
        { name: "Xenon Silver", hex: "#B8C2CE" }
      ]
    },
    {
      id: "one",
      number: "05",
      name: "ONE",
      tagline: "The future, early.",
      image: "assets/cars/one.webp",
      specs: {
        range: "Concept",
        accel: "Concept",
        power: "Concept"
      },
      swatches: [
        { name: "Liquid Silver", hex: "#C2C6CC" },
        { name: "Asphalt Black", hex: "#0C0E12" },
        { name: "Matte Graphite", hex: "#2A2D33" },
        { name: "Xenon White", hex: "#DCE6F2" }
      ]
    }
  ]
};
