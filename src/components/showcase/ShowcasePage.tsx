import React, { useRef } from 'react';
import { ShowcaseNav } from './ShowcaseNav';
import { HeroSection } from './HeroSection';
import { ProofSection } from './ProofSection';
import { LiveBenchSection } from './LiveBenchSection';
import { CounterTravelStage } from './CounterTravelStage';
import { TechnicalDiagramSection } from './TechnicalDiagramSection';
import { FieldSwapPickerSection } from './FieldSwapPickerSection';
import { SpecTableSection } from './SpecTableSection';
import { CloseSection } from './CloseSection';
import { useShowcaseScroll } from '../../hooks/useShowcaseScroll';

interface ShowcasePageProps {
  onOpenStudio: () => void;
  onOpenStudioWithRatio?: (rx: number, ry: number) => void;
}

export const ShowcasePage: React.FC<ShowcasePageProps> = ({
  onOpenStudio,
  onOpenStudioWithRatio,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const { heroParallax, stageProgress, stageAngle, stageRpm } = useShowcaseScroll(stageRef);

  return (
    <div className="relative w-full min-h-screen bg-[#EFEFEE] text-[#0D0D0F] font-sans overflow-x-hidden selection:bg-[#2F5BFF] selection:text-white">
      <ShowcaseNav onOpenStudio={onOpenStudio} />

      <main className="pt-16">
        <HeroSection onOpenStudio={onOpenStudio} heroParallax={heroParallax} />
        <ProofSection />
        <CounterTravelStage
          stageRef={stageRef}
          stageProgress={stageProgress}
          stageAngle={stageAngle}
          stageRpm={stageRpm}
        />
        <TechnicalDiagramSection />
        <LiveBenchSection
          onOpenStudioWithRatio={(rx, ry) => {
            if (onOpenStudioWithRatio) onOpenStudioWithRatio(rx, ry);
            else onOpenStudio();
          }}
        />
        <FieldSwapPickerSection />
        <SpecTableSection />
        <CloseSection onOpenStudio={onOpenStudio} />
      </main>
    </div>
  );
};
