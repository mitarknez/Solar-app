import React from 'react';
import Svg, { Line, Path, Polygon, Rect } from 'react-native-svg';

interface IconProps {
  size?: number;
  color: string;
}

/**
 * Tilted solar PV panel array on a mounting stand, matching the web portal diagram.
 */
export function SolarPanelIcon({ size = 32, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
      {/* Tilted panel frame */}
      <Polygon
        points="6,9 30,9 33,23 3,23"
        fill={color}
        fillOpacity={0.18}
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      {/* Horizontal cell divider */}
      <Line x1="4.5" y1="16" x2="31.5" y2="16" stroke={color} strokeWidth={1.3} />
      {/* Vertical cell dividers (perspective-angled) */}
      <Line x1="13" y1="9" x2="11.5" y2="23" stroke={color} strokeWidth={1.3} />
      <Line x1="23" y1="9" x2="24.5" y2="23" stroke={color} strokeWidth={1.3} />
      {/* Stand post and base */}
      <Line x1="18" y1="23" x2="18" y2="30" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Line x1="12" y1="30" x2="24" y2="30" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

/**
 * House icon with pitched roof, door, and window, matching the web portal diagram.
 */
export function HouseIcon({ size = 30, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
      {/* House body */}
      <Path
        d="M8 16.5V29.5H28V16.5"
        fill={color}
        fillOpacity={0.16}
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      {/* Pitched roof */}
      <Path
        d="M4.5 17.5L18 6.5L31.5 17.5"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Chimney */}
      <Path
        d="M24 11.2V7.5H27.2V13.8"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Door */}
      <Rect
        x="15"
        y="21"
        width="6"
        height="8.5"
        rx="1"
        fill={color}
        fillOpacity={0.28}
        stroke={color}
        strokeWidth={1.5}
      />
      {/* Small attic window */}
      <Rect
        x="16.2"
        y="13.5"
        width="3.6"
        height="3.6"
        rx="0.6"
        fill={color}
        fillOpacity={0.45}
      />
    </Svg>
  );
}

/**
 * Electric transmission tower / pylon icon, matching the web portal diagram.
 */
export function PowerPylonIcon({ size = 30, color }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
      {/* Tower peak & outer A-frame legs */}
      <Path
        d="M18 4L10 31M18 4L26 31"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Base */}
      <Line x1="7.5" y1="31" x2="28.5" y2="31" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      {/* Upper cross-arm + insulators */}
      <Line x1="8" y1="11.5" x2="28" y2="11.5" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Line x1="9" y1="11.5" x2="9" y2="14" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
      <Line x1="27" y1="11.5" x2="27" y2="14" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
      {/* Lower cross-arm + insulators */}
      <Line x1="6" y1="18.5" x2="30" y2="18.5" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Line x1="7" y1="18.5" x2="7" y2="21" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
      <Line x1="29" y1="18.5" x2="29" y2="21" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
      {/* Lattice X-bracing */}
      <Line x1="14.5" y1="11.5" x2="22.8" y2="18.5" stroke={color} strokeWidth={1.2} />
      <Line x1="21.5" y1="11.5" x2="13.2" y2="18.5" stroke={color} strokeWidth={1.2} />
      <Line x1="13.2" y1="18.5" x2="24.5" y2="27.5" stroke={color} strokeWidth={1.2} />
      <Line x1="22.8" y1="18.5" x2="11.5" y2="27.5" stroke={color} strokeWidth={1.2} />
    </Svg>
  );
}
