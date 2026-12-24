export interface GeoSelection {
  province_id: string;
  municipality_id: string;
  commune_id: string;
  neighborhood_id: string;
}

export const EMPTY_GEO: GeoSelection = {
  province_id: '',
  municipality_id: '',
  commune_id: '',
  neighborhood_id: '',
};
