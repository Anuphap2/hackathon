export type VarkMode = 'V' | 'A' | 'R' | 'K';

export type TemplateType = 'matching' | 'visual' | 'read';

export type PlayRoute = '/play/matching' | '/play/visual' | '/play/read';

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

export interface VerifiedSource {
  title: string;
  url: string;
  provider: 'google_search' | 'wikipedia' | 'curated';
}

export interface MissionTags {
  '[[TOPIC_TITLE]]': string;
  '[[TOPIC_SUBTITLE]]': string;
  '[[ESTIMATED_MIN]]': number;
  '[[MATCH_PAIR_1]]'?: MatchPair;
  '[[MATCH_PAIR_2]]'?: MatchPair;
  '[[MATCH_PAIR_3]]'?: MatchPair;
  '[[MATCH_PAIR_4]]'?: MatchPair;
  '[[VISUAL_PRESET]]'?: VisualPreset;
  '[[CHEAT_SHEET]]'?: ReadSheet;
  '[[QUIZ_PROMPT]]': string;
  '[[CHARACTER_CHEER]]': string;
  '[[SOURCE_TITLE]]'?: string;
  '[[SOURCE_URL]]'?: string;
}

export interface MissionTagPayload {
  missionId: string;
  topicId: string;
  templateType: TemplateType;
  route: PlayRoute;
  varkMode: VarkMode;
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
  topicTitle: string;
  templateType: TemplateType;
  varkMode: VarkMode;
  sanitizedSummary: string;
  redactedPiiTypes: string[];
  auditorFeedback: string;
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
