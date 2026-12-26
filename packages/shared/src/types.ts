export type VarkMode = 'V' | 'A' | 'R' | 'K';

export type TemplateType = 'matching' | 'visual' | 'read' | 'audio';

export type PlayRoute = '/play/matching' | '/play/visual' | '/play/read' | '/play/audio';

export type EpisodeFormat = 'what-if' | 'solve-it' | 'mind-trick' | 'build-idea';

export type ExperienceBeatPhase = 'hook' | 'explore' | 'challenge' | 'spark';

export interface ExperienceBeat {
  phase: ExperienceBeatPhase;
  timeWindow: string;
  title: string;
  prompt: string;
}

export interface NextCuriosityPath {
  title: string;
  question: string;
  searchQuery: string;
  url?: string;
}

export interface NextCuriosityBlock {
  discoverySummary: string;
  teasingQuestion: string;
  paths: NextCuriosityPath[];
}

export interface MatchPair {
  id: string;
  term: string;
  meaning: string;
}

export interface VisualPreset {
  presetId: string;
  mode: 'comparison' | 'slider';
  leftLabel: string;
  rightLabel: string;
  paramName: string;
  paramUnit: string;
  min: number;
  max: number;
  defaultValue: number;
  takeaways: [string, string, string];
}

export interface ReadSheet {
  line1: string;
  line2: string;
  line3: string;
  example: string;
}

export interface AnimationStep {
  step: number;
  title: string;
  caption: string;
  leftNode: string;
  actionLabel: string;
  rightNode: string;
  highlightRatio: number;
  badge: string;
}

export interface DiagramNode {
  id: string;
  label: string;
  role: 'trigger' | 'process' | 'core' | 'outcome';
  detail: string;
}

export interface DiagramEdge {
  from: string;
  to: string;
  label?: string;
}

export interface VisualDiagram {
  diagramType: 'flow' | 'hub' | 'cause-effect';
  title: string;
  centerLabel?: string;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}

export interface GameChallenge {
  id: string;
  scenario: string;
  options: [string, string, string];
  correctIndex: number;
  explanation: string;
}

export interface AudioSegment {
  speaker: 'เพื่อนคู่เรียน' | 'ผู้เชี่ยวชาญ';
  text: string;
  keyWord: string;
}

export interface AudioScript {
  intro: string;
  segments: AudioSegment[];
  outro: string;
}

export interface VerifiedSource {
  title: string;
  url: string;
  provider: 'google_search' | 'openalex' | 'university_oer' | 'curated' | 'wikipedia';
}

export type RoadmapStepStatus = 'done' | 'current' | 'locked';

export interface RoadmapStep {
  step: number;
  title: string;
  goal: string;
  status: RoadmapStepStatus;
  missionId?: string;
  completedAt?: string;
}

export interface LearningRoadmap {
  topicId: string;
  topicTitle: string;
  currentStep: number;
  steps: RoadmapStep[];
}

export interface RoadmapResponse {
  ok: boolean;
  roadmap: LearningRoadmap;
  streakCount: number;
}

export interface MissionTags {
  '[[TOPIC_TITLE]]': string;
  '[[TOPIC_SUBTITLE]]': string;
  '[[ESTIMATED_MIN]]': number;
  '[[ELI12_ANALOGY]]'?: string;
  '[[MATCH_PAIR_1]]'?: MatchPair;
  '[[MATCH_PAIR_2]]'?: MatchPair;
  '[[MATCH_PAIR_3]]'?: MatchPair;
  '[[MATCH_PAIR_4]]'?: MatchPair;
  '[[GAME_CHALLENGES]]'?: GameChallenge[];
  '[[VISUAL_PRESET]]'?: VisualPreset;
  '[[ANIMATION_STEPS]]'?: AnimationStep[];
  '[[VISUAL_DIAGRAM]]'?: VisualDiagram;
  '[[CHEAT_SHEET]]'?: ReadSheet;
  '[[AUDIO_SCRIPT]]'?: AudioScript;
  '[[QUIZ_PROMPT]]': string;
  '[[CHARACTER_CHEER]]': string;
  '[[SOURCE_TITLE]]'?: string;
  '[[SOURCE_URL]]'?: string;
  '[[EPISODE_FORMAT]]'?: EpisodeFormat;
  '[[HOOK_QUESTION]]'?: string;
  '[[EXPERIENCE_BEATS]]'?: ExperienceBeat[];
  '[[NEXT_CURIOSITY]]'?: NextCuriosityBlock;
}

export interface MissionTagPayload {
  missionId: string;
  topicId: string;
  templateType: TemplateType;
  route: PlayRoute;
  varkMode: VarkMode;
  episodeFormat?: EpisodeFormat;
  nextCuriosity?: NextCuriosityBlock;
  roadmapTopicId?: string;
  roadmapTopicTitle?: string;
  roadmapStep?: number;
  roadmapStepTitle?: string;
  source: 'crew_grounded' | 'gemini' | 'groq' | 'fallback_cache';
  safetyPassed: boolean;
  safetyReason?: string;
  sources?: VerifiedSource[];
  crewTrace?: string[];
  tags: MissionTags;
}

export interface MissionTopic {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  estimatedMin: number;
  recommendedTemplates: TemplateType[];
  keywords: string[];
  episodeFormat?: EpisodeFormat;
  hookQuestion?: string;
}

export interface UserProfile {
  userHash: string;
  displayName: string;
  varkMode: VarkMode;
  consentCore: boolean;
  consentAi: boolean;
  consentAnalytics: boolean;
  dailyMinutes: number;
  streakCount: number;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
}

export interface ProofArtifact {
  id: string;
  userHash: string;
  missionId: string;
  topicId?: string;
  roadmapTopicId?: string;
  roadmapTopicTitle?: string;
  roadmapStep?: number;
  topicTitle: string;
  templateType: TemplateType;
  varkMode: VarkMode;
  sanitizedSummary: string;
  redactedPiiTypes: string[];
  auditorFeedback: string;
  /** Set on submission results. A summary that did not pass is never stored. */
  passed?: boolean;
  flexMessage: Record<string, unknown>;
  createdAt: string;
  expiresAt: string;
}

export interface SimulatorQuickReply {
  label: string;
  actionData: string;
}

export interface SimulatorChatMessage {
  id: string;
  sender: 'user' | 'bot' | 'system';
  type: 'text' | 'flex' | 'postback';
  text?: string;
  flexMessage?: Record<string, unknown>;
  quickReplies?: SimulatorQuickReply[];
  timestamp: string;
}
