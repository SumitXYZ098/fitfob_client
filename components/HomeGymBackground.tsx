import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';

type DoodleKind = 'dumbbell' | 'kettlebell' | 'bottle' | 'heart' | 'sparkle' | 'bolt';

interface DoodlePlacement {
  kind: DoodleKind;
  x: number;
  y: number;
  rotate: number;
  scale: number;
  opacity?: number;
}

const DOODLE_PLACEMENTS: DoodlePlacement[] = [
  // Top header & search margins
  { kind: 'sparkle', x: 145, y: 34, rotate: 12, scale: 0.85, opacity: 0.11 },
  { kind: 'dumbbell', x: 242, y: 54, rotate: -18, scale: 1.0, opacity: 0.08 },
  { kind: 'kettlebell', x: 358, y: 92, rotate: 14, scale: 0.95, opacity: 0.075 },
  { kind: 'heart', x: 26, y: 112, rotate: -14, scale: 0.9, opacity: 0.08 },
  { kind: 'bolt', x: 356, y: 186, rotate: 16, scale: 0.9, opacity: 0.085 },
  { kind: 'bottle', x: 30, y: 204, rotate: -15, scale: 0.95, opacity: 0.075 },

  // Mid band around banner & section header
  { kind: 'sparkle', x: 204, y: 244, rotate: -10, scale: 0.8, opacity: 0.1 },
  { kind: 'dumbbell', x: 364, y: 312, rotate: 24, scale: 0.95, opacity: 0.075 },
  { kind: 'kettlebell', x: 22, y: 358, rotate: -12, scale: 1.0, opacity: 0.075 },
  { kind: 'heart', x: 196, y: 392, rotate: 10, scale: 0.9, opacity: 0.08 },
  { kind: 'sparkle', x: 346, y: 422, rotate: 18, scale: 0.85, opacity: 0.1 },

  // Lower body & card margins
  { kind: 'bottle', x: 362, y: 516, rotate: 18, scale: 0.95, opacity: 0.075 },
  { kind: 'dumbbell', x: 28, y: 544, rotate: -22, scale: 1.05, opacity: 0.075 },
  { kind: 'bolt', x: 194, y: 586, rotate: -12, scale: 0.85, opacity: 0.08 },
  { kind: 'kettlebell', x: 358, y: 650, rotate: -16, scale: 0.95, opacity: 0.08 },
  { kind: 'sparkle', x: 32, y: 688, rotate: 15, scale: 0.85, opacity: 0.1 },
  { kind: 'heart', x: 148, y: 746, rotate: -10, scale: 0.95, opacity: 0.075 },
  { kind: 'dumbbell', x: 328, y: 778, rotate: 16, scale: 0.95, opacity: 0.08 },
];

const STROKE_COLOR = '#E23744';

function renderDoodleGlyph(kind: DoodleKind) {
  switch (kind) {
    case 'dumbbell':
      return (
        <>
          <Rect x={-14} y={-8} width={4.5} height={16} rx={2.2} fill="none" stroke={STROKE_COLOR} strokeWidth={1.8} />
          <Rect x={-9.5} y={-5.5} width={3.5} height={11} rx={1.7} fill="none" stroke={STROKE_COLOR} strokeWidth={1.8} />
          <Line x1={-6} y1={0} x2={6} y2={0} stroke={STROKE_COLOR} strokeWidth={2.2} strokeLinecap="round" />
          <Rect x={6} y={-5.5} width={3.5} height={11} rx={1.7} fill="none" stroke={STROKE_COLOR} strokeWidth={1.8} />
          <Rect x={9.5} y={-8} width={4.5} height={16} rx={2.2} fill="none" stroke={STROKE_COLOR} strokeWidth={1.8} />
        </>
      );
    case 'kettlebell':
      return (
        <>
          <Path
            d="M -5,-5 C -5,-12 5,-12 5,-5"
            fill="none"
            stroke={STROKE_COLOR}
            strokeWidth={1.9}
            strokeLinecap="round"
          />
          <Path
            d="M -8,-3 C -10,4 -7,10 0,10 C 7,10 10,4 8,-3 C 7,-5.5 -7,-5.5 -8,-3 Z"
            fill="none"
            stroke={STROKE_COLOR}
            strokeWidth={1.8}
            strokeLinejoin="round"
          />
          <Path
            d="M -2.5,2 C -2.5,0.4 0,0.4 0,2 C 0,0.4 2.5,0.4 2.5,2 C 2.5,3.8 0,5.2 0,5.2 C 0,5.2 -2.5,3.8 -2.5,2 Z"
            fill="none"
            stroke={STROKE_COLOR}
            strokeWidth={1.4}
            strokeLinejoin="round"
          />
        </>
      );
    case 'bottle':
      return (
        <>
          <Rect x={-3} y={-13} width={6} height={3} rx={1.2} fill="none" stroke={STROKE_COLOR} strokeWidth={1.6} />
          <Rect x={-5.5} y={-10} width={11} height={3.5} rx={1.5} fill="none" stroke={STROKE_COLOR} strokeWidth={1.7} />
          <Path
            d="M -6,-6.5 L -4.8,10.5 C -4.7,11.8 -3.5,12.5 0,12.5 C 3.5,12.5 4.7,11.8 4.8,10.5 L 6,-6.5 Z"
            fill="none"
            stroke={STROKE_COLOR}
            strokeWidth={1.8}
            strokeLinejoin="round"
          />
          <Path d="M -3.2,2 Q 0,0 3.2,2" fill="none" stroke={STROKE_COLOR} strokeWidth={1.5} strokeLinecap="round" />
        </>
      );
    case 'heart':
      return (
        <>
          <Path
            d="M 0,9 C 0,9 -10,2.5 -10,-3.5 C -10,-7 -7,-9.5 -4,-9.5 C -1.8,-9.5 -0.4,-8 0,-6.8 C 0.4,-8 1.8,-9.5 4,-9.5 C 7,-9.5 10,-7 10,-3.5 C 10,2.5 0,9 0,9 Z"
            fill="none"
            stroke={STROKE_COLOR}
            strokeWidth={1.8}
            strokeLinejoin="round"
          />
          <Path
            d="M -5.5,-0.5 L -2.2,-0.5 L -0.8,-3.2 L 0.9,2.8 L 2.3,-0.5 L 5.5,-0.5"
            fill="none"
            stroke={STROKE_COLOR}
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );
    case 'sparkle':
      return (
        <Path
          d="M 0,-8 Q 1.5,-1.5 8,0 Q 1.5,1.5 0,8 Q -1.5,1.5 -8,0 Q -1.5,-1.5 0,-8 Z"
          fill="none"
          stroke={STROKE_COLOR}
          strokeWidth={1.6}
          strokeLinejoin="round"
        />
      );
    case 'bolt':
      return (
        <Path
          d="M 2,-9.5 L -5.5,0.5 L 0,0.5 L -2,9.5 L 5.5,-0.5 L 0,-0.5 Z"
          fill="none"
          stroke={STROKE_COLOR}
          strokeWidth={1.7}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      );
  }
}

/**
 * Subtle blush gradient and rounded gym doodle backdrop for the Home screen.
 */
export default function HomeGymBackground() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient
        colors={['#FFF0F3', '#FAF5F7', '#F8FAFC']}
        locations={[0, 0.42, 1]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.85, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 390 844"
        preserveAspectRatio="xMidYMid slice"
        style={StyleSheet.absoluteFill}>
        {/* Soft pastel ambient blobs */}
        <Circle cx={350} cy={70} r={115} fill="#FFE4EA" opacity={0.42} />
        <Circle cx={30} cy={270} r={95} fill="#FFE8EE" opacity={0.34} />
        <Circle cx={340} cy={580} r={110} fill="#FFE4EA" opacity={0.28} />

        {/* Subtle confetti dots */}
        <Circle cx={92} cy={46} r={3.5} fill="#E23744" opacity={0.08} />
        <Circle cx={288} cy={128} r={4} fill="#E23744" opacity={0.07} />
        <Circle cx={112} cy={318} r={3.5} fill="#E23744" opacity={0.07} />
        <Circle cx={278} cy={466} r={4} fill="#E23744" opacity={0.07} />
        <Circle cx={96} cy={612} r={3.5} fill="#E23744" opacity={0.07} />
        <Circle cx={248} cy={720} r={4} fill="#E23744" opacity={0.07} />

        {/* Minimal cute gym doodles */}
        {DOODLE_PLACEMENTS.map((item, idx) => (
          <G
            key={`${item.kind}-${idx}`}
            opacity={item.opacity ?? 0.08}
            transform={`translate(${item.x}, ${item.y}) rotate(${item.rotate}) scale(${item.scale})`}>
            {renderDoodleGlyph(item.kind)}
          </G>
        ))}
      </Svg>
    </View>
  );
}
