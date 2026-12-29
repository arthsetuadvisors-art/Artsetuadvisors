import { GoogleGenAI } from '@google/genai';
import type { AppConfig } from '../config.js';
import type { LeadStore } from '../storage/leadStore.js';
import type { SessionStore } from '../storage/sessionStore.js';
import { buildSystemInstruction } from './prompt.js';
import { ADVISORY_TOOLS, executeAdvisoryTool } from './tools.js';

export interface InteractionStepLike {
  type: string;
  id?: string;
  name?: string;
  arguments?: Record<string, unknown>;
}

export interface InteractionResponseLike {
  id?: string;
  output_text?: string | null;
  steps?: InteractionStepLike[];
}

export interface GeminiInteractionsClient {
  interactions: {
    create(params: Record<string, unknown>): Promise<InteractionResponseLike>;
  };
}

export interface AgentReply {
  replyText: string;
  interactionId?: string;
  handoffTriggered: boolean;
  toolsCalled: string[];
  resetTriggered?: boolean;
}

const MAX_TOOL_ROUNDS = 5;

export class AdvisoryAgent {
  private readonly systemInstruction: string;

  constructor(
    private readonly config: AppConfig,
    private readonly sessionStore: SessionStore,
    private readonly leadStore: LeadStore,
    private readonly clientOverride?: GeminiInteractionsClient,
  ) {
    this.systemInstruction = buildSystemInstruction(config);
  }

  private getClient(): GeminiInteractionsClient {
    if (this.clientOverride) {
      return this.clientOverride;
    }
    if (!this.config.GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY is not configured. Add it to your .env file.');
    }
    return new GoogleGenAI({
      apiKey: this.config.GEMINI_API_KEY,
    }) as unknown as GeminiInteractionsClient;
  }

  async handleMessage(params: {
    phone: string;
    text: string;
    profileName?: string;
    source: 'whatsapp' | 'simulator';
  }): Promise<AgentReply> {
    const trimmed = params.text.trim();

    if (/^\/?(reset|restart|new chat)$/i.test(trimmed)) {
      this.sessionStore.reset(params.phone);
      return {
        replyText:
          `Fresh chat started with *${this.config.BUSINESS_NAME}*.\n\n` +
          `How can I help you today with *GST*, *Income Tax (ITR)*, *TDS*, *Company/LLP Registration*, or *Compliance*?\n\n` +
          `_(You can message in English, Hindi, or Hinglish.)_`,
        handoffTriggered: false,
        toolsCalled: [],
        resetTriggered: true,
      };
    }

    const session = this.sessionStore.getOrCreate(params.phone, params.profileName);
    const client = this.getClient();

    let handoffTriggered = false;
    const toolsCalled: string[] = [];

    const userContextNote =
      session.messageCount === 0 && params.profileName
        ? `[WhatsApp profile name: ${params.profileName}] ${trimmed}`
        : trimmed;

    let response = await client.interactions.create({
      model: this.config.GEMINI_MODEL,
      system_instruction: this.systemInstruction,
      tools: ADVISORY_TOOLS,
      input: userContextNote,
      ...(session.previousInteractionId
        ? { previous_interaction_id: session.previousInteractionId }
        : {}),
    });

    for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
      const functionCalls = (response.steps ?? []).filter(
        (step): step is InteractionStepLike & { id: string; name: string } =>
          step.type === 'function_call' &&
          typeof step.id === 'string' &&
          typeof step.name === 'string',
      );

      if (functionCalls.length === 0) {
        break;
      }

      const functionResults = functionCalls.map((call) => {
        toolsCalled.push(call.name);
        const exec = executeAdvisoryTool(call.name, call.arguments, {
          phone: params.phone,
          profileName: params.profileName,
          source: params.source,
          leadStore: this.leadStore,
          onHandoff: () => {
            handoffTriggered = true;
          },
        });

        return {
          type: 'function_result' as const,
          call_id: call.id,
          name: call.name,
          result: exec.result,
          ...(exec.isError ? { is_error: true } : {}),
        };
      });

      // Re-specify tools and system_instruction because they are interaction-scoped.
      response = await client.interactions.create({
        model: this.config.GEMINI_MODEL,
        system_instruction: this.systemInstruction,
        tools: ADVISORY_TOOLS,
        previous_interaction_id: response.id,
        input: functionResults,
      });
    }

    const replyText =
      response.output_text?.trim() ||
      `Thank you for contacting *${this.config.BUSINESS_NAME}*. I couldn't complete that response right now — please try rephrasing, or reply *advisor* to speak with our team (${this.config.BUSINESS_HOURS}).`;

    this.sessionStore.update(params.phone, {
      previousInteractionId: response.id ?? session.previousInteractionId,
      messageCount: session.messageCount + 1,
      handoffActive: handoffTriggered || session.handoffActive,
      profileName: params.profileName ?? session.profileName,
    });

    return {
      replyText,
      interactionId: response.id,
      handoffTriggered,
      toolsCalled,
    };
  }
}
