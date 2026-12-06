import type { ProductName } from '../rules/products';
import stream from '../assets/logos/Cribl-Stream-Logo-2C-White.svg';
import edge from '../assets/logos/Cribl-Edge-Logo-2C-White.svg';
import search from '../assets/logos/Cribl-Search-Logo-2C-White.svg';
import lake from '../assets/logos/Cribl-Lake-Logo-2C-White.svg';
import detect from '../assets/logos/Cribl_Detect_Logo_2C_White.svg';
import streamAi from '../assets/logos/Cribl_StreamAI_Logo_2C_White.svg';
import insights from '../assets/logos/Cribl-Insights-Mark-cropped.png';
// Under Vite's 4 KB inline limit: kept a file, like the others, rather than a data: URL.
import guard from '../assets/logos/PROTECT.SECURITY.svg?no-inline';

/**
 * The official product logos (spec "Art plan"), loaded as image URLs. The files in
 * `src/assets/logos/` are byte-for-byte copies of the originals below; never edit them. Insights
 * and Guard have only a mark, so the Products slide sets their name beside it.
 */
export const LOGOS: Record<ProductName, { src: string; mark?: 'insights' | 'guard' }> = {
  Stream: { src: stream },
  Edge: { src: edge },
  Search: { src: search },
  Lake: { src: lake },
  Insights: { src: insights, mark: 'insights' },
  'Stream AI': { src: streamAi },
  Guard: { src: guard, mark: 'guard' },
  Detect: { src: detect },
};

/** Each copied file and the official original it came from (checked byte for byte in a test). */
export const LOGO_FILES: Record<string, string> = {
  'Cribl-Stream-Logo-2C-White.svg': 'inspiration/svg/Cribl-Stream-Logo-2C-White.svg',
  'Cribl-Edge-Logo-2C-White.svg': 'inspiration/svg/Cribl-Edge-Logo-2C-White.svg',
  'Cribl-Search-Logo-2C-White.svg': 'inspiration/svg/Cribl-Search-Logo-2C-White.svg',
  'Cribl-Lake-Logo-2C-White.svg': 'inspiration/svg/Cribl-Lake-Logo-2C-White.svg',
  'Cribl_Detect_Logo_2C_White.svg': 'inspiration/svg/Cribl_Detect_Logo_2C_White.svg',
  'Cribl_StreamAI_Logo_2C_White.svg': 'inspiration/svg/Cribl_StreamAI_Logo_2C_White.svg',
  'Cribl-Insights-Mark-cropped.png': 'inspiration/svg/Cribl-Insights-Mark-cropped.png',
  'PROTECT.SECURITY.svg': 'inspiration/Icons/Icons 2026-12-04 10_57_12/PROTECT.SECURITY.svg',
};
