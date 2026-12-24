import { useEffect, useState } from 'react';
import { fetchCommunes, fetchMunicipalities, fetchNeighborhoods, fetchProvinces } from '../geo';
import type { GeoItem } from '../types';
import { EMPTY_GEO } from './geoTypes';
import type { GeoSelection } from './geoTypes';

interface GeoPickerProps {
  value: GeoSelection;
  onChange: (next: GeoSelection) => void;
  includeNeighborhood?: boolean;
  required?: boolean;
  disabled?: boolean;
}

/**
 * Seleção hierárquica Província → Município → Comuna → Bairro.
 * Os municípios/comunas/bairros são carregados da API conforme a seleção superior.
 */
export function GeoPicker({ value, onChange, includeNeighborhood = true, required = false, disabled = false }: GeoPickerProps) {
  const [provinces, setProvinces] = useState<GeoItem[]>([]);
  const [municipalities, setMunicipalities] = useState<GeoItem[]>([]);
  const [communes, setCommunes] = useState<GeoItem[]>([]);
  const [neighborhoods, setNeighborhoods] = useState<GeoItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      await Promise.resolve();
      if (!active) return;
      try {
        const list = await fetchProvinces();
        if (active) setProvinces(list);
      } catch {
        if (active) setProvinces([]);
      }
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      await Promise.resolve();
      if (!active) return;
      if (!value.province_id) {
        setMunicipalities([]);
        return;
      }
      setLoading(true);
      try {
        const list = await fetchMunicipalities(value.province_id);
        if (active) setMunicipalities(list);
      } catch {
        if (active) setMunicipalities([]);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [value.province_id]);

  useEffect(() => {
    let active = true;
    (async () => {
      await Promise.resolve();
      if (!active) return;
      if (!value.municipality_id) {
        setCommunes([]);
        return;
      }
      try {
        const list = await fetchCommunes(value.municipality_id);
        if (active) setCommunes(list);
      } catch {
        if (active) setCommunes([]);
      }
    })();
    return () => { active = false; };
  }, [value.municipality_id]);

  useEffect(() => {
    let active = true;
    (async () => {
      await Promise.resolve();
      if (!active) return;
      if (!includeNeighborhood || !value.commune_id) {
        setNeighborhoods([]);
        return;
      }
      try {
        const list = await fetchNeighborhoods(value.commune_id);
        if (active) setNeighborhoods(list);
      } catch {
        if (active) setNeighborhoods([]);
      }
    })();
    return () => { active = false; };
  }, [value.commune_id, includeNeighborhood]);

  return (
    <>
      <div className="field">
        <label>
          Província{required && <span className="req">*</span>}
        </label>
        <select
          className="select"
          value={value.province_id}
          disabled={disabled}
          onChange={(e) => onChange({ ...EMPTY_GEO, province_id: e.target.value })}
        >
          <option value="">— Selecionar —</option>
          {provinces.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        {value.province_id && municipalities.length === 0 && !loading && (
          <span className="hint">Sem municípios registados nesta província.</span>
        )}
      </div>

      <div className="field">
        <label>Município</label>
        <select
          className="select"
          value={value.municipality_id}
          disabled={disabled || !value.province_id || municipalities.length === 0}
          onChange={(e) => onChange({ province_id: value.province_id, municipality_id: e.target.value, commune_id: '', neighborhood_id: '' })}
        >
          <option value="">— Selecionar —</option>
          {municipalities.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      </div>

      <div className="field">
        <label>Comuna</label>
        <select
          className="select"
          value={value.commune_id}
          disabled={disabled || !value.municipality_id || communes.length === 0}
          onChange={(e) => onChange({ ...value, commune_id: e.target.value, neighborhood_id: '' })}
        >
          <option value="">— Selecionar —</option>
          {communes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      {includeNeighborhood && (
        <div className="field">
          <label>Bairro</label>
          <select
            className="select"
            value={value.neighborhood_id}
            disabled={disabled || !value.commune_id || neighborhoods.length === 0}
            onChange={(e) => onChange({ ...value, neighborhood_id: e.target.value })}
          >
            <option value="">— Selecionar —</option>
            {neighborhoods.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
          </select>
        </div>
      )}
    </>
  );
}
