// Scene inputs are in display RGB, before bloom, shadows and grain.
export const atmosphere = {
  cloudLeft: [1,.66,.68],
  cloudRight: [.68,.83,1],
  mistTint: [.99,.77,.69],
  bounceLeft: [.38,.18,.33],
  bounceRight: [.12,.26,.56],
  glint: [.42,.31,.11],
  vaporTint: [.2,.23,.45],
};

export const original = {
  ...atmosphere,
  sky: [.093,.079,.205],
  night: [.047,.053,.16],
  horizon: [.75,.65,.87],
  cool: [.12,.27,.69],
  midtone: [.42,.24,.63],
  warm: [.92,.37,.53],
  glowLeft: [1,.205,.22],
  glowRight: [.035,.63,1],
  highlight: [1,.76,.55],
  backLeft: [.54,.26,.58],
  backRight: [.24,.29,.64],
  skyLeft: [.39,.085,.14],
  skyRight: [.02,.17,.35],
  rimLeft: [1,.22,.34],
  rimRight: [.12,.61,1],
};

export type Palette = typeof original;

function rgb(hex: string) {
  return [0, 2, 4].map(i => parseInt(hex.slice(i, i+2),16)/255);
}

export function palette(colors: Record<keyof Omit<Palette, keyof typeof atmosphere>, string> & Partial<Record<keyof typeof atmosphere, string>>): Palette {
  const result = { ...original };
  for (const [name, value] of Object.entries(colors)) result[name as keyof Palette] = rgb(value);
  return result;
}

export const garnet = palette({
    sky: '210e18', night: '3a1824', horizon: '54404a',
    cool: '11787b', midtone: '3c4a4e', warm: '864f5a',
    glowLeft: 'be465a', glowRight: '14d6cf', highlight: '6ce6e2',
    backLeft: '521929', backRight: '005455', skyLeft: '491320', skyRight: '004444',
    rimLeft: 'f39a92', rimRight: '42c9c7',
    cloudLeft: '9e5f68', cloudRight: '279c9d', mistTint: '68c4c2',
    bounceLeft: '742234', bounceRight: '084d4f', glint: '733233', vaporTint: '315857',
  });
