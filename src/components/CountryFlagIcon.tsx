import React from 'react';

interface CountryFlagIconProps {
  countryCode: string;
  className?: string;
  size?: number;
}

/**
 * Crisp inline vector flags so country flags always render vividly
 * across Windows 10/11, Android WebView, iOS, and macOS without font issues.
 */
export const CountryFlagIcon: React.FC<CountryFlagIconProps> = ({
  countryCode,
  className = '',
  size = 20,
}) => {
  const cc = (countryCode || 'UN').toUpperCase();
  const w = size;
  const h = Math.round(size * 0.7);

  const renderFlagGraphic = () => {
    switch (cc) {
      case 'BD':
        return (
          <>
            <rect width="30" height="20" fill="#006A4E" />
            <circle cx="13.5" cy="10" r="6" fill="#F42A41" />
          </>
        );
      case 'US':
        return (
          <>
            <rect width="30" height="20" fill="#FFFFFF" />
            {[0, 2.86, 5.72, 8.58, 11.44, 14.3, 17.16].map((y, idx) => (
              <rect key={idx} y={y} width="30" height="1.5" fill="#B22234" />
            ))}
            <rect width="13.5" height="10.8" fill="#3C3B6E" />
            <circle cx="3" cy="2.8" r="0.8" fill="#fff" />
            <circle cx="6.8" cy="2.8" r="0.8" fill="#fff" />
            <circle cx="10.5" cy="2.8" r="0.8" fill="#fff" />
            <circle cx="4.9" cy="5.4" r="0.8" fill="#fff" />
            <circle cx="8.7" cy="5.4" r="0.8" fill="#fff" />
            <circle cx="3" cy="8" r="0.8" fill="#fff" />
            <circle cx="6.8" cy="8" r="0.8" fill="#fff" />
            <circle cx="10.5" cy="8" r="0.8" fill="#fff" />
          </>
        );
      case 'GB':
        return (
          <>
            <rect width="30" height="20" fill="#012169" />
            <path d="M0 0L30 20M30 0L0 20" stroke="#fff" strokeWidth="3.5" />
            <path d="M0 0L30 20M30 0L0 20" stroke="#C8102E" strokeWidth="1.8" />
            <path d="M15 0V20M0 10H30" stroke="#fff" strokeWidth="5.5" />
            <path d="M15 0V20M0 10H30" stroke="#C8102E" strokeWidth="3.2" />
          </>
        );
      case 'SA':
        return (
          <>
            <rect width="30" height="20" fill="#165B33" />
            <rect x="6" y="7" width="18" height="2.4" rx="1" fill="#fff" opacity="0.9" />
            <rect x="9" y="10.5" width="12" height="1.4" rx="0.7" fill="#fff" opacity="0.85" />
            <path d="M7 14.5H23" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
          </>
        );
      case 'PK':
        return (
          <>
            <rect width="30" height="20" fill="#01411C" />
            <rect width="7.5" height="20" fill="#FFFFFF" />
            <circle cx="19.2" cy="10" r="5.2" fill="#FFFFFF" />
            <circle cx="20.8" cy="9.2" r="4.6" fill="#01411C" />
            <polygon points="22.3,6.4 23.1,8.3 25,8.3 23.5,9.5 24,11.3 22.3,10.2 20.7,11.3 21.2,9.5 19.7,8.3 21.6,8.3" fill="#FFFFFF" />
          </>
        );
      case 'IN':
        return (
          <>
            <rect width="30" height="6.7" fill="#FF9933" />
            <rect y="6.7" width="30" height="6.6" fill="#FFFFFF" />
            <rect y="13.3" width="30" height="6.7" fill="#138808" />
            <circle cx="15" cy="10" r="2.7" fill="none" stroke="#000080" strokeWidth="0.9" />
            <circle cx="15" cy="10" r="0.8" fill="#000080" />
          </>
        );
      case 'MY':
        return (
          <>
            <rect width="30" height="20" fill="#FFFFFF" />
            {[0, 2.86, 5.72, 8.58, 11.44, 14.3, 17.16].map((y, i) => (
              <rect key={i} y={y} width="30" height="1.45" fill="#CC0001" />
            ))}
            <rect width="15" height="11" fill="#010066" />
            <circle cx="6.2" cy="5.5" r="3.6" fill="#FFCC00" />
            <circle cx="7.4" cy="5.5" r="3.1" fill="#010066" />
            <circle cx="10.2" cy="5.5" r="1.7" fill="#FFCC00" />
          </>
        );
      case 'ID':
        return (
          <>
            <rect width="30" height="10" fill="#CE1126" />
            <rect y="10" width="30" height="10" fill="#FFFFFF" />
          </>
        );
      case 'TR':
        return (
          <>
            <rect width="30" height="20" fill="#E30A17" />
            <circle cx="12.5" cy="10" r="4.8" fill="#FFFFFF" />
            <circle cx="13.9" cy="10" r="3.8" fill="#E30A17" />
            <polygon points="18.5,8.2 19.2,9.7 20.8,9.7 19.5,10.7 20,12.2 18.5,11.3 17,12.2 17.5,10.7 16.2,9.7 17.8,9.7" fill="#FFFFFF" />
          </>
        );
      case 'IR':
        return (
          <>
            <rect width="30" height="6.7" fill="#239F40" />
            <rect y="6.7" width="30" height="6.6" fill="#FFFFFF" />
            <rect y="13.3" width="30" height="6.7" fill="#DA0000" />
            <circle cx="15" cy="10" r="2.1" fill="#DA0000" />
          </>
        );
      case 'FR':
        return (
          <>
            <rect width="10" height="20" fill="#002395" />
            <rect x="10" width="10" height="20" fill="#FFFFFF" />
            <rect x="20" width="10" height="20" fill="#ED2939" />
          </>
        );
      case 'DE':
        return (
          <>
            <rect width="30" height="6.7" fill="#000000" />
            <rect y="6.7" width="30" height="6.6" fill="#DD0000" />
            <rect y="13.3" width="30" height="6.7" fill="#FFCE00" />
          </>
        );
      case 'ES':
        return (
          <>
            <rect width="30" height="5" fill="#AA151B" />
            <rect y="5" width="30" height="10" fill="#F1BF00" />
            <rect y="15" width="30" height="5" fill="#AA151B" />
            <rect x="6.5" y="7.5" width="3.5" height="5" rx="0.8" fill="#AA151B" />
          </>
        );
      case 'PT':
        return (
          <>
            <rect width="11.5" height="20" fill="#006600" />
            <rect x="11.5" width="18.5" height="20" fill="#FF0000" />
            <circle cx="11.5" cy="10" r="3.8" fill="#FFCC00" />
            <circle cx="11.5" cy="10" r="2.2" fill="#FFFFFF" />
          </>
        );
      case 'IT':
        return (
          <>
            <rect width="10" height="20" fill="#009246" />
            <rect x="10" width="10" height="20" fill="#FFFFFF" />
            <rect x="20" width="10" height="20" fill="#CE2B37" />
          </>
        );
      case 'RU':
        return (
          <>
            <rect width="30" height="6.7" fill="#FFFFFF" />
            <rect y="6.7" width="30" height="6.6" fill="#0039A6" />
            <rect y="13.3" width="30" height="6.7" fill="#D52B1E" />
          </>
        );
      case 'CN':
        return (
          <>
            <rect width="30" height="20" fill="#DE2910" />
            <polygon points="6.2,3.4 7.1,6 9.8,6 7.6,7.6 8.4,10.2 6.2,8.6 4,10.2 4.8,7.6 2.6,6 5.3,6" fill="#FFDE00" />
            <circle cx="11.8" cy="3.5" r="0.9" fill="#FFDE00" />
            <circle cx="13.5" cy="5.7" r="0.9" fill="#FFDE00" />
            <circle cx="13.2" cy="8.4" r="0.9" fill="#FFDE00" />
            <circle cx="11.4" cy="10.2" r="0.9" fill="#FFDE00" />
          </>
        );
      case 'JP':
        return (
          <>
            <rect width="30" height="20" fill="#FFFFFF" />
            <circle cx="15" cy="10" r="5.5" fill="#BC002D" />
          </>
        );
      case 'KR':
        return (
          <>
            <rect width="30" height="20" fill="#FFFFFF" />
            <path d="M15 5.2A4.8 4.8 0 0 1 15 14.8A2.4 2.4 0 0 1 15 10A2.4 2.4 0 0 0 15 5.2Z" fill="#CD2E3A" />
            <path d="M15 14.8A4.8 4.8 0 0 1 15 5.2A2.4 2.4 0 0 1 15 10A2.4 2.4 0 0 0 15 14.8Z" fill="#0047A0" />
          </>
        );
      case 'TH':
        return (
          <>
            <rect width="30" height="20" fill="#A51931" />
            <rect y="3.3" width="30" height="13.4" fill="#F4F5F8" />
            <rect y="6.6" width="30" height="6.8" fill="#2D2A4A" />
          </>
        );
      case 'VN':
        return (
          <>
            <rect width="30" height="20" fill="#DA251D" />
            <polygon points="15,4.2 16.5,8.6 21.1,8.6 17.4,11.3 18.8,15.7 15,13 11.2,15.7 12.6,11.3 8.9,8.6 13.5,8.6" fill="#FFFF00" />
          </>
        );
      case 'UZ':
        return (
          <>
            <rect width="30" height="6.3" fill="#0099B5" />
            <rect y="6.3" width="30" height="0.6" fill="#CE1126" />
            <rect y="6.9" width="30" height="6.2" fill="#FFFFFF" />
            <rect y="13.1" width="30" height="0.6" fill="#CE1126" />
            <rect y="13.7" width="30" height="6.3" fill="#1EB53A" />
            <circle cx="5.2" cy="3.2" r="2" fill="#FFFFFF" />
            <circle cx="5.9" cy="3.2" r="1.7" fill="#0099B5" />
          </>
        );
      case 'AF':
        return (
          <>
            <rect width="10" height="20" fill="#000000" />
            <rect x="10" width="10" height="20" fill="#BF0000" />
            <rect x="20" width="10" height="20" fill="#009900" />
            <circle cx="15" cy="10" r="3" fill="#FFFFFF" opacity="0.85" />
          </>
        );
      case 'NP':
        return (
          <>
            <rect width="30" height="20" fill="#F1F5F9" />
            <path d="M5 1.5L22 9.5H12.5L24 18.5H5V1.5Z" fill="#DC143C" stroke="#003893" strokeWidth="1.4" />
            <circle cx="9.8" cy="14" r="1.6" fill="#FFFFFF" />
          </>
        );
      case 'LK':
        return (
          <>
            <rect width="30" height="20" fill="#FFBE29" />
            <rect x="1.5" y="1.5" width="4" height="17" fill="#00534E" />
            <rect x="5.5" y="1.5" width="4" height="17" fill="#EB7400" />
            <rect x="11" y="1.5" width="17.5" height="17" fill="#8D153A" />
          </>
        );
      case 'MM':
        return (
          <>
            <rect width="30" height="6.7" fill="#FECB00" />
            <rect y="6.7" width="30" height="6.6" fill="#34B233" />
            <rect y="13.3" width="30" height="6.7" fill="#EA2839" />
            <polygon points="15,4.8 16.4,9 20.8,9 17.2,11.6 18.5,15.8 15,13.2 11.5,15.8 12.8,11.6 9.2,9 13.6,9" fill="#FFFFFF" />
          </>
        );
      case 'SO':
        return (
          <>
            <rect width="30" height="20" fill="#4189DD" />
            <polygon points="15,4.8 16.4,8.9 20.7,8.9 17.2,11.4 18.5,15.5 15,13 11.5,15.5 12.8,11.4 9.3,8.9 13.6,8.9" fill="#FFFFFF" />
          </>
        );
      case 'KE':
        return (
          <>
            <rect width="30" height="6" fill="#000000" />
            <rect y="6" width="30" height="1" fill="#FFFFFF" />
            <rect y="7" width="30" height="6" fill="#BB0000" />
            <rect y="13" width="30" height="1" fill="#FFFFFF" />
            <rect y="14" width="30" height="6" fill="#006600" />
            <ellipse cx="15" cy="10" rx="2.6" ry="4.8" fill="#BB0000" stroke="#FFFFFF" strokeWidth="0.9" />
          </>
        );
      case 'NG':
        return (
          <>
            <rect width="10" height="20" fill="#008751" />
            <rect x="10" width="10" height="20" fill="#FFFFFF" />
            <rect x="20" width="10" height="20" fill="#008751" />
          </>
        );
      case 'ET':
        return (
          <>
            <rect width="30" height="6.7" fill="#078930" />
            <rect y="6.7" width="30" height="6.6" fill="#FCDD09" />
            <rect y="13.3" width="30" height="6.7" fill="#DA121A" />
            <circle cx="15" cy="10" r="3.4" fill="#0F47AF" />
          </>
        );
      case 'NL':
        return (
          <>
            <rect width="30" height="6.7" fill="#AE1C28" />
            <rect y="6.7" width="30" height="6.6" fill="#FFFFFF" />
            <rect y="13.3" width="30" height="6.7" fill="#21468B" />
          </>
        );
      case 'SE':
        return (
          <>
            <rect width="30" height="20" fill="#006AA7" />
            <rect x="8.5" width="3.8" height="20" fill="#FECC00" />
            <rect y="8.1" width="30" height="3.8" fill="#FECC00" />
          </>
        );
      case 'PL':
        return (
          <>
            <rect width="30" height="10" fill="#FFFFFF" />
            <rect y="10" width="30" height="10" fill="#DC143C" />
          </>
        );
      case 'UA':
        return (
          <>
            <rect width="30" height="10" fill="#005BBB" />
            <rect y="10" width="30" height="10" fill="#FFD500" />
          </>
        );
      case 'RO':
        return (
          <>
            <rect width="10" height="20" fill="#002B7F" />
            <rect x="10" width="10" height="20" fill="#FCD116" />
            <rect x="20" width="10" height="20" fill="#CE1126" />
          </>
        );
      case 'GR':
        return (
          <>
            <rect width="30" height="20" fill="#0D5EAF" />
            {[2.2, 6.6, 11.1, 15.5].map((y, i) => (
              <rect key={i} y={y} width="30" height="2.2" fill="#FFFFFF" />
            ))}
            <rect width="11" height="11" fill="#0D5EAF" />
            <rect x="4.5" width="2" height="11" fill="#FFFFFF" />
            <rect y="4.5" width="11" height="2" fill="#FFFFFF" />
          </>
        );
      case 'AZ':
        return (
          <>
            <rect width="30" height="6.7" fill="#00B5E2" />
            <rect y="6.7" width="30" height="6.6" fill="#EF3340" />
            <rect y="13.3" width="30" height="6.7" fill="#509E2F" />
            <circle cx="14.5" cy="10" r="2.2" fill="#FFFFFF" />
            <circle cx="15.2" cy="10" r="1.8" fill="#EF3340" />
          </>
        );
      case 'KZ':
        return (
          <>
            <rect width="30" height="20" fill="#00AFCA" />
            <circle cx="15" cy="10" r="4" fill="#FEC50C" />
          </>
        );
      case 'PH':
        return (
          <>
            <rect width="30" height="10" fill="#0038A8" />
            <rect y="10" width="30" height="10" fill="#CE1126" />
            <polygon points="0,0 13,10 0,20" fill="#FFFFFF" />
            <circle cx="4.8" cy="10" r="2.2" fill="#FCD116" />
          </>
        );
      default:
        return (
          <>
            <rect width="30" height="20" fill="#0F766E" />
            <circle cx="15" cy="10" r="7" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.55" />
            <text
              x="15"
              y="12.5"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="7.5"
              fontWeight="bold"
              fontFamily="sans-serif"
            >
              {cc.slice(0, 2)}
            </text>
          </>
        );
    }
  };

  return (
    <svg
      width={w}
      height={h}
      viewBox="0 0 30 20"
      className={`rounded-[3px] shadow-xs ring-1 ring-black/15 dark:ring-white/20 shrink-0 ${className}`}
      aria-hidden="true"
    >
      {renderFlagGraphic()}
    </svg>
  );
};
