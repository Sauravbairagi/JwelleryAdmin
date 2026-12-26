export interface MetalPurityConfig {
  defaultPurity: string;
  purities: string[];
  ratePlaceholder: string;
}

export const METAL_PURITY_CONFIG: Record<string, MetalPurityConfig> = {
  gold: {
    defaultPurity: "22K",
    purities: ["24K", "22K", "18K", "14K", "9K"],
    ratePlaceholder: "e.g., 7500",
  },
  silver: {
    defaultPurity: "925",
    purities: ["999", "925", "900", "800"],
    ratePlaceholder: "e.g., 95",
  },
  platinum: {
    defaultPurity: "950",
    purities: ["950", "900", "850"],
    ratePlaceholder: "e.g., 3100",
  },
  rose_gold: {
    defaultPurity: "18K",
    purities: ["18K", "14K", "22K", "9K"],
    ratePlaceholder: "e.g., 5800",
  },
  white_gold: {
    defaultPurity: "18K",
    purities: ["18K", "14K", "22K", "9K"],
    ratePlaceholder: "e.g., 5900",
  },
  mixed: {
    defaultPurity: "18K",
    purities: ["22K", "18K", "14K", "925", "950"],
    ratePlaceholder: "e.g., 5000",
  },
};

export const ALL_PURITIES = Array.from(
  new Set(Object.values(METAL_PURITY_CONFIG).flatMap((cfg) => cfg.purities))
);

export const RATE_SOURCE_OPTIONS = [
  "IBJA",
  "MCX",
  "MMTC-PAMP",
  "Local Bullion Market",
  "Manual Atelier Update",
];

export function getPurityOptionsForMetal(metal: string): string[] {
  return METAL_PURITY_CONFIG[metal]?.purities ?? ALL_PURITIES;
}

export function getDefaultPurityForMetal(metal: string): string {
  return METAL_PURITY_CONFIG[metal]?.defaultPurity ?? "22K";
}

export function getRatePlaceholderForMetal(metal: string): string {
  return METAL_PURITY_CONFIG[metal]?.ratePlaceholder ?? "e.g., 5000";
}
