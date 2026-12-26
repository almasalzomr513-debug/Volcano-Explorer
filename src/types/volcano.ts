export type VolcanoType = 'shield' | 'composite' | 'cinder' | 'dome';

export type ViewMode = 'exterior' | 'interior' | 'cutaway';

export type CameraPreset = 'default' | 'top' | 'side' | 'front';

export type EruptionStatus = 'idle' | 'running' | 'paused' | 'ended';

export type InternalPartId =
  | 'magma_chamber'
  | 'main_conduit'
  | 'secondary_conduits'
  | 'crater'
  | 'volcanic_cone'
  | 'volcanic_layers'
  | 'lava_flows';

export interface InternalPartInfo {
  id: InternalPartId;
  name: string;
  englishName: string;
  color: string;
  location: string;
  functionText: string;
  roleInActivity: string;
  /** Position in 3D local coordinates relative to the volcano group */
  position: [number, number, number];
}

export interface VolcanoMetrics {
  viscosityScore: number; // 0..100
  viscosityLabel: string;
  gasContentScore: number; // 0..100
  gasContentLabel: string;
  explosivityScore: number; // 0..100
  explosivityLabel: string;
  silicaRange: string;
  magmaTempRange: string;
  slopeAngle: string;
  typicalHeight: string;
  magmaComposition: string;
  eruptionStyleShort: string;
  lavaFlowSpeed: string;
  internalStructureShort: string;
}

export interface VolcanoExample {
  name: string;
  location: string;
  note: string;
}

export interface VolcanoEruptionProfile {
  peakIntensity: number; // 0..100
  durationSeconds: number;
  styleName: string;
  phases: Array<{
    threshold: number; // 0..1 progress
    title: string;
    description: string;
  }>;
  summary: string;
  characteristics: string[];
}

export interface VolcanoDefinition {
  id: VolcanoType;
  name: string;
  subtitle: string;
  classification: string;
  shortDescription: string;
  accentColor: string;
  howItForms: string;
  physicalShape: string;
  internalStructure: string;
  magmaCharacteristics: string;
  typicalEruptionStyle: string;
  commonMaterials: string[];
  scientificFacts: string[];
  examples: VolcanoExample[];
  metrics: VolcanoMetrics;
  eruption: VolcanoEruptionProfile;
  internalParts: InternalPartInfo[];
  /** Default camera distance and elevation tailored to each volcano silhouette */
  cameraConfig: {
    defaultPos: [number, number, number];
    target: [number, number, number];
    topPos: [number, number, number];
    sidePos: [number, number, number];
    frontPos: [number, number, number];
    minDistance: number;
    maxDistance: number;
  };
}
