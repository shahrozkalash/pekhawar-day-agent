import { GoogleGenAI } from '@google/genai';

export const DEFAULT_VERTEX_MODEL = 'gemini-helium';

export interface VertexConfig {
  project: string;
  location: string;
  configured: boolean;
}

export interface NarrativeInputPayload {
  familySize: number;
  youngChildren: number;
  grandparentLowWalking: boolean;
  totalBudgetPkr: number;
  startArea: string;
  startTime: string;
  dayOfWeek: string;
  recommendedLabel: string;
  otherLabel: string;
  winnerPoints: string[];
  rejectedTotalCount: number;
  rejectedSample: string[];
  blockedOfferCounts: {
    expired: number;
    wrongDay: number;
    minSpend: number;
  };
  hasReplan: boolean;
  replanDeltaLine: string;
}

export type NarrativeResult =
  | {
      source: 'vertex-ai';
      available: true;
      model: string;
      narrative: string;
      romanUrduTip: string;
    }
  | {
      source: 'rule-based-fallback';
      available: false;
      reasonCode: 'missing-config' | 'upstream-error' | 'invalid-response';
      message: string;
    };

export function readVertexConfig(env: NodeJS.ProcessEnv = process.env): VertexConfig {
  const project = (env.GOOGLE_CLOUD_PROJECT ?? '').trim();
  const location = (env.GOOGLE_CLOUD_LOCATION ?? '').trim();
  return {
    project,
    location,
    configured: project.length > 0 && location.length > 0,
  };
}

let cachedClientKey = '';
let cachedClient: GoogleGenAI | null = null;

/**
 * Initializes the Google Gen AI SDK exclusively in Vertex AI mode using
 * Application Default Credentials (ADC). Never reads or passes an API key.
 */
function getVertexClient(config: VertexConfig): GoogleGenAI {
  const key = `${config.project}::${config.location}`;
  if (cachedClient && cachedClientKey === key) {
    return cachedClient;
  }
  cachedClient = new GoogleGenAI({
    vertexai: true,
    project: config.project,
    location: config.location,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
  cachedClientKey = key;
  return cachedClient;
}

function asCleanString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function asCleanStringArray(value: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim().slice(0, maxLen))
    .filter((item) => item.length > 0)
    .slice(0, maxItems);
}

export function validateNarrativePayload(raw: unknown): NarrativeInputPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  const familySize = Number(obj.familySize);
  const youngChildren = Number(obj.youngChildren);
  const totalBudgetPkr = Number(obj.totalBudgetPkr);
  const rejectedTotalCount = Number(obj.rejectedTotalCount);

  if (
    !Number.isFinite(familySize) ||
    familySize < 1 ||
    familySize > 20 ||
    !Number.isFinite(youngChildren) ||
    youngChildren < 0 ||
    youngChildren > 20 ||
    !Number.isFinite(totalBudgetPkr) ||
    totalBudgetPkr < 500 ||
    totalBudgetPkr > 100000 ||
    !Number.isFinite(rejectedTotalCount) ||
    rejectedTotalCount < 0 ||
    rejectedTotalCount > 100
  ) {
    return null;
  }

  const recommendedLabel = asCleanString(obj.recommendedLabel, 80);
  const otherLabel = asCleanString(obj.otherLabel, 80);
  const startArea = asCleanString(obj.startArea, 60);
  const startTime = asCleanString(obj.startTime, 20);
  const dayOfWeek = asCleanString(obj.dayOfWeek, 20);

  if (!recommendedLabel || !otherLabel || !startArea || !startTime || !dayOfWeek) {
    return null;
  }

  const blockedRaw =
    obj.blockedOfferCounts && typeof obj.blockedOfferCounts === 'object'
      ? (obj.blockedOfferCounts as Record<string, unknown>)
      : {};

  return {
    familySize: Math.round(familySize),
    youngChildren: Math.round(youngChildren),
    grandparentLowWalking: Boolean(obj.grandparentLowWalking),
    totalBudgetPkr: Math.round(totalBudgetPkr),
    startArea,
    startTime,
    dayOfWeek,
    recommendedLabel,
    otherLabel,
    winnerPoints: asCleanStringArray(obj.winnerPoints, 6, 300),
    rejectedTotalCount: Math.round(rejectedTotalCount),
    rejectedSample: asCleanStringArray(obj.rejectedSample, 6, 220),
    blockedOfferCounts: {
      expired: Math.max(0, Math.min(100, Math.round(Number(blockedRaw.expired) || 0))),
      wrongDay: Math.max(0, Math.min(100, Math.round(Number(blockedRaw.wrongDay) || 0))),
      minSpend: Math.max(0, Math.min(100, Math.round(Number(blockedRaw.minSpend) || 0))),
    },
    hasReplan: Boolean(obj.hasReplan),
    replanDeltaLine: asCleanString(obj.replanDeltaLine, 400),
  };
}

function classifyVertexError(err: unknown): string {
  const rawMessage = err instanceof Error ? err.message : '';
  if (/Could not load the default credentials|ENOTFOUND|credential|UNAUTHENTICATED|401/i.test(rawMessage)) {
    return 'Vertex AI Application Default Credentials are not available in this environment. Using the verified rule-based explanation instead.';
  }
  if (/PERMISSION_DENIED|403/i.test(rawMessage)) {
    return 'The current Vertex AI identity does not have permission to call Gemini in this project/location. Using the verified rule-based explanation instead.';
  }
  if (/NOT_FOUND|404/i.test(rawMessage)) {
    return 'The requested Gemini model was not found in the configured Vertex AI project/location. Using the verified rule-based explanation instead.';
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(rawMessage)) {
    return 'Vertex AI quota is temporarily exhausted. Using the verified rule-based explanation instead.';
  }
  return 'Vertex AI (Gemini) could not be reached right now. Using the verified rule-based explanation instead.';
}

export interface VertexCallDeps {
  env?: NodeJS.ProcessEnv;
  createInteraction?: (params: {
    model: string;
    input: string;
    system_instruction: string;
    store: false;
  }) => Promise<{ output_text?: string }>;
}

export async function generateDecisionNarrative(
  payload: NarrativeInputPayload,
  deps: VertexCallDeps = {}
): Promise<NarrativeResult> {
  const config = readVertexConfig(deps.env ?? process.env);

  if (!config.configured) {
    return {
      source: 'rule-based-fallback',
      available: false,
      reasonCode: 'missing-config',
      message:
        'Vertex AI Gemini is not configured (GOOGLE_CLOUD_PROJECT and/or GOOGLE_CLOUD_LOCATION are not set). Showing the verified rule-based agent explanation instead.',
    };
  }

  const systemInstruction = [
    'You are the concise narrator for Pekhawar Day Agent (GDG Peshawar BuildSprint 2026 demo).',
    'STRICT RULE: Only state facts, venue names, PKR totals, travel minutes, and offer counts provided inside the user JSON.',
    'Do NOT invent prices, opening hours, phone numbers, discounts, or places.',
    'Respond with JSON containing exactly two string keys: "narrative" (2-3 plain English sentences for judges) and "romanUrduTip" (1 short warm Roman Urdu summary line).',
  ].join(' ');

  const prompt = JSON.stringify(payload);

  try {
    let outputText: string | undefined;
    if (deps.createInteraction) {
      const interaction = await deps.createInteraction({
        model: DEFAULT_VERTEX_MODEL,
        input: prompt,
        system_instruction: systemInstruction,
        store: false,
      });
      outputText = interaction.output_text;
    } else {
      const ai = getVertexClient(config);
      const interaction = await ai.interactions.create({
        model: DEFAULT_VERTEX_MODEL,
        input: prompt,
        system_instruction: systemInstruction,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              narrative: { type: 'string' },
              romanUrduTip: { type: 'string' },
            },
            required: ['narrative', 'romanUrduTip'],
          },
        },
      });
      outputText = interaction.output_text;
    }

    const rawText = (outputText ?? '').trim();
    if (!rawText) {
      return {
        source: 'rule-based-fallback',
        available: false,
        reasonCode: 'invalid-response',
        message:
          'Vertex AI returned an empty response. Showing the verified rule-based explanation instead.',
      };
    }

    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    const narrative = asCleanString(parsed.narrative, 600);
    const romanUrduTip = asCleanString(parsed.romanUrduTip, 240);

    if (!narrative) {
      return {
        source: 'rule-based-fallback',
        available: false,
        reasonCode: 'invalid-response',
        message:
          'Vertex AI response did not match the expected format. Showing the verified rule-based explanation instead.',
      };
    }

    return {
      source: 'vertex-ai',
      available: true,
      model: DEFAULT_VERTEX_MODEL,
      narrative,
      romanUrduTip,
    };
  } catch (err) {
    return {
      source: 'rule-based-fallback',
      available: false,
      reasonCode: 'upstream-error',
      message: classifyVertexError(err),
    };
  }
}

export async function parseRomanUrduWithVertex(
  rawText: string,
  deps: VertexCallDeps = {}
): Promise<
  | {
      source: 'vertex-ai';
      available: true;
      model: string;
      parsed: Record<string, unknown>;
    }
  | {
      source: 'rule-based-fallback';
      available: false;
      reasonCode: 'missing-config' | 'upstream-error' | 'invalid-response';
      message: string;
    }
> {
  const config = readVertexConfig(deps.env ?? process.env);

  if (!config.configured) {
    return {
      source: 'rule-based-fallback',
      available: false,
      reasonCode: 'missing-config',
      message:
        'Vertex AI Gemini is unavailable (GOOGLE_CLOUD_PROJECT / GOOGLE_CLOUD_LOCATION not set). Parsed locally with the rule-based Roman Urdu parser.',
    };
  }

  const systemInstruction = [
    'Extract only explicitly mentioned family day-trip fields from the Roman Urdu input.',
    'Allowed areas: Hayatabad, University Town, Saddar, Old City, Warsak Road, Ring Road.',
    'Allowed days: Mon, Tue, Wed, Thu, Fri, Sat, Sun.',
    'Allowed interests: park, museum/culture, food, rest/cafe, activity, shopping.',
    'Return JSON with only explicitly stated keys among: familySize (int), youngChildren (int), grandparentLowWalking (bool), totalBudgetPkr (int), startArea (string), startTime (HH:MM 24h), dayOfWeek (string), interests (string[]), unrecognized (string[]). Never invent missing fields.',
  ].join(' ');

  try {
    let outputText: string | undefined;
    if (deps.createInteraction) {
      const interaction = await deps.createInteraction({
        model: DEFAULT_VERTEX_MODEL,
        input: rawText.trim().slice(0, 400),
        system_instruction: systemInstruction,
        store: false,
      });
      outputText = interaction.output_text;
    } else {
      const ai = getVertexClient(config);
      const interaction = await ai.interactions.create({
        model: DEFAULT_VERTEX_MODEL,
        input: rawText.trim().slice(0, 400),
        system_instruction: systemInstruction,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
        },
      });
      outputText = interaction.output_text;
    }

    const trimmed = (outputText ?? '').trim();
    if (!trimmed) {
      return {
        source: 'rule-based-fallback',
        available: false,
        reasonCode: 'invalid-response',
        message: 'Vertex AI returned an empty parse result. Used local rule-based parser instead.',
      };
    }

    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    return {
      source: 'vertex-ai',
      available: true,
      model: DEFAULT_VERTEX_MODEL,
      parsed,
    };
  } catch (err) {
    return {
      source: 'rule-based-fallback',
      available: false,
      reasonCode: 'upstream-error',
      message: classifyVertexError(err),
    };
  }
}
