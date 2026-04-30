interface StickFigureProps {
  selectedAreas: string[];
  onAreaToggle: (areaId: string) => void;
}

// Body areas with visual names and color coding
const BODY_REGIONS = [
  { id: 'head', label: 'Head', color: '#FFE5B4' },
  { id: 'left-shoulder', label: 'L Shoulder', color: '#87CEEB' },
  { id: 'right-shoulder', label: 'R Shoulder', color: '#87CEEB' },
  { id: 'chest', label: 'Chest', color: '#FFB6C1' },
  { id: 'left-arm', label: 'L Arm', color: '#87CEEB' },
  { id: 'right-arm', label: 'R Arm', color: '#87CEEB' },
  { id: 'abdomen', label: 'Abdomen', color: '#90EE90' },
  { id: 'left-hand', label: 'L Hand', color: '#DDA0DD' },
  { id: 'right-hand', label: 'R Hand', color: '#DDA0DD' },
  { id: 'left-leg', label: 'L Leg', color: '#FFB6C1' },
  { id: 'right-leg', label: 'R Leg', color: '#FFB6C1' },
  { id: 'left-foot', label: 'L Foot', color: '#FFDAB9' },
  { id: 'right-foot', label: 'R Foot', color: '#FFDAB9' },
  { id: 'upper-back', label: 'Upper Back', color: '#B0C4DE' },
  { id: 'lower-back', label: 'Lower Back', color: '#B0C4DE' },
];

export function StickFigure({ selectedAreas, onAreaToggle }: StickFigureProps) {
  return (
    <div className="space-y-3">
      {/* Front View */}
      <div>
        <p className="text-sm font-bold text-[#00416b] mb-2">FRONT VIEW</p>
        <svg 
          viewBox="0 0 200 400" 
          className="w-full max-w-sm h-auto mx-auto border-2 border-[#1d6a8d] rounded-lg bg-white"
          aria-label="Select front body areas"
        >
          {/* Head */}
          <ellipse cx="100" cy="30" rx="20" ry="25" 
            className={`cursor-pointer transition-all ${selectedAreas.includes('head') ? 'fill-[#42b59e] stroke-[#003049]' : 'fill-[#FFE5B4] stroke-[#1d6a8d]'} stroke-2`}
            onClick={() => onAreaToggle('head')} data-testid="body-part-head" role="button"
          />
          
          {/* Left Shoulder */}
          <circle cx="70" cy="60" r="12" 
            className={`cursor-pointer transition-all ${selectedAreas.includes('left-shoulder') ? 'fill-[#42b59e] stroke-[#003049]' : 'fill-[#87CEEB] stroke-[#1d6a8d]'} stroke-2`}
            onClick={() => onAreaToggle('left-shoulder')} data-testid="body-part-left-shoulder" role="button"
          />
          
          {/* Right Shoulder */}
          <circle cx="130" cy="60" r="12" 
            className={`cursor-pointer transition-all ${selectedAreas.includes('right-shoulder') ? 'fill-[#42b59e] stroke-[#003049]' : 'fill-[#87CEEB] stroke-[#1d6a8d]'} stroke-2`}
            onClick={() => onAreaToggle('right-shoulder')} data-testid="body-part-right-shoulder" role="button"
          />
          
          {/* Chest */}
          <rect x="80" y="65" width="40" height="50" rx="5"
            className={`cursor-pointer transition-all ${selectedAreas.includes('chest') ? 'fill-[#42b59e] stroke-[#003049]' : 'fill-[#FFB6C1] stroke-[#1d6a8d]'} stroke-2`}
            onClick={() => onAreaToggle('chest')} data-testid="body-part-chest" role="button"
          />
          
          {/* Abdomen */}
          <rect x="80" y="120" width="40" height="45" rx="5"
            className={`cursor-pointer transition-all ${selectedAreas.includes('abdomen') ? 'fill-[#42b59e] stroke-[#003049]' : 'fill-[#90EE90] stroke-[#1d6a8d]'} stroke-2`}
            onClick={() => onAreaToggle('abdomen')} data-testid="body-part-abdomen" role="button"
          />
          
          {/* Left Arm */}
          <rect x="45" y="70" width="20" height="60" rx="3"
            className={`cursor-pointer transition-all ${selectedAreas.includes('left-arm') ? 'fill-[#42b59e] stroke-[#003049]' : 'fill-[#87CEEB] stroke-[#1d6a8d]'} stroke-2`}
            onClick={() => onAreaToggle('left-arm')} data-testid="body-part-left-arm" role="button"
          />
          
          {/* Right Arm */}
          <rect x="135" y="70" width="20" height="60" rx="3"
            className={`cursor-pointer transition-all ${selectedAreas.includes('right-arm') ? 'fill-[#42b59e] stroke-[#003049]' : 'fill-[#87CEEB] stroke-[#1d6a8d]'} stroke-2`}
            onClick={() => onAreaToggle('right-arm')} data-testid="body-part-right-arm" role="button"
          />
          
          {/* Left Hand */}
          <circle cx="52" cy="140" r="10" 
            className={`cursor-pointer transition-all ${selectedAreas.includes('left-hand') ? 'fill-[#42b59e] stroke-[#003049]' : 'fill-[#DDA0DD] stroke-[#1d6a8d]'} stroke-2`}
            onClick={() => onAreaToggle('left-hand')} data-testid="body-part-left-hand" role="button"
          />
          
          {/* Right Hand */}
          <circle cx="148" cy="140" r="10" 
            className={`cursor-pointer transition-all ${selectedAreas.includes('right-hand') ? 'fill-[#42b59e] stroke-[#003049]' : 'fill-[#DDA0DD] stroke-[#1d6a8d]'} stroke-2`}
            onClick={() => onAreaToggle('right-hand')} data-testid="body-part-right-hand" role="button"
          />
          
          {/* Left Leg */}
          <rect x="80" y="170" width="18" height="80" rx="3"
            className={`cursor-pointer transition-all ${selectedAreas.includes('left-leg') ? 'fill-[#42b59e] stroke-[#003049]' : 'fill-[#FFB6C1] stroke-[#1d6a8d]'} stroke-2`}
            onClick={() => onAreaToggle('left-leg')} data-testid="body-part-left-leg" role="button"
          />
          
          {/* Right Leg */}
          <rect x="102" y="170" width="18" height="80" rx="3"
            className={`cursor-pointer transition-all ${selectedAreas.includes('right-leg') ? 'fill-[#42b59e] stroke-[#003049]' : 'fill-[#FFB6C1] stroke-[#1d6a8d]'} stroke-2`}
            onClick={() => onAreaToggle('right-leg')} data-testid="body-part-right-leg" role="button"
          />
          
          {/* Left Foot */}
          <rect x="78" y="255" width="20" height="15" rx="3"
            className={`cursor-pointer transition-all ${selectedAreas.includes('left-foot') ? 'fill-[#42b59e] stroke-[#003049]' : 'fill-[#FFDAB9] stroke-[#1d6a8d]'} stroke-2`}
            onClick={() => onAreaToggle('left-foot')} data-testid="body-part-left-foot" role="button"
          />
          
          {/* Right Foot */}
          <rect x="102" y="255" width="20" height="15" rx="3"
            className={`cursor-pointer transition-all ${selectedAreas.includes('right-foot') ? 'fill-[#42b59e] stroke-[#003049]' : 'fill-[#FFDAB9] stroke-[#1d6a8d]'} stroke-2`}
            onClick={() => onAreaToggle('right-foot')} data-testid="body-part-right-foot" role="button"
          />
        </svg>
      </div>

      {/* Back View */}
      <div>
        <p className="text-sm font-bold text-[#00416b] mb-2">BACK VIEW</p>
        <svg 
          viewBox="0 0 200 400" 
          className="w-full max-w-sm h-auto mx-auto border-2 border-[#1d6a8d] rounded-lg bg-white"
          aria-label="Select back body areas"
        >
          {/* Head (back) */}
          <ellipse cx="100" cy="30" rx="20" ry="25" 
            className={`cursor-pointer transition-all ${selectedAreas.includes('head') ? 'fill-[#42b59e] stroke-[#003049]' : 'fill-[#FFE5B4] stroke-[#1d6a8d]'} stroke-2`}
            onClick={() => onAreaToggle('head')} data-testid="body-part-head-back" role="button"
          />
          
          {/* Upper Back */}
          <rect x="80" y="65" width="40" height="55" rx="5"
            className={`cursor-pointer transition-all ${selectedAreas.includes('upper-back') ? 'fill-[#42b59e] stroke-[#003049]' : 'fill-[#B0C4DE] stroke-[#1d6a8d]'} stroke-2`}
            onClick={() => onAreaToggle('upper-back')} data-testid="body-part-upper-back" role="button"
          />
          
          {/* Lower Back */}
          <rect x="80" y="125" width="40" height="40" rx="5"
            className={`cursor-pointer transition-all ${selectedAreas.includes('lower-back') ? 'fill-[#42b59e] stroke-[#003049]' : 'fill-[#B0C4DE] stroke-[#1d6a8d]'} stroke-2`}
            onClick={() => onAreaToggle('lower-back')} data-testid="body-part-lower-back" role="button"
          />
          
          {/* Left Leg (back) */}
          <rect x="80" y="170" width="18" height="80" rx="3"
            className={`cursor-pointer transition-all ${selectedAreas.includes('left-leg') ? 'fill-[#42b59e] stroke-[#003049]' : 'fill-[#FFB6C1] stroke-[#1d6a8d]'} stroke-2`}
            onClick={() => onAreaToggle('left-leg')} data-testid="body-part-left-leg-back" role="button"
          />
          
          {/* Right Leg (back) */}
          <rect x="102" y="170" width="18" height="80" rx="3"
            className={`cursor-pointer transition-all ${selectedAreas.includes('right-leg') ? 'fill-[#42b59e] stroke-[#003049]' : 'fill-[#FFB6C1] stroke-[#1d6a8d]'} stroke-2`}
            onClick={() => onAreaToggle('right-leg')} data-testid="body-part-right-leg-back" role="button"
          />
          
          {/* Left Foot (back) */}
          <rect x="78" y="255" width="20" height="15" rx="3"
            className={`cursor-pointer transition-all ${selectedAreas.includes('left-foot') ? 'fill-[#42b59e] stroke-[#003049]' : 'fill-[#FFDAB9] stroke-[#1d6a8d]'} stroke-2`}
            onClick={() => onAreaToggle('left-foot')} data-testid="body-part-left-foot-back" role="button"
          />
          
          {/* Right Foot (back) */}
          <rect x="102" y="255" width="20" height="15" rx="3"
            className={`cursor-pointer transition-all ${selectedAreas.includes('right-foot') ? 'fill-[#42b59e] stroke-[#003049]' : 'fill-[#FFDAB9] stroke-[#1d6a8d]'} stroke-2`}
            onClick={() => onAreaToggle('right-foot')} data-testid="body-part-right-foot-back" role="button"
          />
        </svg>
      </div>

      {/* Selected Areas Summary */}
      {selectedAreas.length > 0 && (
        <div className="bg-[#cce4f0] p-3 rounded-lg">
          <p className="text-sm font-bold text-[#00416b] mb-2">Selected areas: {selectedAreas.length}</p>
          <div className="flex flex-wrap gap-2">
            {selectedAreas.map(areaId => {
              const area = BODY_REGIONS.find(a => a.id === areaId);
              return (
                <span key={areaId} className="bg-[#42b59e] text-[#003049] px-2 py-1 rounded text-xs font-bold">
                  {area?.label}
                </span>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
