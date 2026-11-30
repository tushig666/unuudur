import React from 'react';

interface CoverageDistributionBarProps {
  left: number;
  center: number;
  right: number;
  showLabels?: boolean;
}

export const CoverageDistributionBar: React.FC<CoverageDistributionBarProps> = ({
  left,
  center,
  right,
  showLabels = true,
}) => {
  return (
    <div className="space-y-2">
      <div
        className="h-2.5 w-full rounded-sm overflow-hidden flex bg-[#0A0A0A] border border-[#242424]"
        role="img"
        aria-label={`Хамрах хүрээний тархалт: Зүүн ${left}%, Төв ${center}%, Баруун ${right}%`}
      >
        <div
          style={{ width: `${left}%` }}
          className="bg-[#707070] h-full transition-all duration-300"
          title={`Зүүн хандлага (Жишээ): ${left}%`}
        />
        <div
          style={{ width: `${center}%` }}
          className="bg-[#FFFFFF] h-full transition-all duration-300"
          title={`Төв хандлага (Жишээ): ${center}%`}
        />
        <div
          style={{ width: `${right}%` }}
          className="bg-[#2878FF] h-full transition-all duration-300"
          title={`Баруун хандлага (Жишээ): ${right}%`}
        />
      </div>

      {showLabels && (
        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#A0A0A0]">
          <span>Зүүн · {left}%</span>
          <span className="text-[#FFFFFF]">Төв · {center}%</span>
          <span className="text-[#4690FF]">Баруун · {right}%</span>
        </div>
      )}
    </div>
  );
};
