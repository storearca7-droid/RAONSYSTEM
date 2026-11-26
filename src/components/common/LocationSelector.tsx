import React, { useEffect, useState } from 'react';
import {
  BRAZIL_STATES,
  FALLBACK_CITIES_BY_UF,
  fetchCitiesByUF,
} from '../../lib/brazilLocations';

interface LocationSelectorProps {
  stateValue: string;
  cityValue: string;
  onChangeState: (uf: string) => void;
  onChangeCity: (city: string) => void;
  required?: boolean;
  compact?: boolean;
}

const OTHER_CITY_SENTINEL = '__OTHER__';

export const LocationSelector: React.FC<LocationSelectorProps> = ({
  stateValue,
  cityValue,
  onChangeState,
  onChangeCity,
  required = true,
  compact = false,
}) => {
  const normalizedUF = stateValue.trim().toUpperCase();
  const [cities, setCities] = useState<string[]>(
    normalizedUF ? FALLBACK_CITIES_BY_UF[normalizedUF] || [] : []
  );
  const [isLoadingCities, setIsLoadingCities] = useState(false);
  const [isCustomCity, setIsCustomCity] = useState(false);

  useEffect(() => {
    let active = true;

    if (!normalizedUF) {
      setCities([]);
      setIsLoadingCities(false);
      return;
    }

    const fallback = FALLBACK_CITIES_BY_UF[normalizedUF] || [];
    setCities(fallback);
    setIsLoadingCities(true);

    fetchCitiesByUF(normalizedUF)
      .then(loaded => {
        if (!active) return;
        setCities(loaded);
      })
      .finally(() => {
        if (active) setIsLoadingCities(false);
      });

    return () => {
      active = false;
    };
  }, [normalizedUF]);

  const cityInList = Boolean(cityValue && cities.includes(cityValue));

  const handleStateChange = (newUf: string) => {
    onChangeState(newUf);
    setIsCustomCity(false);
    // Reset city when state changes unless user explicitly picks again
    onChangeCity('');
  };

  const handleCitySelectChange = (val: string) => {
    if (val === OTHER_CITY_SENTINEL) {
      setIsCustomCity(true);
      onChangeCity('');
    } else {
      setIsCustomCity(false);
      onChangeCity(val);
    }
  };

  const inputPad = compact ? 'p-2 text-xs' : 'px-3 py-2 text-xs sm:text-sm';

  return (
    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
      {/* Estado FIRST */}
      <div className="sm:col-span-5">
        <label className="block text-xs font-bold text-slate-700 mb-1">
          Estado (UF) {required ? '*' : ''}
        </label>
        <select
          required={required}
          value={normalizedUF}
          onChange={e => handleStateChange(e.target.value)}
          className={`w-full rounded-xl border border-slate-200 bg-white ${inputPad} font-medium text-slate-800 focus:border-orange-500 focus:outline-hidden`}
        >
          <option value="">Selecione o estado...</option>
          {BRAZIL_STATES.map(st => (
            <option key={st.uf} value={st.uf}>
              {st.uf} — {st.name}
            </option>
          ))}
        </select>
      </div>

      {/* Cidade SECOND (auto-loaded from selected Estado) */}
      <div className="sm:col-span-7">
        <div className="flex items-center justify-between mb-1">
          <label className="block text-xs font-bold text-slate-700">
            Cidade {required ? '*' : ''}
          </label>
          {isLoadingCities && (
            <span className="text-[10px] font-medium text-orange-600">
              Carregando cidades...
            </span>
          )}
        </div>

        {!normalizedUF ? (
          <select
            disabled
            value=""
            className={`w-full rounded-xl border border-slate-200 bg-slate-50 ${inputPad} text-slate-400 cursor-not-allowed`}
          >
            <option value="">Selecione o estado primeiro</option>
          </select>
        ) : isCustomCity ? (
          <div className="flex gap-1.5">
            <input
              type="text"
              required={required}
              placeholder="Digite o nome da cidade..."
              value={cityValue}
              onChange={e => onChangeCity(e.target.value)}
              className={`flex-1 rounded-xl border border-slate-200 bg-white ${inputPad} focus:border-orange-500 focus:outline-hidden`}
            />
            <button
              type="button"
              onClick={() => {
                setIsCustomCity(false);
                onChangeCity('');
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
            >
              Lista
            </button>
          </div>
        ) : (
          <select
            required={required}
            value={cityInList ? cityValue : cityValue ? cityValue : ''}
            onChange={e => handleCitySelectChange(e.target.value)}
            className={`w-full rounded-xl border border-slate-200 bg-white ${inputPad} font-medium text-slate-800 focus:border-orange-500 focus:outline-hidden`}
          >
            <option value="">
              {cities.length > 0 ? 'Selecione a cidade...' : 'Carregando cidades...'}
            </option>
            {cityValue && !cityInList && (
              <option value={cityValue}>{cityValue}</option>
            )}
            {cities.map(c => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
            <option value={OTHER_CITY_SENTINEL}>Outra cidade (digitar manualmente)...</option>
          </select>
        )}
      </div>
    </div>
  );
};
