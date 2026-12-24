import { api } from './api';
import type { GeoItem } from './types';

export async function fetchProvinces(): Promise<GeoItem[]> {
  const data = await api.get<{ success: boolean; provinces: GeoItem[] }>('/geography/provinces');
  return data.provinces;
}

export async function fetchMunicipalities(provinceId?: string): Promise<GeoItem[]> {
  const suffix = provinceId ? `?province_id=${encodeURIComponent(provinceId)}` : '';
  const data = await api.get<{ success: boolean; municipalities: GeoItem[] }>(`/geography/municipalities${suffix}`);
  return data.municipalities;
}

export async function fetchCommunes(municipalityId?: string): Promise<GeoItem[]> {
  const suffix = municipalityId ? `?municipality_id=${encodeURIComponent(municipalityId)}` : '';
  const data = await api.get<{ success: boolean; communes: GeoItem[] }>(`/geography/communes${suffix}`);
  return data.communes;
}

export async function fetchNeighborhoods(communeId?: string): Promise<GeoItem[]> {
  const suffix = communeId ? `?commune_id=${encodeURIComponent(communeId)}` : '';
  const data = await api.get<{ success: boolean; neighborhoods: GeoItem[] }>(`/geography/neighborhoods${suffix}`);
  return data.neighborhoods;
}

export function errorMessage(err: unknown): string {
  if (err instanceof Error && err.message) return err.message;
  return 'Ocorreu um erro inesperado.';
}
