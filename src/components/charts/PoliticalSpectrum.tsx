import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Info } from 'lucide-react';
import { SourcePublication } from '../../types';
import { getLeanDisplay } from '../../utils/format';

interface PoliticalSpectrumProps {
  sources: SourcePublication[];
  highlightedSourceIds?: string[];
}

export const PoliticalSpectrum: React.FC<PoliticalSpectrumProps> = ({
  sources,
  highlightedSourceIds,
}) => {
  const [selectedSource, setSelectedSource] = useState<SourcePublication | null>(
    sources[0] ?? null
  );

  const displaySources = highlightedSourceIds
    ? sources.filter((s) => highlightedSourceIds.includes(s.id))
    : sources;

  return (
    <div className="bg-[#111111] border border-[#242424] rounded-xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-[#FFFFFF]">
            Редакцийн хандлагын спектр (Жишээ загвар)
          </h3>
          <p className="text-xs text-[#A0A0A0] mt-0.5">
            Анхаар: Доорх байрлалууд нь прототипийн загвар жишээ бөгөөд баталгаажсан улс төрийн дүгнэлт биш.
          </p>
        </div>
        <span className="text-[11px] font-mono text-[#707070] whitespace-nowrap">
          ЗҮҮН — ТӨВ — БАРУУН
        </span>
      </div>

      {/* Horizontal Spectrum Bar */}
      <div className="pt-4 pb-2">
        <div className="flex justify-between text-[11px] font-semibold tracking-wider text-[#A0A0A0] mb-3">
          <span>ЗҮҮН</span>
          <span className="text-[#FFFFFF]">ТӨВ</span>
          <span className="text-[#4690FF]">БАРУУН</span>
        </div>

        <div className="relative h-12 bg-[#0A0A0A] border border-[#242424] rounded-lg flex items-center px-3">
          {/* Center hairline */}
          <div className="absolute left-1/2 top-0 bottom-0 w-px bg-[#242424]" />
          <div className="w-full h-1 bg-gradient-to-r from-[#707070] via-[#FFFFFF]/40 to-[#2878FF] rounded-full" />

          {displaySources.map((src, index) => {
            // Map -100..+100 to 6%..94%
            const pct = Math.min(94, Math.max(6, ((src.leanPosition + 100) / 200) * 88 + 6));
            const isSelected = selectedSource?.id === src.id;
            // Slight vertical stagger to avoid overlap when values are close
            const verticalOffset = index % 2 === 0 ? '-translate-y-1.5' : 'translate-y-1.5';

            return (
              <button
                key={src.id}
                type="button"
                onClick={() => setSelectedSource(src)}
                style={{ left: `${pct}%` }}
                title={`${src.name} — ${getLeanDisplay(src.lean)}`}
                className={`absolute -translate-x-1/2 ${verticalOffset} px-2 py-1 rounded text-[10px] font-mono font-semibold border transition-all cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? 'z-20 bg-[#2878FF] border-[#4690FF] text-white scale-105 shadow-lg'
                    : 'z-10 bg-[#161616] border-[#242424] text-[#FFFFFF] hover:border-[#2878FF]'
                }`}
              >
                {src.shortCode}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Source Detail Card */}
      {selectedSource && (
        <div className="bg-[#0A0A0A] border border-[#242424] rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#A0A0A0]">
              <span className="text-sm font-bold text-[#FFFFFF]">{selectedSource.name}</span>
              <span aria-hidden="true">·</span>
              <span>{selectedSource.country}</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#4690FF]">{getLeanDisplay(selectedSource.lean)}</span>
            </div>
            <p className="text-xs text-[#A0A0A0] leading-relaxed">{selectedSource.description}</p>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <div className="text-right">
              <div className="text-[11px] text-[#707070]">Жишээ баримт</div>
              <div className="text-sm font-mono font-semibold text-[#FFFFFF] tabular-nums">
                {selectedSource.factualityDemoScore} / 100
              </div>
            </div>
            <Link
              to={`/sources/${selectedSource.id}`}
              className="px-3 py-2 text-xs font-medium bg-[#161616] hover:bg-[#242424] border border-[#242424] rounded-md text-[#FFFFFF] transition-colors whitespace-nowrap"
            >
              Дэлгэрэнгүй
            </Link>
          </div>
        </div>
      )}

      <div className="flex items-start gap-2 text-[11px] text-[#707070] pt-1">
        <Info className="w-3.5 h-3.5 text-[#2878FF] shrink-0 mt-0.5" />
        <span>
          Аргачлалын тайлбар: Редакцийн өнцөг ба баримтын нарийвчлал нь тусдаа ойлголтууд юм. Бодит системд үүнийг олон талт редакцийн зөвлөл, үгийн сонголтын шинжилгээ болон эх сурвалжийн ишлэлийн судалгаагаар тодорхойлно.
        </span>
      </div>
    </div>
  );
};
